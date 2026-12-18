import { create } from 'zustand';
import { BALL_CONFIGS } from '../config/balls';
import { PADDLE_CONFIGS } from '../config/paddles';
import { SHOP_UPGRADES } from '../config/progression';
import { audioManager } from '../game/audio/AudioManager';
import { GameEngine, RunSummary } from '../game/engine/GameEngine';
import { saveManager } from '../game/systems/SaveManager';
import {
  BallTypeId,
  GameModeId,
  HudSnapshot,
  PaddleTypeId,
  PlayerSaveData,
  ScreenState,
} from '../game/types';

interface GameStoreState {
  screen: ScreenState;
  selectedMode: GameModeId;
  selectedLevel: number;
  hud: HudSnapshot | null;
  lastSummary: RunSummary | null;
  saveData: PlayerSaveData;
  tutorialOpen: boolean;

  setScreen: (screen: ScreenState) => void;
  setTutorialOpen: (open: boolean) => void;
  startRun: (mode: GameModeId, levelId: number) => Promise<void>;
  pauseGame: () => void;
  resumeGame: () => void;
  restartGame: () => Promise<void>;
  exitToMenu: () => void;
  refreshSaveData: () => void;
  buyOrSelectBall: (id: BallTypeId) => void;
  buyOrSelectPaddle: (id: PaddleTypeId) => void;
  buyUpgrade: (key: keyof PlayerSaveData['upgrades']) => void;
  updateSettings: (partial: Partial<PlayerSaveData['settings']>) => void;
  setPlayerProfile: (name: string, avatarId: string) => void;
  resetSave: () => void;
}

let engineSingleton: GameEngine | null = null;

export function getGameEngine(): GameEngine {
  if (!engineSingleton) {
    engineSingleton = new GameEngine({
      onHudUpdate: (hud) => {
        useGameStore.setState({ hud });
      },
      onVictory: (summary) => {
        useGameStore.setState({
          screen: 'VICTORY',
          lastSummary: summary,
          saveData: { ...saveManager.getData() },
        });
      },
      onGameOver: (summary) => {
        useGameStore.setState({
          screen: 'GAME_OVER',
          lastSummary: summary,
          saveData: { ...saveManager.getData() },
        });
      },
      onPauseToggle: () => {
        const st = useGameStore.getState();
        if (st.screen === 'PLAYING') st.pauseGame();
        else if (st.screen === 'PAUSED') st.resumeGame();
      },
      onQualityChange: () => {
        useGameStore.setState({ saveData: { ...saveManager.getData() } });
      },
    });
  }
  return engineSingleton;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'MAIN_MENU',
  selectedMode: 'story',
  selectedLevel: saveManager.getData().unlockedLevels,
  hud: null,
  lastSummary: null,
  saveData: saveManager.getData(),
  tutorialOpen: false,

  setScreen: (screen) => {
    audioManager.play('ui_click');
    set({ screen, saveData: { ...saveManager.getData() } });
  },

  setTutorialOpen: (open) => set({ tutorialOpen: open }),

  startRun: async (mode, levelId) => {
    const engine = getGameEngine();
    set({
      selectedMode: mode,
      selectedLevel: levelId,
      screen: 'PLAYING',
      lastSummary: null,
    });
    await engine.startGame(mode, levelId);
    set({ hud: engine.getHudSnapshot(), saveData: { ...saveManager.getData() } });
  },

  pauseGame: () => {
    const engine = getGameEngine();
    engine.paused = true;
    audioManager.play('ui_click');
    set({ screen: 'PAUSED' });
  },

  resumeGame: () => {
    const engine = getGameEngine();
    engine.paused = false;
    audioManager.play('ui_click');
    set({ screen: 'PLAYING' });
  },

  restartGame: async () => {
    const { selectedMode, selectedLevel } = get();
    await get().startRun(selectedMode, selectedLevel);
  },

  exitToMenu: () => {
    const engine = getGameEngine();
    engine.running = false;
    engine.paused = false;
    audioManager.stopMusic();
    audioManager.play('ui_click');
    set({ screen: 'MAIN_MENU', saveData: { ...saveManager.getData() } });
  },

  refreshSaveData: () => {
    set({ saveData: { ...saveManager.getData() } });
  },

  buyOrSelectBall: (id) => {
    const cfg = BALL_CONFIGS[id];
    const ok = saveManager.unlockBall(id, cfg.cost);
    audioManager.play(ok ? 'powerup' : 'brick_hit');
    set({ saveData: { ...saveManager.getData() } });
  },

  buyOrSelectPaddle: (id) => {
    const cfg = PADDLE_CONFIGS[id];
    const ok = saveManager.unlockPaddle(id, cfg.cost);
    audioManager.play(ok ? 'powerup' : 'brick_hit');
    set({ saveData: { ...saveManager.getData() } });
  },

  buyUpgrade: (key) => {
    const def = SHOP_UPGRADES.find((u) => u.key === key);
    if (!def) return;
    const lvl = saveManager.getData().upgrades[key];
    const cost = def.baseCost + lvl * def.costStep;
    const ok = saveManager.buyUpgrade(key, cost, def.maxLevel);
    audioManager.play(ok ? 'powerup' : 'brick_hit');
    set({ saveData: { ...saveManager.getData() } });
  },

  updateSettings: (partial) => {
    saveManager.updateSettings(partial);
    const s = saveManager.getData().settings;
    audioManager.setVolumes(s.soundVolume, s.musicVolume, s.muted);
    const engine = getGameEngine();
    engine.effects.setConfig(s.quality, s.screenShake);
    set({ saveData: { ...saveManager.getData() } });
  },

  setPlayerProfile: (name, avatarId) => {
    saveManager.setPlayerProfile(name, avatarId);
    set({ saveData: { ...saveManager.getData() } });
  },

  resetSave: () => {
    saveManager.resetProgress();
    set({
      saveData: { ...saveManager.getData() },
      selectedLevel: 1,
    });
  },
}));
