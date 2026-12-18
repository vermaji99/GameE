import { ArrowLeft, Check, Lock, Sparkles, Timer, Trophy, Zap } from 'lucide-react';
import { BALL_TYPE_LIST } from '../../config/balls';
import { PADDLE_TYPE_LIST } from '../../config/paddles';
import { POWERUP_LIST } from '../../config/powerups';
import { ACHIEVEMENTS, DAILY_MISSIONS, SHOP_UPGRADES } from '../../config/progression';
import { POWERUP_ICONS, powerUpRarity } from '../hud/powerupIcons';
import { useGameStore } from '../../store/useGameStore';

export function CollectionAndShop() {
  const {
    screen,
    saveData,
    setScreen,
    buyOrSelectBall,
    buyOrSelectPaddle,
    buyUpgrade,
  } = useGameStore();

  return (
    <div className="ui-overlay panel-backdrop">
      <div className="panel-shell">
        <div className="panel-header">
          <button className="btn-icon" onClick={() => setScreen('MAIN_MENU')}>
            <ArrowLeft size={18} /> Back
          </button>
          <h2>
            {screen === 'BALL_COLLECTION' && 'ENERGY BALL ARSENAL (12 TYPES)'}
            {screen === 'PADDLE_COLLECTION' && 'PADDLE CHASSIS & UPGRADES (9 TYPES)'}
            {screen === 'SHOP' && 'CORE SYSTEM UPGRADE SHOP'}
            {screen === 'ACHIEVEMENTS' && 'DAILY MISSIONS & ACHIEVEMENTS'}
            {screen === 'LEADERBOARD' && 'LOCAL HALL OF DESTRUCTION'}
            {screen === 'POWERUP_INVENTORY' && 'POWER-UP CODEX (14 TYPES)'}
          </h2>
          <div className="coins-chip">
            <Sparkles size={14} /> {saveData.coins.toLocaleString()} COINS
          </div>
        </div>

        {screen === 'BALL_COLLECTION' && (
          <div className="cards-grid">
            {BALL_TYPE_LIST.map((ball) => {
              const unlocked = saveData.unlockedBalls.includes(ball.id);
              const selected = saveData.selectedBall === ball.id;
              const canAfford = saveData.coins >= ball.cost;
              return (
                <div
                  key={ball.id}
                  className={`item-card ${selected ? 'selected' : ''}`}
                  style={{ borderColor: selected ? ball.color : undefined }}
                >
                  <div className="item-head">
                    <span
                      className="color-orb"
                      style={{
                        background: ball.color,
                        boxShadow: `0 0 14px ${ball.emissive}`,
                      }}
                    />
                    <div>
                      <h3>{ball.name}</h3>
                      <span className="tag-pill">{ball.abilityTag}</span>
                    </div>
                  </div>
                  <p>{ball.description}</p>
                  <div className="stat-row">
                    <span>SPD: {ball.baseSpeed}</span>
                    <span>DMG: {ball.damage}x</span>
                  </div>
                  <button
                    className={`btn-card-action ${selected ? 'active' : ''}`}
                    disabled={!unlocked && !canAfford}
                    onClick={() => buyOrSelectBall(ball.id)}
                  >
                    {selected ? (
                      <>
                        <Check size={15} /> EQUIPPED
                      </>
                    ) : unlocked ? (
                      'EQUIP'
                    ) : (
                      <>
                        <Lock size={14} /> UNLOCK ({ball.cost}c)
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {screen === 'PADDLE_COLLECTION' && (
          <div className="cards-grid">
            {PADDLE_TYPE_LIST.map((pad) => {
              const unlocked = saveData.unlockedPaddles.includes(pad.id);
              const selected = saveData.selectedPaddle === pad.id;
              const canAfford = saveData.coins >= pad.cost;
              return (
                <div
                  key={pad.id}
                  className={`item-card ${selected ? 'selected' : ''}`}
                  style={{ borderColor: selected ? pad.color : undefined }}
                >
                  <div className="item-head">
                    <span
                      className="paddle-preview"
                      style={{
                        background: `linear-gradient(90deg, ${pad.color}, ${pad.accentColor})`,
                      }}
                    />
                    <div>
                      <h3>{pad.name}</h3>
                      <span className="tag-pill">{pad.abilityDescription}</span>
                    </div>
                  </div>
                  <p>{pad.description}</p>
                  <div className="stat-row">
                    <span>WIDTH: {Math.round(pad.widthMultiplier * 100)}%</span>
                    <span>THRUST: {Math.round(pad.speedMultiplier * 100)}%</span>
                  </div>
                  <button
                    className={`btn-card-action ${selected ? 'active' : ''}`}
                    disabled={!unlocked && !canAfford}
                    onClick={() => buyOrSelectPaddle(pad.id)}
                  >
                    {selected ? (
                      <>
                        <Check size={15} /> EQUIPPED
                      </>
                    ) : unlocked ? (
                      'EQUIP'
                    ) : (
                      <>
                        <Lock size={14} /> UNLOCK ({pad.cost}c)
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {screen === 'SHOP' && (
          <div className="cards-grid">
            {SHOP_UPGRADES.map((up) => {
              const lvl = saveData.upgrades[up.key];
              const maxed = lvl >= up.maxLevel;
              const cost = up.baseCost + lvl * up.costStep;
              const canAfford = saveData.coins >= cost;
              return (
                <div key={up.key} className="item-card">
                  <div className="item-head">
                    <Zap size={22} color="#00e5ff" />
                    <div>
                      <h3>{up.name}</h3>
                      <span className="tag-pill">
                        LEVEL {lvl} / {up.maxLevel}
                      </span>
                    </div>
                  </div>
                  <p>{up.description}</p>
                  <div className="tier-dots">
                    {Array.from({ length: up.maxLevel }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`tier-dot ${idx < lvl ? 'filled' : ''}`}
                      />
                    ))}
                  </div>
                  <button
                    className="btn-card-action"
                    disabled={maxed || !canAfford}
                    onClick={() => buyUpgrade(up.key)}
                  >
                    {maxed ? 'MAXED OUT' : `UPGRADE (${cost} COINS)`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {screen === 'ACHIEVEMENTS' && (
          <div className="ach-container">
            <h3>DAILY MISSIONS ({saveData.dailyMissionDate})</h3>
            <div className="cards-grid">
              {DAILY_MISSIONS.map((m) => {
                const prog = saveData.dailyMissionsProgress[m.id] || 0;
                const claimed = saveData.dailyMissionsClaimed.includes(m.id);
                const pct = Math.min(100, Math.round((prog / m.target) * 100));
                return (
                  <div key={m.id} className={`item-card ${claimed ? 'selected' : ''}`}>
                    <h3>{m.title}</h3>
                    <div className="xp-mini-wrap">
                      <div className="xp-mini-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="stat-row">
                      <span>{Math.min(prog, m.target)} / {m.target}</span>
                      <span>+{m.rewardCoins}c • +{m.rewardXp} XP</span>
                    </div>
                    <div className="tag-pill">{claimed ? 'COMPLETED & CLAIMED' : 'IN PROGRESS'}</div>
                  </div>
                );
              })}
            </div>

            <h3 style={{ marginTop: 22 }}>LIFETIME ACHIEVEMENTS</h3>
            <div className="cards-grid">
              {ACHIEVEMENTS.map((a) => {
                const prog = saveData.achievementProgress[a.id] || 0;
                const done = saveData.achievementsUnlocked.includes(a.id);
                return (
                  <div key={a.id} className={`item-card ${done ? 'selected' : ''}`}>
                    <h3>{a.title}</h3>
                    <p>{a.description}</p>
                    <div className="stat-row">
                      <span>{Math.min(prog, a.target)} / {a.target}</span>
                      <span>+{a.rewardCoins}c</span>
                    </div>
                    <div className="tag-pill">{done ? 'UNLOCKED' : 'LOCKED'}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {screen === 'POWERUP_INVENTORY' && (
          <div className="cards-grid">
            {POWERUP_LIST.map((pu) => {
              const rarity = powerUpRarity(pu.weight);
              return (
                <div key={pu.id} className="item-card">
                  <div className="item-head">
                    <span
                      className="powerup-codex-orb"
                      style={{
                        color: pu.color,
                        borderColor: pu.color,
                        boxShadow: `0 0 16px ${pu.color}55`,
                      }}
                    >
                      {POWERUP_ICONS[pu.id]}
                    </span>
                    <div>
                      <h3>{pu.name}</h3>
                      <span className="tag-pill" style={{ color: rarity.color }}>
                        {rarity.label}
                      </span>
                    </div>
                  </div>
                  <p>
                    Deploy from the HUD power-up rail to unleash this effect mid-run.
                  </p>
                  <div className="stat-row">
                    <span>
                      {pu.duration > 0 ? (
                        <>
                          <Timer size={12} /> {pu.duration}s ACTIVE
                        </>
                      ) : (
                        'INSTANT EFFECT'
                      )}
                    </span>
                    <span>DEPLOY: {pu.shortLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {screen === 'LEADERBOARD' && (
          <div className="leaderboard-wrap">
            <div className="stats-summary-grid">
              <div className="stat-box">
                <small>TOTAL BRICKS</small>
                <strong>{saveData.stats.totalBricksDestroyed.toLocaleString()}</strong>
              </div>
              <div className="stat-box">
                <small>BOSSES DEFEATED</small>
                <strong>{saveData.stats.totalBossesDefeated}</strong>
              </div>
              <div className="stat-box">
                <small>HIGHEST COMBO</small>
                <strong>{saveData.stats.highestCombo}x</strong>
              </div>
              <div className="stat-box">
                <small>BEST SCORE</small>
                <strong>{saveData.stats.highestScore.toLocaleString()}</strong>
              </div>
            </div>

            {saveData.leaderboard.length === 0 ? (
              <div className="empty-state">
                <Trophy size={32} />
                <p>No runs recorded yet. Launch a game to claim the top rank!</p>
              </div>
            ) : (
              <div className="lb-table">
                {saveData.leaderboard.map((entry, idx) => (
                  <div key={entry.id} className="lb-row">
                    <span className="lb-rank">#{idx + 1}</span>
                    <span className="lb-mode">{entry.mode.replace('_', ' ').toUpperCase()}</span>
                    <span className="lb-lvl">Sector {entry.level}</span>
                    <span className="lb-date">{entry.date}</span>
                    <span className="lb-score">{entry.score.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
