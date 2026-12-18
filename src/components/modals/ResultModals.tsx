import gsap from 'gsap';
import { Home, Map, Play, RotateCcw, Settings, Star } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { TOTAL_STORY_SECTORS } from '../../config/constants';
import { UI_ASSETS } from '../../config/uiAssets';
import { useGameStore } from '../../store/useGameStore';

export function PauseModal() {
  const { resumeGame, restartGame, setScreen, exitToMenu } = useGameStore();

  return (
    <div className="ui-overlay modal-backdrop">
      <div className="modal-card">
        <h2>SYSTEM PAUSED</h2>
        <div className="modal-actions">
          <button className="btn-primary-neon" onClick={resumeGame}>
            <Play size={18} /> RESUME
          </button>
          <button className="btn-secondary" onClick={() => void restartGame()}>
            <RotateCcw size={18} /> RESTART SECTOR
          </button>
          <button className="btn-secondary" onClick={() => setScreen('SETTINGS')}>
            <Settings size={18} /> SETTINGS
          </button>
          <button className="btn-secondary" onClick={exitToMenu}>
            <Home size={18} /> MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}

export function ResultModal({ isVictory }: { isVictory: boolean }) {
  const { lastSummary, startRun, restartGame, exitToMenu, setScreen } = useGameStore();
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cardRef.current) {
      gsap.fromTo(
        cardRef.current,
        { scale: 0.88, opacity: 0, y: 20 },
        { scale: 1, opacity: 1, y: 0, duration: 0.45, ease: 'back.out(1.4)' }
      );
    }
  }, [isVictory]);

  if (!lastSummary) return null;

  const isStory = lastSummary.mode === 'story';
  const canAdvanceStory = isVictory && isStory && lastSummary.levelId < TOTAL_STORY_SECTORS;

  return (
    <div className="ui-overlay modal-backdrop">
      <div ref={cardRef} className={`modal-card result-card ${isVictory ? 'victory' : 'defeat'}`}>
        <div className="result-badge">
          <img
            src={isVictory ? UI_ASSETS.badges.victoryCrest : UI_ASSETS.badges.defeatCore}
            alt=""
            className="result-crest-img"
            aria-hidden
          />
          <h2>{isVictory ? 'SECTOR SHATTERED!' : 'CORE OVERLOAD — GAME OVER'}</h2>
        </div>
        <img src={UI_ASSETS.chrome.dividerOrnament} alt="" className="chrome-divider" aria-hidden />

        {isVictory && (
          <div className="result-stars">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                size={32}
                fill={s <= lastSummary.stars ? '#ffd700' : 'none'}
                color={s <= lastSummary.stars ? '#ffd700' : '#4a5568'}
              />
            ))}
          </div>
        )}

        <div className="result-stats-grid">
          <div>
            <small>FINAL SCORE</small>
            <strong>{lastSummary.score.toLocaleString()}</strong>
          </div>
          <div>
            <small>BEST SCORE</small>
            <strong>{lastSummary.bestScore.toLocaleString()}</strong>
          </div>
          <div>
            <small>BRICKS SHATTERED</small>
            <strong>{lastSummary.bricksDestroyed}</strong>
          </div>
          <div>
            <small>MAX COMBO</small>
            <strong>{lastSummary.maxCombo}x</strong>
          </div>
          <div>
            <small>COINS EARNED</small>
            <strong className="gold-text">+{lastSummary.coinsEarned}</strong>
          </div>
          <div>
            <small>XP EARNED</small>
            <strong className="cyan-text">+{lastSummary.xpEarned}</strong>
          </div>
        </div>

        {lastSummary.newAchievements.length > 0 && (
          <div className="unlocked-ach-banner">
            ACHIEVEMENT UNLOCKED: {lastSummary.newAchievements.join(', ')}
          </div>
        )}

        <div className="modal-actions">
          {canAdvanceStory && (
            <button
              className="btn-primary-neon"
              onClick={() => void startRun('story', lastSummary.levelId + 1)}
            >
              <Play size={18} /> NEXT SECTOR ({lastSummary.levelId + 1})
            </button>
          )}
          <button className="btn-accent-neon" onClick={() => void restartGame()}>
            <RotateCcw size={18} /> {isVictory ? 'REPLAY' : 'RETRY'}
          </button>
          {isStory && (
            <button
              className="btn-secondary"
              onClick={() => setScreen('LEVEL_SELECT')}
              data-tip="Pick any unlocked sector from the campaign map"
            >
              <Map size={18} /> LEVEL SELECT
            </button>
          )}
          <button className="btn-secondary" onClick={exitToMenu}>
            <Home size={18} /> MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}
