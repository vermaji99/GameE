import { ArrowLeft, Check, Coins, Gem, Sparkles, Star, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ACHIEVEMENTS } from '../../config/progression';
import { saveManager } from '../../game/systems/SaveManager';
import { useGameStore } from '../../store/useGameStore';

const AVATARS: Array<{ id: string; label: string; color: string }> = [
  { id: 'nova', label: 'Nova', color: '#00e5ff' },
  { id: 'void', label: 'Void', color: '#9d4edd' },
  { id: 'solar', label: 'Solar', color: '#ff9e00' },
  { id: 'aurora', label: 'Aurora', color: '#00f5d4' },
  { id: 'magenta', label: 'Magenta', color: '#ff2a6d' },
  { id: 'gold', label: 'Gold', color: '#ffd700' },
];

export function PlayerProfile() {
  const { saveData, setScreen, setPlayerProfile } = useGameStore();
  const shellRef = useRef<HTMLDivElement>(null);
  const [draftName, setDraftName] = useState(saveData.playerName);
  const [draftAvatar, setDraftAvatar] = useState(saveData.avatarId);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    if (shellRef.current) {
      gsap.fromTo(
        shellRef.current,
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.4, ease: 'power2.out' }
      );
    }
  }, []);

  const nextXp = saveManager.xpForNextLevel(saveData.level);
  const xpPct = Math.min(100, Math.round((saveData.xp / nextXp) * 100));
  const totalStars = Object.values(saveData.levelStars).reduce((a, b) => a + b, 0);
  const achievementsDone = saveData.achievementsUnlocked.length;

  const commit = () => {
    setPlayerProfile(draftName, draftAvatar);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1400);
  };

  const statBlocks = [
    { label: 'HIGHEST SCORE', value: saveData.stats.highestScore.toLocaleString(), icon: <Trophy size={16} /> },
    { label: 'BRICKS DESTROYED', value: saveData.stats.totalBricksDestroyed.toLocaleString(), icon: <Sparkles size={16} /> },
    { label: 'HIGHEST COMBO', value: `${saveData.stats.highestCombo}x`, icon: <Sparkles size={16} /> },
    { label: 'BOSSES DEFEATED', value: saveData.stats.totalBossesDefeated.toLocaleString(), icon: <Star size={16} /> },
    { label: 'RUNS PLAYED', value: saveData.stats.totalGamesPlayed.toLocaleString(), icon: <Star size={16} /> },
    { label: 'ACHIEVEMENTS', value: `${achievementsDone}/${ACHIEVEMENTS.length}`, icon: <Trophy size={16} /> },
  ];

  return (
    <div className="ui-overlay panel-backdrop">
      <div ref={shellRef} className="panel-shell profile-shell">
        <div className="panel-header">
          <button className="btn-icon" onClick={() => setScreen('MAIN_MENU')}>
            <ArrowLeft size={16} /> Back
          </button>
          <h2>PILOT PROFILE</h2>
          <div className="header-spacer" />
        </div>

        <div className="profile-grid">
          <section className="glass-panel profile-card">
            <div className="profile-avatar-wrap">
              <div className="avatar-orb large" data-avatar={draftAvatar}>
                {draftName.charAt(0).toUpperCase()}
              </div>
              <div className="profile-level-block">
                <small>PILOT LEVEL</small>
                <strong>{saveData.level}</strong>
                <div className="xp-line">
                  <div className="xp-mini-wrap wide">
                    <div className="xp-mini-fill" style={{ width: `${xpPct}%` }} />
                  </div>
                  <span>
                    {saveData.xp}/{nextXp} XP
                  </span>
                </div>
              </div>
            </div>

            <label className="profile-field">
              <span>PILOT NAME</span>
              <input
                type="text"
                maxLength={14}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="PILOT-01"
              />
            </label>

            <div className="profile-field">
              <span>AVATAR</span>
              <div className="avatar-picker">
                {AVATARS.map((a) => (
                  <button
                    key={a.id}
                    className={`avatar-swatch ${draftAvatar === a.id ? 'active' : ''}`}
                    style={{ background: `radial-gradient(circle at 35% 30%, #ffffff55, ${a.color})` }}
                    onClick={() => setDraftAvatar(a.id)}
                    title={a.label}
                    aria-label={a.label}
                  >
                    {draftAvatar === a.id && <Check size={14} />}
                  </button>
                ))}
              </div>
            </div>

            <button className="btn-primary-neon profile-save" onClick={commit}>
              {savedFlash ? <Check size={18} /> : <Sparkles size={18} />}
              <span>{savedFlash ? 'SAVED' : 'SAVE PROFILE'}</span>
            </button>
          </section>

          <section className="glass-panel profile-card">
            <div className="profile-wallet">
              <div className="wallet-chip">
                <Coins size={16} />
                <div>
                  <small>COINS</small>
                  <strong>{saveData.coins.toLocaleString()}</strong>
                </div>
              </div>
              <div className="wallet-chip gem">
                <Gem size={16} />
                <div>
                  <small>GEMS</small>
                  <strong>{saveData.gems.toLocaleString()}</strong>
                </div>
              </div>
              <div className="wallet-chip star">
                <Star size={16} />
                <div>
                  <small>TOTAL STARS</small>
                  <strong>{totalStars}</strong>
                </div>
              </div>
            </div>

            <div className="profile-stats-grid">
              {statBlocks.map((s) => (
                <div className="stat-box" key={s.label}>
                  <small>
                    {s.icon} {s.label}
                  </small>
                  <strong>{s.value}</strong>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
