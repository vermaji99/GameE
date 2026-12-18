import { ACHIEVEMENTS, DAILY_MISSIONS } from '../../config/progression';
import { TOTAL_STORY_SECTORS } from '../../config/constants';
import {
  BallTypeId,
  EnvironmentId,
  GameModeId,
  LeaderboardEntry,
  PaddleTypeId,
  PlayerSaveData,
} from '../types';

const STORAGE_KEY = 'neon_breach_save_v1';
const LEGACY_STORAGE_KEYS = ['brick_apocalypse_save_v1'];
const DB_NAME = 'NeonBreachDB';
const LEGACY_DB_NAMES = ['BrickApocalypseDB'];
const STORE_NAME = 'saves';

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createDefaultSave(): PlayerSaveData {
  return {
    version: 2,
    playerName: 'PILOT-01',
    avatarId: 'nova',
    xp: 0,
    level: 1,
    coins: 200,
    gems: 20,
    unlockedLevels: 1,
    levelStars: {},
    unlockedBalls: ['normal'],
    selectedBall: 'normal',
    unlockedPaddles: ['standard'],
    selectedPaddle: 'standard',
    unlockedEnvironments: ['cyber_city'],
    upgrades: {
      paddleSpeed: 0,
      ballPower: 0,
      energyGain: 0,
      luck: 0,
      startingShield: 0,
    },
    achievementsUnlocked: [],
    achievementProgress: {},
    dailyMissionDate: getTodayKey(),
    dailyMissionsProgress: {},
    dailyMissionsClaimed: [],
    dailyChallengeCompletedDate: '',
    stats: {
      totalBricksDestroyed: 0,
      totalGamesPlayed: 0,
      totalBossesDefeated: 0,
      highestCombo: 0,
      highestScore: 0,
      totalPowerUpsCollected: 0,
      totalPlayTimeSeconds: 0,
    },
    highScores: {
      story: 0,
      endless: 0,
      time_attack: 0,
      boss_rush: 0,
      chaos: 0,
      one_ball: 0,
      survival: 0,
      daily: 0,
      precision: 0,
    },
    leaderboard: [],
    settings: {
      quality: 'HIGH',
      soundVolume: 0.75,
      musicVolume: 0.4,
      muted: false,
      screenShake: true,
      experimentalMechanics: true,
      virtualButtons: false,
      preferredOrientation: 'auto',
      controlSensitivity: 1.0,
      difficulty: 'NORMAL',
      tutorialSeen: false,
    },
  };
}

export class SaveManager {
  private data: PlayerSaveData;

  constructor() {
    this.data = this.loadSync();
    this.ensureDailyMissionsCurrent();
  }

  getData(): PlayerSaveData {
    return this.data;
  }

  private mergeWithDefaults(parsed: Partial<PlayerSaveData>): PlayerSaveData {
    const def = createDefaultSave();
    return {
      ...def,
      ...parsed,
      upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
      stats: { ...def.stats, ...(parsed.stats || {}) },
      highScores: { ...def.highScores, ...(parsed.highScores || {}) },
      settings: { ...def.settings, ...(parsed.settings || {}) },
      levelStars: { ...def.levelStars, ...(parsed.levelStars || {}) },
      achievementProgress: { ...def.achievementProgress, ...(parsed.achievementProgress || {}) },
      dailyMissionsProgress: { ...def.dailyMissionsProgress, ...(parsed.dailyMissionsProgress || {}) },
      unlockedBalls: parsed.unlockedBalls?.length ? parsed.unlockedBalls : def.unlockedBalls,
      unlockedPaddles: parsed.unlockedPaddles?.length ? parsed.unlockedPaddles : def.unlockedPaddles,
      unlockedEnvironments: parsed.unlockedEnvironments?.length
        ? parsed.unlockedEnvironments
        : def.unlockedEnvironments,
    };
  }

