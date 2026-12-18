import gsap from 'gsap';
import {
  Award,
  Flame,
  Gamepad2,
  Gauge,
  Gem,
  GraduationCap,
  Package,
  Play,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
  UserRound,
  Zap,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { BALL_CONFIGS } from '../../config/balls';
import { DIFFICULTY_CONFIGS, DIFFICULTY_ORDER } from '../../config/difficulty';
import { PADDLE_CONFIGS } from '../../config/paddles';
import { saveManager } from '../../game/systems/SaveManager';
import { useGameStore } from '../../store/useGameStore';
import { UI_ASSETS } from '../../config/uiAssets';
import { AnimatedNumber } from '../ui/AnimatedNumber';

export function MainMenu() {
  const { saveData, setScreen, startRun, updateSettings, setTutorialOpen } = useGameStore();
  const logoRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logoRef.current) {
      gsap.fromTo(
        logoRef.current,
        { y: -24, opacity: 0, scale: 0.94 },
        { y: 0, opacity: 1, scale: 1, duration: 0.65, ease: 'power3.out' }
      );
    }
    if (gridRef.current) {
      gsap.fromTo(
        gridRef.current.children,
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, stagger: 0.04, ease: 'power2.out' }
      );
    }
  }, []);

  const nextXp = saveManager.xpForNextLevel(saveData.level);
  const xpPct = Math.min(100, Math.round((saveData.xp / nextXp) * 100));
  const difficulty = DIFFICULTY_CONFIGS[saveData.settings.difficulty];

  return (
    <div className="ui-overlay menu-backdrop">
      <div className="top-status-bar">
        <button
          className="player-badge"
          onClick={() => setScreen('PROFILE')}
          data-tip="Your pilot level, XP and identity"
        >
          <span className="avatar-orb" data-avatar={saveData.avatarId} aria-hidden>
            {saveData.playerName.charAt(0).toUpperCase()}
          </span>
          <span className="lvl-pill">LVL {saveData.level}</span>
          <div className="xp-mini-wrap">
            <div className="xp-mini-fill" style={{ width: `${xpPct}%` }} />
          </div>
          <span className="xp-text">{saveData.playerName}</span>
        </button>

        <div className="currency-cluster">
          <div className="currency-badge" data-tip="Coins — spend these in the Shop">
            <Sparkles size={16} />
            <span><AnimatedNumber value={saveData.coins} /></span>
          </div>
          <div className="currency-badge gem-badge" data-tip="Gems — earned from victories & bosses">
            <Gem size={16} />
            <span><AnimatedNumber value={saveData.gems} /></span>
          </div>
        </div>
      </div>

      <div className="menu-center-panel">
        <div ref={logoRef} className="hero-logo-block">
          <div className="hero-eyebrow">COSMIC ARCADE UNIVERSE</div>
          <h1 className="hero-title">
            NEON BREACH
            <span className="hero-subtitle">SHATTER THE STARS</span>
          </h1>
          <img
            src={UI_ASSETS.chrome.dividerOrnament}
            alt=""
            className="chrome-divider hero-divider"
            aria-hidden
          />
          <p className="hero-instructions">
            Move your paddle, keep the ball in play, and smash every glowing brick.
          </p>
          <div className="loadout-pills">
            <span data-tip="Your equipped ball">
              <Zap size={14} /> {BALL_CONFIGS[saveData.selectedBall].name}
            </span>
            <span data-tip="Your equipped paddle">
              <Shield size={14} /> {PADDLE_CONFIGS[saveData.selectedPaddle].name}
            </span>
          </div>
        </div>

        <div className="primary-cta-row">
          <button
            className="btn-primary-neon"
            onClick={() => setScreen('LEVEL_SELECT')}
            data-tip="Choose any unlocked sector to play"
          >
            <Play size={20} />
            <span>PLAY CAMPAIGN</span>
          </button>

          <button
            className="btn-accent-neon"
            onClick={() => void startRun('story', saveData.unlockedLevels)}
            data-tip={`Jump straight into Sector ${saveData.unlockedLevels}`}
          >
            <Flame size={20} />
            <span>QUICK PLAY — SECTOR {String(saveData.unlockedLevels).padStart(2, '0')}</span>
          </button>
        </div>

        <div className="difficulty-row" data-tip={difficulty.description}>
          <span className="difficulty-label">
            <Gauge size={15} /> Difficulty
          </span>
          <div className="segmented">
            {DIFFICULTY_ORDER.map((id) => {
              const cfg = DIFFICULTY_CONFIGS[id];
              return (
                <button
                  key={id}
                  className={saveData.settings.difficulty === id ? 'active' : ''}
                  style={
                    saveData.settings.difficulty === id ? { background: cfg.accent } : undefined
                  }
                  onClick={() => updateSettings({ difficulty: id })}
                  title={cfg.description}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>
        </div>

        <div ref={gridRef} className="menu-nav-grid">
          <button
            className="nav-card"
            onClick={() => setScreen('PROFILE')}
            data-tip="View your pilot level, stats and identity"
          >
            <UserRound size={22} />
            <span>Pilot Profile</span>
            <small>Level, stats &amp; identity</small>
          </button>

          <button
            className="nav-card"
            onClick={() => setScreen('MODE_SELECT')}
            data-tip="Play Story, Endless or Time Attack"
          >
            <Gamepad2 size={22} />
            <span>Game Modes</span>
            <small>3 core modes</small>
          </button>

          <button
            className="nav-card"
            onClick={() => setScreen('BALL_COLLECTION')}
            data-tip="Pick and unlock energy balls"
          >
            <Zap size={22} />
            <span>Balls</span>
            <small>{saveData.unlockedBalls.length}/12 Unlocked</small>
          </button>

          <button
            className="nav-card"
            onClick={() => setScreen('PADDLE_COLLECTION')}
            data-tip="Pick and unlock paddles"
          >
            <Shield size={22} />
            <span>Paddles</span>
            <small>{saveData.unlockedPaddles.length}/9 Unlocked</small>
          </button>

          <button
            className="nav-card"
            onClick={() => setScreen('POWERUP_INVENTORY')}
            data-tip="Learn what every power-up does"
          >
            <Package size={22} />
            <span>Power-Ups</span>
            <small>14 types explained</small>
          </button>

          <button
            className="nav-card"
            onClick={() => setScreen('SHOP')}
            data-tip="Spend coins on permanent upgrades"
          >
            <ShoppingBag size={22} />
            <span>Shop</span>
            <small>Upgrades</small>
          </button>

          <button
            className="nav-card"
            onClick={() => setScreen('ACHIEVEMENTS')}
            data-tip="Track your milestones and rewards"
          >
            <Award size={22} />
            <span>Achievements</span>
            <small>{saveData.achievementsUnlocked.length}/8 Unlocked</small>
          </button>

          <button
            className="nav-card"
            onClick={() => setScreen('LEADERBOARD')}
            data-tip="See your best scores"
          >
            <Trophy size={22} />
            <span>Leaderboard</span>
            <small>Best: {saveData.stats.highestScore.toLocaleString()}</small>
          </button>

          <button
            className="nav-card"
            onClick={() => setTutorialOpen(true)}
            data-tip="Replay the beginner guide anytime"
          >
            <GraduationCap size={22} />
            <span>How To Play</span>
            <small>Replay the guide</small>
          </button>

          <button
            className="nav-card"
            onClick={() => setScreen('SETTINGS')}
            data-tip="Audio, graphics and controls"
          >
            <Settings size={22} />
            <span>Settings</span>
            <small>Audio &amp; {saveData.settings.quality}</small>
          </button>
        </div>
      </div>
    </div>
  );
}
