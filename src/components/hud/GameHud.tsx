import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Crosshair,
  Flame,
  Gem,
  Ghost,
  Heart,
  Magnet,
  Maximize2,
  Pause,
  Rocket,
  Settings,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { POWERUP_CONFIGS } from '../../config/powerups';
import { UI_ASSETS } from '../../config/uiAssets';
import { ACHIEVEMENTS } from '../../config/progression';
import { getLevelGuide } from '../../config/levelGuide';
import { levelManager } from '../../game/levels/LevelManager';
import { saveManager } from '../../game/systems/SaveManager';
import { getGameEngine, useGameStore } from '../../store/useGameStore';
import { POWERUP_ICONS } from './powerupIcons';
import { useEffect, useState } from 'react';

export function GameHud() {
  const { hud, pauseGame, saveData, setScreen } = useGameStore();
  const engine = getGameEngine();

  const [banner, setBanner] = useState<string | null>(null);

  // Show the objective briefly whenever a new sector/wave starts.
  useEffect(() => {
    if (!hud) return;
    const level = levelManager.getLevel(hud.mode, hud.levelId);
    const guide = getLevelGuide(level, hud.mode);
    setBanner(guide.objective);
    const timer = setTimeout(() => setBanner(null), 5000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hud?.mode, hud?.levelId]);

  if (!hud) return null;

  const progressPct = Math.round(
    ((hud.bricksTotal - hud.bricksRemaining) / Math.max(1, hud.bricksTotal)) * 100
  );
  const energyPct = Math.round((hud.energy / hud.maxEnergy) * 100);

  const nextXp = saveManager.xpForNextLevel(saveData.level);
  const xpPct = Math.min(100, Math.round((saveData.xp / Math.max(1, nextXp)) * 100));

  const sectorNumber = hud.levelId.toString().padStart(2, '0');
  const objective = hud.boss && hud.boss.alive
    ? `DESTROY ${hud.boss.name.toUpperCase()}`
    : 'SHATTER ALL BRICKS';

  const nextAchievement = ACHIEVEMENTS.find(
    (a) => !saveData.achievementsUnlocked.includes(a.id)
  );
  const achProgress = nextAchievement
    ? Math.min(
        nextAchievement.target,
        saveData.achievementProgress[nextAchievement.id] ?? 0
      )
    : 0;
  const achPct = nextAchievement
    ? Math.round((achProgress / nextAchievement.target) * 100)
    : 100;

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const activeBuffBadges = [
    hud.activeBuffs.shieldActive
      ? {
          key: 'shield',
          label: 'ENERGY SHIELD',
          color: POWERUP_CONFIGS.energy_shield.color,
          icon: <Shield size={12} />,
        }
      : null,
    hud.activeBuffs.paddleExpandTimer > 0
      ? {
          key: 'expand',
          label: `WIDE ${Math.ceil(hud.activeBuffs.paddleExpandTimer)}s`,
          color: POWERUP_CONFIGS.paddle_expand.color,
          icon: <Maximize2 size={12} />,
        }
      : null,
    hud.activeBuffs.laserTimer > 0
      ? {
          key: 'laser',
          label: `LASER ${Math.ceil(hud.activeBuffs.laserTimer)}s`,
          color: POWERUP_CONFIGS.laser_attack.color,
          icon: <Crosshair size={12} />,
        }
      : null,
    hud.activeBuffs.magnetTimer > 0
      ? {
          key: 'magnet',
          label: `MAGNET ${Math.ceil(hud.activeBuffs.magnetTimer)}s`,
          color: POWERUP_CONFIGS.magnet_mode.color,
          icon: <Magnet size={12} />,
        }
      : null,
    hud.activeBuffs.explosiveBallTimer > 0
      ? {
          key: 'blast',
          label: `BLAST ${Math.ceil(hud.activeBuffs.explosiveBallTimer)}s`,
          color: POWERUP_CONFIGS.explosive_ball.color,
          icon: <Flame size={12} />,
        }
      : null,
    hud.activeBuffs.scoreMultiplierTimer > 0
      ? {
          key: 'mult',
          label: `2X SCORE ${Math.ceil(hud.activeBuffs.scoreMultiplierTimer)}s`,
          color: POWERUP_CONFIGS.score_multiplier.color,
          icon: <Sparkles size={12} />,
        }
      : null,
    hud.activeBuffs.slowMotionTimer > 0
      ? {
          key: 'slow',
          label: `CHRONO ${Math.ceil(hud.activeBuffs.slowMotionTimer)}s`,
          color: POWERUP_CONFIGS.slow_motion.color,
          icon: <Clock size={12} />,
        }
      : null,
    hud.activeBuffs.gravityControlTimer > 0
      ? {
          key: 'grav',
          label: `GRAV-AIM ${Math.ceil(hud.activeBuffs.gravityControlTimer)}s`,
          color: POWERUP_CONFIGS.gravity_control.color,
          icon: <Zap size={12} />,
        }
      : null,
    hud.activeBuffs.ghostBallTimer > 0
      ? {
          key: 'ghost',
          label: `GHOST ${Math.ceil(hud.activeBuffs.ghostBallTimer)}s`,
          color: POWERUP_CONFIGS.ghost_ball.color,
          icon: <Ghost size={12} />,
        }
      : null,
    hud.activeBuffs.invincibilityTimer > 0
      ? {
          key: 'aegis',
          label: `AEGIS ${Math.ceil(hud.activeBuffs.invincibilityTimer)}s`,
          color: POWERUP_CONFIGS.invincibility.color,
          icon: <Shield size={12} />,
        }
      : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <div className="hud-layer">
      {/* ============ TOP ROW ============ */}
      <div className="hud-top-bar" onClick={stopProp} onTouchStart={stopProp}>
        {/* TOP LEFT — Pilot identity + score */}
        <div className="hud-pilot-card glass-panel">
          <div className="avatar-orb" data-avatar={saveData.avatarId}>
            {saveData.playerName.charAt(0).toUpperCase()}
          </div>
          <div className="pilot-meta">
            <div className="pilot-name-row">
              <span className="pilot-name">{saveData.playerName}</span>
              <span className="level-pill">LVL {saveData.level}</span>
            </div>
            <div className="xp-mini-wrap">
              <div className="xp-mini-fill" style={{ width: `${xpPct}%` }} />
            </div>
            <div className="pilot-scores">
              <span className="score-live">
                SCORE <strong>{hud.score.toLocaleString()}</strong>
              </span>
              <span className="score-best">
                BEST <strong>{hud.bestScore.toLocaleString()}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* TOP CENTER — Sector + objective + progress */}
        <div className="hud-sector-card glass-panel">
          <div className="sector-eyebrow">SECTOR {sectorNumber}</div>
          <div className="sector-label">{hud.levelName}</div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="sub-metrics">
            <span className="sector-objective">{objective}</span>
            <span>BRICKS {hud.bricksRemaining}</span>
            <span className="sector-pct">{progressPct}%</span>
          </div>
        </div>

        {/* TOP RIGHT — Currency, lives, pause + settings */}
        <div className="hud-top-right">
          <div className="hud-currency glass-panel">
            <span className="currency-chip">
              <Coins size={13} />
              {saveData.coins.toLocaleString()}
            </span>
            <span className="currency-chip gem">
              <Gem size={13} />
              {saveData.gems.toLocaleString()}
            </span>
          </div>
          <div className="hud-actions glass-panel">
            <div className="lives-row">
              {Array.from({ length: Math.min(5, hud.lives) }).map((_, i) => (
                <Heart key={i} size={15} fill="#ff2a6d" color="#ff2a6d" />
              ))}
              {hud.lives > 5 && <span className="lives-overflow">+{hud.lives - 5}</span>}
            </div>
            <button
              className="hud-action-btn"
              onClick={pauseGame}
              aria-label="Pause"
              title="Pause [Esc]"
            >
              <Pause size={18} />
            </button>
            <button
              className="hud-action-btn"
              onClick={() => {
                pauseGame();
                setScreen('SETTINGS');
              }}
              aria-label="Settings"
              title="Settings"
            >
              <Settings size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* ============ LEFT PANEL — Power-up inventory ============ */}
      <div className="hud-side-panel hud-left-panel glass-panel" onClick={stopProp} onTouchStart={stopProp}>
        <div className="side-panel-title">
          <Zap size={12} /> POWER-UPS
        </div>
        {hud.powerUpInventory.length === 0 ? (
          <div className="side-empty">NO CHARGES<br />BREAK BRICKS</div>
        ) : (
          hud.powerUpInventory.map((item) => {
            const cfg = POWERUP_CONFIGS[item.type];
            const ready = item.cooldown <= 0;
            const cdPct =
              item.cooldownMax > 0 ? (item.cooldown / item.cooldownMax) * 100 : 0;
            return (
              <button
                key={item.type}
                className={`pu-slot ${ready ? 'ready' : 'cooling'}`}
                style={{ ['--pu-color' as string]: cfg.color }}
                onClick={() => engine.deployPowerUp(item.type)}
                disabled={!ready}
                title={`${cfg.name} — ${ready ? 'Deploy' : 'Cooling down'}`}
              >
                <span className="pu-icon">{POWERUP_ICONS[item.type]}</span>
                <span className="pu-meta">
                  <span className="pu-name">{cfg.shortLabel}</span>
                  <span className="pu-count">x{item.count}</span>
                </span>
                {!ready && (
                  <span className="pu-cooldown" style={{ width: `${cdPct}%` }} />
                )}
              </button>
            );
          })
        )}
      </div>

      {/* ============ RIGHT PANEL — Mission / combo / achievement / time ============ */}
      <div className="hud-side-panel hud-right-panel glass-panel" onClick={stopProp} onTouchStart={stopProp}>
        <div className="side-panel-title">
          <Crosshair size={12} /> MISSION
        </div>

        <div className="mission-block">
          <small>OBJECTIVE</small>
          <strong className="mission-objective">{objective}</strong>
        </div>

        <div className={`mission-block combo ${hud.combo > 1 ? 'hot' : ''}`}>
          <small>COMBO</small>
          <strong className="combo-value">{hud.combo}x</strong>
          <span className="combo-mult">{hud.multiplier.toFixed(1)}x SCORE</span>
        </div>

        {hud.timeRemaining !== null && (
          <div className={`mission-block time ${hud.timeRemaining < 15 ? 'urgent' : ''}`}>
            <small>TIME LEFT</small>
            <strong>{Math.ceil(hud.timeRemaining)}s</strong>
          </div>
        )}

        {nextAchievement && (
          <div className="mission-block ach">
            <small>ACHIEVEMENT</small>
            <span className="ach-title">{nextAchievement.title}</span>
            <div className="ach-track">
              <div className="ach-fill" style={{ width: `${achPct}%` }} />
            </div>
            <span className="ach-val">
              {achProgress.toLocaleString()} / {nextAchievement.target.toLocaleString()}
            </span>
          </div>
        )}
      </div>

      {/* ============ CENTER OVERLAYS ============ */}
      <div className="hud-center-stack">
        {banner && (
          <div className="hud-objective-banner glass-panel">
            <div className="objective-banner-goal">
              <Crosshair size={14} /> {banner}
            </div>
          </div>
        )}

        {hud.boss && hud.boss.alive && (
          <div className="boss-hud-bar glass-panel">
            <div className="boss-title-row">
              <span>
                <img src={UI_ASSETS.badges.bossSkull} alt="" className="inline-badge-sm" aria-hidden />
                {hud.boss.name} — PHASE {hud.boss.phase}/{hud.boss.maxPhases}
              </span>
              <span>
                HP {Math.ceil(hud.boss.hp)}/{hud.boss.maxHp}
                {hud.boss.shieldActive && hud.boss.shieldHp > 0
                  ? ` • SHIELD ${Math.ceil(hud.boss.shieldHp)}`
                  : ''}
              </span>
            </div>
            <div className="boss-hp-track">
              <div
                className="boss-hp-fill"
                style={{ width: `${(hud.boss.hp / hud.boss.maxHp) * 100}%` }}
              />
              {hud.boss.shieldActive && hud.boss.shieldHp > 0 && (
                <div
                  className="boss-shield-fill"
                  style={{ width: `${(hud.boss.shieldHp / hud.boss.maxShieldHp) * 100}%` }}
                />
              )}
            </div>
          </div>
        )}

        <div className="hud-banners">
          {hud.realityShift !== 'none' && (
            <div className="reality-banner">
              REALITY SHIFT: {hud.realityShift.replace('_', ' ').toUpperCase()} (
              {Math.ceil(hud.realityShiftTimer)}s)
            </div>
          )}
          {hud.finalChaosActive && <div className="chaos-banner">FINAL CHAOS ACTIVE</div>}
          {hud.statusMessage && <div className="status-toast glass-panel">{hud.statusMessage}</div>}
        </div>

        {hud.pickupSign && (
          <div
            className="pickup-sign"
            style={{ ['--pu-color' as string]: POWERUP_CONFIGS[hud.pickupSign].color }}
          >
            {POWERUP_ICONS[hud.pickupSign]}
          </div>
        )}

        {activeBuffBadges.length > 0 && (
          <div className="active-buffs-row">
            {activeBuffBadges.map((b) => (
              <span
                key={b.key}
                className="buff-pill"
                style={{
                  borderColor: b.color,
                  color: '#ffffff',
                  boxShadow: `0 0 12px ${b.color}44`,
                  background: `linear-gradient(135deg, rgba(8,14,32,0.86), ${b.color}33)`,
                }}
              >
                <span style={{ color: b.color, display: 'inline-flex' }}>{b.icon}</span>
                {b.label}
              </span>
            ))}
          </div>
        )}

        {hud.hasStuckBall && (
          <div className="launch-prompt glass-panel" onClick={() => engine.launchBall()}>
            TAP / CLICK / SPACE TO LAUNCH
          </div>
        )}
      </div>

      {/* ============ BOTTOM DOCK ============ */}
      <div className="hud-bottom-dock" onClick={stopProp} onTouchStart={stopProp}>
        {saveData.settings.virtualButtons && (
          <div className="virtual-dpad">
            <button
              className="dpad-btn glass-panel"
              onPointerDown={() => {
                engine.input.setVirtualMoveDir(-1);
              }}
              onPointerUp={() => {
                engine.input.setVirtualMoveDir(0);
              }}
              onPointerLeave={() => {
                engine.input.setVirtualMoveDir(0);
              }}
            >
              <ChevronLeft size={28} />
            </button>
            <button
              className="dpad-btn glass-panel"
              onPointerDown={() => {
                engine.input.setVirtualMoveDir(1);
              }}
              onPointerUp={() => {
                engine.input.setVirtualMoveDir(0);
              }}
              onPointerLeave={() => {
                engine.input.setVirtualMoveDir(0);
              }}
            >
              <ChevronRight size={28} />
            </button>
          </div>
        )}

        <div className="energy-ability-cluster">
          <div className="energy-meter-wrap glass-panel">
            <div className="energy-label">
              <span>CORE ENERGY</span>
              <span>{energyPct}%</span>
            </div>
            <div className="energy-bar-track">
              <div
                className={`energy-bar-fill ${hud.ultimateReady ? 'ready' : ''}`}
                style={{ width: `${energyPct}%` }}
              />
            </div>
          </div>

          <div className="ability-buttons-row">
            <button
              className={`ability-btn glass-panel ${hud.ultimateReady ? 'ready' : ''}`}
              onClick={() => engine.activateAbilitySlot(1)}
              title="Ultimate Nova [1 / Q]"
            >
              <Zap size={18} />
              <span>NOVA</span>
              <small>[1]</small>
            </button>

            <button
              className="ability-btn risk glass-panel"
              onClick={() => engine.activateAbilitySlot(2)}
              title="Risk Overdrive (-1 Life) [2 / E]"
            >
              <Flame size={18} />
              <span>RISK</span>
              <small>[2]</small>
            </button>

            <button
              className={`ability-btn glass-panel ${hud.timeEchoReady ? 'ready' : ''}`}
              onClick={() => engine.activateAbilitySlot(3)}
              title="Time Echo (25 Energy) [3 / R]"
            >
              <Clock size={18} />
              <span>ECHO</span>
              <small>[3]</small>
            </button>

            <button
              className="ability-btn glass-panel"
              onClick={() => engine.activateAbilitySlot(4)}
              title="Aegis Shield (30 Energy) [4 / F]"
            >
              <Shield size={18} />
              <span>AEGIS</span>
              <small>[4]</small>
            </button>

            {hud.hasStuckBall && (
              <button className="ability-btn launch-btn" onClick={() => engine.launchBall()}>
                <Rocket size={18} />
                <span>FIRE</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