  loadSync(): PlayerSaveData {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw =
          localStorage.getItem(STORAGE_KEY) ??
          LEGACY_STORAGE_KEYS.map((k) => localStorage.getItem(k)).find((v) => v) ??
          null;
        if (raw) {
          return this.mergeWithDefaults(JSON.parse(raw));
        }
      }
    } catch {
      // ignore storage errors
    }
    return createDefaultSave();
  }

  async hydrateFromIndexedDB(): Promise<PlayerSaveData> {
    if (typeof indexedDB === 'undefined') return this.data;
    try {
      const loaded = await this.readIndexedDb(DB_NAME);
      const migrated = loaded ?? (await this.readIndexedDb(LEGACY_DB_NAMES[0]));
      if (migrated) {
        if (
          migrated.stats.totalBricksDestroyed > this.data.stats.totalBricksDestroyed ||
          migrated.xp > this.data.xp
        ) {
          this.data = this.mergeWithDefaults(migrated);
          this.saveSync();
        }
      }
    } catch {
      // Fallback to localStorage already loaded
    }
    this.ensureDailyMissionsCurrent();
    return this.data;
  }

  private readIndexedDb(dbName: string): Promise<PlayerSaveData | null> {
    return new Promise((resolve) => {
      let settled = false;
      const done = (value: PlayerSaveData | null) => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };
      try {
        const req = indexedDB.open(dbName, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const get = tx.objectStore(STORE_NAME).get('primary');
            get.onsuccess = () => done((get.result as PlayerSaveData) ?? null);
            get.onerror = () => done(null);
          } catch {
            done(null);
          }
        };
        req.onerror = () => done(null);
      } catch {
        done(null);
      }
    });
  }

  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  save(): void {
    this.saveSync();
    void this.saveToIndexedDB();
  }

  private saveSync(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      }
    } catch {
      // ignore quota errors
    }
  }

  private async saveToIndexedDB(): Promise<void> {
    if (typeof indexedDB === 'undefined') return;
    try {
      const db = await this.openDb();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(this.data, 'primary');
    } catch {
      // ignore
    }
  }

  ensureDailyMissionsCurrent(): void {
    const today = getTodayKey();
    if (this.data.dailyMissionDate !== today) {
      this.data.dailyMissionDate = today;
      this.data.dailyMissionsProgress = {};
      this.data.dailyMissionsClaimed = [];
      this.save();
    }
  }

  xpForNextLevel(level: number): number {
    return 250 + (level - 1) * 180;
  }

  addXpAndCoins(xp: number, coins: number): { leveledUp: boolean; newLevel: number } {
    this.data.xp += Math.max(0, Math.round(xp));
    this.data.coins += Math.max(0, Math.round(coins));
    let leveledUp = false;
    while (this.data.xp >= this.xpForNextLevel(this.data.level)) {
      this.data.xp -= this.xpForNextLevel(this.data.level);
      this.data.level += 1;
      this.data.coins += 100;
      leveledUp = true;
    }
    this.save();
    return { leveledUp, newLevel: this.data.level };
  }

  recordRunResult(params: {
    mode: GameModeId;
    score: number;
    levelId: number;
    stars: number;
    bricksDestroyed: number;
    maxCombo: number;
    powerUpsCollected: number;
    bossesDefeated: number;
    playTimeSeconds: number;
    victory: boolean;
    environmentUnlocked?: EnvironmentId;
  }): string[] {
    const newlyUnlockedAchievements: string[] = [];
    const {
      mode,
      score,
      levelId,
      stars,
      bricksDestroyed,
      maxCombo,
      powerUpsCollected,
      bossesDefeated,
      playTimeSeconds,
      victory,
      environmentUnlocked,
    } = params;

    this.ensureDailyMissionsCurrent();

    this.data.stats.totalGamesPlayed += 1;
    this.data.stats.totalBricksDestroyed += bricksDestroyed;
    this.data.stats.totalPowerUpsCollected += powerUpsCollected;
    this.data.stats.totalBossesDefeated += bossesDefeated;
    this.data.stats.totalPlayTimeSeconds += Math.round(playTimeSeconds);
    if (maxCombo > this.data.stats.highestCombo) {
      this.data.stats.highestCombo = maxCombo;
    }
    if (score > this.data.stats.highestScore) {
      this.data.stats.highestScore = score;
    }
    if (score > (this.data.highScores[mode] || 0)) {
      this.data.highScores[mode] = score;
    }

    if (score > 0) {
      const entry: LeaderboardEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mode,
        score,
        level: levelId,
        date: getTodayKey(),
      };
      this.data.leaderboard = [entry, ...this.data.leaderboard]
        .sort((a, b) => b.score - a.score)
        .slice(0, 25);
    }

    if (victory && mode === 'story') {
      if (levelId >= this.data.unlockedLevels && levelId < TOTAL_STORY_SECTORS) {
        this.data.unlockedLevels = levelId + 1;
      }
      const prevStars = this.data.levelStars[levelId] || 0;
      if (stars > prevStars) {
        this.data.levelStars[levelId] = stars;
      }
    }

    if (victory && mode === 'daily') {
      this.data.dailyChallengeCompletedDate = getTodayKey();
    }

    // Gem rewards: premium currency earned from victories & boss clears.
    if (victory) {
      let gems = 3 + Math.floor(stars * 2);
      if (bossesDefeated > 0) gems += bossesDefeated * 4;
      this.data.gems += gems;
    }

    if (environmentUnlocked && !this.data.unlockedEnvironments.includes(environmentUnlocked)) {
      this.data.unlockedEnvironments.push(environmentUnlocked);
    }

    // Update daily missions
    this.data.dailyMissionsProgress['daily_bricks'] =
      (this.data.dailyMissionsProgress['daily_bricks'] || 0) + bricksDestroyed;
    this.data.dailyMissionsProgress['daily_combos'] = Math.max(
      this.data.dailyMissionsProgress['daily_combos'] || 0,
      maxCombo
    );
    this.data.dailyMissionsProgress['daily_powerups'] =
      (this.data.dailyMissionsProgress['daily_powerups'] || 0) + powerUpsCollected;
    this.data.dailyMissionsProgress['daily_boss'] =
      (this.data.dailyMissionsProgress['daily_boss'] || 0) + bossesDefeated;

    for (const mission of DAILY_MISSIONS) {
      if (
        !this.data.dailyMissionsClaimed.includes(mission.id) &&
        (this.data.dailyMissionsProgress[mission.id] || 0) >= mission.target
      ) {
        this.data.dailyMissionsClaimed.push(mission.id);
        this.addXpAndCoins(mission.rewardXp, mission.rewardCoins);
      }
    }

    // Check achievements
    const checkAch = (id: string, val: number) => {
      this.data.achievementProgress[id] = Math.max(this.data.achievementProgress[id] || 0, val);
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (
        def &&
        !this.data.achievementsUnlocked.includes(id) &&
        this.data.achievementProgress[id] >= def.target
      ) {
        this.data.achievementsUnlocked.push(id);
        this.data.coins += def.rewardCoins;
        newlyUnlockedAchievements.push(def.title);
      }
    };

    checkAch('first_blood', this.data.stats.totalBricksDestroyed);
    checkAch('demolition_expert', this.data.stats.totalBricksDestroyed);
    checkAch('apocalypse_architect', this.data.stats.totalBricksDestroyed);
    checkAch('combo_master', this.data.stats.highestCombo);
    checkAch('boss_slayer', this.data.stats.totalBossesDefeated);
    checkAch('core_shatterer', this.data.stats.totalBossesDefeated);
    checkAch('power_collector', this.data.stats.totalPowerUpsCollected);
    checkAch('high_roller', this.data.stats.highestScore);

    this.save();
    return newlyUnlockedAchievements;
  }

  unlockBall(id: BallTypeId, cost: number): boolean {
    if (this.data.unlockedBalls.includes(id)) {
      this.data.selectedBall = id;
      this.save();
      return true;
    }
    if (this.data.coins < cost) return false;
    this.data.coins -= cost;
    this.data.unlockedBalls.push(id);
    this.data.selectedBall = id;
    this.save();
    return true;
  }

  selectBall(id: BallTypeId): boolean {
    if (!this.data.unlockedBalls.includes(id)) return false;
    this.data.selectedBall = id;
    this.save();
    return true;
  }

  unlockPaddle(id: PaddleTypeId, cost: number): boolean {
    if (this.data.unlockedPaddles.includes(id)) {
      this.data.selectedPaddle = id;
      this.save();
      return true;
    }
    if (this.data.coins < cost) return false;
    this.data.coins -= cost;
    this.data.unlockedPaddles.push(id);
    this.data.selectedPaddle = id;
    this.save();
    return true;
  }

  selectPaddle(id: PaddleTypeId): boolean {
    if (!this.data.unlockedPaddles.includes(id)) return false;
    this.data.selectedPaddle = id;
    this.save();
    return true;
  }

  buyUpgrade(key: keyof PlayerSaveData['upgrades'], cost: number, maxLevel: number): boolean {
    if (this.data.upgrades[key] >= maxLevel) return false;
    if (this.data.coins < cost) return false;
    this.data.coins -= cost;
    this.data.upgrades[key] += 1;
    this.save();
    return true;
  }

  setPlayerProfile(name: string, avatarId: string): void {
    this.data.playerName = name.trim().slice(0, 14) || 'PILOT-01';
    this.data.avatarId = avatarId;
    this.save();
  }

  addGems(amount: number): void {
    this.data.gems = Math.max(0, this.data.gems + Math.round(amount));
    this.save();
  }

  spendGems(amount: number): boolean {
    if (this.data.gems < amount) return false;
    this.data.gems -= amount;
    this.save();
    return true;
  }

  updateSettings(partial: Partial<PlayerSaveData['settings']>): void {
    this.data.settings = { ...this.data.settings, ...partial };
    this.save();
  }

  resetProgress(): void {
    this.data = createDefaultSave();
    this.save();
  }
}

export const saveManager = new SaveManager();
