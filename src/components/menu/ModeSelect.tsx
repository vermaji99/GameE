import { ArrowLeft, Play } from 'lucide-react';
import { GAME_MODES } from '../../config/modes';
import { MODE_BADGES } from '../../config/uiAssets';
import { GameModeId } from '../../game/types';
import { useGameStore } from '../../store/useGameStore';

// Only the three core, easy-to-understand modes are surfaced.
const CORE_MODE_IDS: GameModeId[] = ['story', 'endless', 'time_attack'];
const CORE_MODES = GAME_MODES.filter((m) => CORE_MODE_IDS.includes(m.id));

export function ModeSelect() {
  const { saveData, setScreen, startRun } = useGameStore();

  return (
    <div className="ui-overlay panel-backdrop">
      <div className="panel-shell">
        <div className="panel-header">
          <button className="btn-icon" onClick={() => setScreen('MAIN_MENU')}>
            <ArrowLeft size={18} /> Back
          </button>
          <h2>GAME MODES</h2>
          <div className="coins-chip">3 CORE MODES</div>
        </div>

        <p className="panel-intro">
          Pick how you want to play. <strong>Story</strong> is the main campaign,{' '}
          <strong>Endless</strong> never stops, and <strong>Time Attack</strong> is a race against
          the clock.
        </p>

        <div className="modes-grid">
          {CORE_MODES.map((m) => {
            const best = saveData.highScores[m.id] || 0;
            return (
              <div
                key={m.id}
                className="mode-card"
                style={{ borderTopColor: m.accent }}
              >
                <div className="mode-head">
                  <h3 style={{ color: m.accent }}>{m.name}</h3>
                  {MODE_BADGES[m.id] && (
                    <img src={MODE_BADGES[m.id]} alt="" className="mode-badge-emblem" aria-hidden />
                  )}
                </div>
                <div className="mode-tagline">{m.tagline}</div>
                <p className="mode-desc">{m.description}</p>
                <div className="mode-footer">
                  <span className="best-score">BEST: {best.toLocaleString()}</span>
                  <button
                    className="btn-card-action"
                    onClick={() =>
                      void startRun(m.id, m.id === 'story' ? saveData.unlockedLevels : 1)
                    }
                    data-tip={`Start ${m.name}`}
                  >
                    <Play size={15} /> PLAY
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
