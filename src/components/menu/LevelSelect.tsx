import gsap from 'gsap';
import { ArrowLeft, Gauge, Lock, Play, Star, Trophy } from 'lucide-react';
import { CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { DIFFICULTY_CONFIGS, DIFFICULTY_ORDER } from '../../config/difficulty';
import { ENVIRONMENT_CONFIGS } from '../../config/environments';
import { getLevelGuide } from '../../config/levelGuide';
import { TOTAL_STORY_SECTORS } from '../../config/constants';
import { REGION_EMBLEMS, UI_ASSETS } from '../../config/uiAssets';
import { levelManager, STORY_REGIONS } from '../../game/levels/LevelManager';
import { useGameStore } from '../../store/useGameStore';
import { AnimatedNumber } from '../ui/AnimatedNumber';

export function LevelSelect() {
  const { saveData, setScreen, startRun, updateSettings } = useGameStore();
  const levels = levelManager.getStoryLevels();
  const difficulty = DIFFICULTY_CONFIGS[saveData.settings.difficulty];
  const mapRef = useRef<HTMLDivElement>(null);

  const clearedSectors = useMemo(
    () => levels.filter((l) => (saveData.levelStars[l.id] || 0) > 0).length,
    [levels, saveData.levelStars]
  );
  const totalStars = useMemo(
    () => Object.values(saveData.levelStars).reduce((a, b) => a + b, 0),
    [saveData.levelStars]
  );
  const progressPct = Math.round((clearedSectors / TOTAL_STORY_SECTORS) * 100);

  const [selectedId, setSelectedId] = useState(() =>
    Math.min(levels.length, Math.max(1, saveData.unlockedLevels))
  );

  useEffect(() => {
    const nodes = mapRef.current?.querySelectorAll('.region-block');
    if (!nodes || nodes.length === 0) return;
    gsap.fromTo(
      nodes,
      { y: 28, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, stagger: 0.05, ease: 'power3.out' }
    );
  }, []);

  const selected = levels[selectedId - 1];
  const selectedUnlocked = selected.id <= saveData.unlockedLevels;
  const selectedEnv = ENVIRONMENT_CONFIGS[selected.environment];
  const selectedStars = saveData.levelStars[selected.id] || 0;
  const guide = getLevelGuide(selected, 'story');

  return (
    <div className="ui-overlay panel-backdrop world-map-overlay">
      <div className="panel-shell">
        <div className="panel-header">
          <button className="btn-icon" onClick={() => setScreen('MAIN_MENU')}>
            <ArrowLeft size={18} /> Back
          </button>
          <h2>STORY CAMPAIGN</h2>
          <div className="header-stat-cluster">
            <span className="coins-chip">
              <Trophy size={14} />
              <AnimatedNumber value={totalStars} /> STARS
            </span>
            <span className="coins-chip">{saveData.coins.toLocaleString()} COINS</span>
          </div>
        </div>

        <div className="campaign-progress">
          <div className="campaign-progress-head">
            <span className="cyan-text">
              <AnimatedNumber value={clearedSectors} /> / {TOTAL_STORY_SECTORS} sectors cleared
            </span>
            <span className="muted-text">{STORY_REGIONS.length} regions · {progressPct}%</span>
          </div>
          <div className="campaign-progress-track">
            <div className="campaign-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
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

        <div ref={mapRef} className="world-map">
          {STORY_REGIONS.map((region) => {
            const env = ENVIRONMENT_CONFIGS[region.environment];
            const regionLevels = levels.slice(region.fromSector - 1, region.toSector);
            const regionCleared = regionLevels.filter(
              (l) => (saveData.levelStars[l.id] || 0) > 0
            ).length;

            return (
              <section
                key={region.index}
                className="region-block"
                style={{ '--region-color': env.primaryColor } as CSSProperties}
              >
                <div className="region-head">
                  <img
                    src={REGION_EMBLEMS[region.index]}
                    alt=""
                    className="region-emblem"
                    aria-hidden
                  />
                  <span className="region-index">REGION {String(region.index + 1).padStart(2, '0')}</span>
                  <span className="region-name">{region.name}</span>
                  <span className="region-env" style={{ color: env.primaryColor }}>
                    {env.name}
                  </span>
                  <span className="region-cleared">
                    {regionCleared}/{regionLevels.length}
                  </span>
                </div>

                <div className="region-path">
                  {regionLevels.map((lvl) => {
                    const stars = saveData.levelStars[lvl.id] || 0;
                    const unlocked = lvl.id <= saveData.unlockedLevels;
                    const cleared = stars > 0;
                    const isCurrent = lvl.id === saveData.unlockedLevels;
                    const classes = [
                      'map-node',
                      cleared ? 'cleared' : '',
                      isCurrent ? 'current' : '',
                      unlocked ? 'unlocked' : 'locked',
                      lvl.id === selectedId ? 'selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <button
                        key={lvl.id}
                        className={classes}
                        // One tap on an unlocked sector deploys straight into it, so the player
                        // never has to hunt for a separate play button. Locked sectors just
                        // select (showing the lock hint below).
                        onClick={() => {
                          setSelectedId(lvl.id);
                          if (unlocked) void startRun('story', lvl.id);
                        }}
                        data-tip={
                          unlocked
                            ? `Deploy to ${lvl.name.replace(/^Sector \d+:\s*/, '')}`
                            : 'Clear earlier sectors to unlock'
                        }
                      >
                        <span className="map-node-dot">
                          {!unlocked ? (
                            <Lock size={13} />
                          ) : lvl.bossId ? (
                            <img
                              src={UI_ASSETS.badges.bossSkull}
                              alt="Boss"
                              className="node-boss-badge"
                            />
                          ) : (
                            String(lvl.id).padStart(2, '0')
                          )}
                        </span>
                        <span className="map-node-stars">
                          {[1, 2, 3].map((s) => (
                            <i key={s} className={s <= stars ? 'on' : ''} />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      <div className="sector-detail" style={{ '--region-color': selectedEnv.primaryColor } as CSSProperties}>
        <div className="sector-detail-main">
          <div className="sector-detail-head">
            <span className="level-num">SECTOR {String(selected.id).padStart(2, '0')}</span>
            {selected.bossId && (
              <span className="boss-tag">
                <img src={UI_ASSETS.badges.bossSkull} alt="" className="inline-badge-xs" aria-hidden />
                BOSS
              </span>
            )}
            <span className={`diff-badge diff-${selected.difficulty.toLowerCase()}`}>
              {selected.difficulty}
            </span>
            <span className="reward-text">+{selected.rewardCoins}c</span>
          </div>
          <h3>{selected.name.replace(/^Sector \d+:\s*/, '')}</h3>
          <div className="sector-detail-sub">
            <span className="env-pill" style={{ color: selectedEnv.primaryColor }}>
              {selectedEnv.name}
            </span>
            <span className="objective-text">{guide.objective}</span>
          </div>
          <div className="stars-row">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                size={16}
                className={s <= selectedStars ? 'star-filled' : 'star-empty'}
                fill={s <= selectedStars ? '#ffd700' : 'none'}
              />
            ))}
          </div>
          {guide.threats.length > 0 && (
            <div className="threat-chips">
              {guide.threats.map((t) => (
                <span key={t.id} className="threat-chip" style={{ borderColor: t.color, color: t.color }}>
                  {t.name}
                </span>
              ))}
            </div>
          )}
          <div className="level-tip">{guide.tip}</div>
        </div>

        <button
          disabled={!selectedUnlocked}
          className="btn-play-deploy"
          onClick={() => void startRun('story', selected.id)}
          data-tip={selectedUnlocked ? `Deploy to ${selected.name}` : 'Clear earlier sectors to unlock'}
        >
          {selectedUnlocked ? (
            <>
              <Play size={18} /> DEPLOY
            </>
          ) : (
            <>
              <Lock size={18} /> LOCKED
            </>
          )}
        </button>
      </div>
    </div>
  );
}
