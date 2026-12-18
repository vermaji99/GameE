import { useEffect } from 'react';
import { GameHud } from './components/hud/GameHud';
import { MainMenu } from './components/menu/MainMenu';
import { LevelSelect } from './components/menu/LevelSelect';
import { ModeSelect } from './components/menu/ModeSelect';
import { PauseModal, ResultModal } from './components/modals/ResultModals';
import { PlayerProfile } from './components/profile/PlayerProfile';
import { SettingsModal } from './components/settings/SettingsModal';
import { preloadArcadeAssets } from './components/scene/CrystalAssets';
import { GameCanvas } from './components/scene/GameCanvas';
import { CollectionAndShop } from './components/shop/CollectionAndShop';
import { TutorialOverlay } from './components/tutorial/TutorialOverlay';
import { audioManager } from './game/audio/AudioManager';
import { saveManager } from './game/systems/SaveManager';
import { useGameStore } from './store/useGameStore';

export function App() {
  const screen = useGameStore((s) => s.screen);
  const refreshSaveData = useGameStore((s) => s.refreshSaveData);
  const preferredOrientation = useGameStore((s) => s.saveData.settings.preferredOrientation);
  const tutorialOpen = useGameStore((s) => s.tutorialOpen);
  // The guide only opens when the player explicitly asks for it (menu "How To Play"),
  // so a fresh visit is never blocked by an instruction popup.
  const showTutorial = screen === 'MAIN_MENU' && tutorialOpen;

  const isGameplay = screen === 'PLAYING' || screen === 'PAUSED';

  useEffect(() => {
    preloadArcadeAssets();
    void saveManager.hydrateFromIndexedDB().then(() => {
      refreshSaveData();
    });

    const unlockAudio = () => {
      audioManager.init();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    return () => window.removeEventListener('pointerdown', unlockAudio);
  }, [refreshSaveData]);

  return (
    <div
      className={`app-root ${screen === 'PLAYING' ? 'playing-lock' : ''} layout-${preferredOrientation}`}
    >
      <GameCanvas />

      {!isGameplay && (
        <>
          <div className="aurora-layer" aria-hidden />
          <div className="scifi-overlay-stack" aria-hidden />
        </>
      )}

      {!isGameplay && (
        <div key={screen} className="screen-transition">
          {screen === 'MAIN_MENU' && <MainMenu />}
          {screen === 'LEVEL_SELECT' && <LevelSelect />}
          {screen === 'MODE_SELECT' && <ModeSelect />}
          {screen === 'PROFILE' && <PlayerProfile />}
          {(screen === 'BALL_COLLECTION' ||
            screen === 'PADDLE_COLLECTION' ||
            screen === 'POWERUP_INVENTORY' ||
            screen === 'SHOP' ||
            screen === 'ACHIEVEMENTS' ||
            screen === 'LEADERBOARD') && <CollectionAndShop />}
          {screen === 'SETTINGS' && <SettingsModal />}
          {screen === 'VICTORY' && <ResultModal isVictory />}
          {screen === 'GAME_OVER' && <ResultModal isVictory={false} />}
        </div>
      )}

      {screen === 'PLAYING' && <GameHud />}
      {screen === 'PAUSED' && (
        <>
          <GameHud />
          <PauseModal />
        </>
      )}

      {showTutorial && <TutorialOverlay />}
    </div>
  );
}

export default App;
