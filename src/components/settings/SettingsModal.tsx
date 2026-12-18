import { ArrowLeft, Trash2, Volume2, VolumeX } from 'lucide-react';
import { QualityPreset } from '../../game/types';
import { useGameStore } from '../../store/useGameStore';

const QUALITIES: QualityPreset[] = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'];

export function SettingsModal() {
  const { saveData, screen, setScreen, updateSettings, resetSave, hud } = useGameStore();
  const s = saveData.settings;
  const fromPause = hud !== null && screen === 'SETTINGS';

  return (
    <div className="ui-overlay panel-backdrop">
      <div className="panel-shell settings-shell">
        <div className="panel-header">
          <button
            className="btn-icon"
            onClick={() => setScreen(fromPause ? 'PAUSED' : 'MAIN_MENU')}
          >
            <ArrowLeft size={18} /> Back
          </button>
          <h2>SYSTEM & AUDIO SETTINGS</h2>
          <div className="coins-chip">{s.quality} QUALITY</div>
        </div>

        <div className="settings-list">
          <div className="setting-row">
            <div>
              <strong>Graphics Quality Preset</strong>
              <small>Controls DPR, shadows, bloom, and particle density.</small>
            </div>
            <div className="segmented">
              {QUALITIES.map((q) => (
                <button
                  key={q}
                  className={s.quality === q ? 'active' : ''}
                  onClick={() => updateSettings({ quality: q })}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <div>
              <strong>Sound Effects Volume ({Math.round(s.soundVolume * 100)}%)</strong>
              <small>Impacts, explosions, lasers, and boss audio.</small>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.soundVolume}
              onChange={(e) => updateSettings({ soundVolume: Number(e.target.value) })}
            />
          </div>

          <div className="setting-row">
            <div>
              <strong>Music Volume ({Math.round(s.musicVolume * 100)}%)</strong>
              <small>Synthesized ambient arcade soundtrack.</small>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.musicVolume}
              onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
            />
          </div>

          <div className="setting-row">
            <div>
              <strong>Master Audio Mute</strong>
              <small>Silence all game audio immediately.</small>
            </div>
            <button
              className="btn-toggle"
              onClick={() => updateSettings({ muted: !s.muted })}
            >
              {s.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              {s.muted ? 'MUTED' : 'ACTIVE'}
            </button>
          </div>

          <div className="setting-row">
            <div>
              <strong>Experimental Mechanics</strong>
              <small>Living Bricks, Reality Shift, Destruction Memory, Final Chaos.</small>
            </div>
            <button
              className={`btn-toggle ${s.experimentalMechanics ? 'on' : ''}`}
              onClick={() =>
                updateSettings({ experimentalMechanics: !s.experimentalMechanics })
              }
            >
              {s.experimentalMechanics ? 'ENABLED' : 'CLASSIC'}
            </button>
          </div>

          <div className="setting-row">
            <div>
              <strong>Screen Shake & Camera Kick</strong>
              <small>Dynamic impact camera feedback.</small>
            </div>
            <button
              className={`btn-toggle ${s.screenShake ? 'on' : ''}`}
              onClick={() => updateSettings({ screenShake: !s.screenShake })}
            >
              {s.screenShake ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="setting-row">
            <div>
              <strong>Mobile Virtual Arrow Buttons</strong>
              <small>Show large left/right touch pads alongside drag-to-steer.</small>
            </div>
            <button
              className={`btn-toggle ${s.virtualButtons ? 'on' : ''}`}
              onClick={() => updateSettings({ virtualButtons: !s.virtualButtons })}
            >
              {s.virtualButtons ? 'SHOWN' : 'HIDDEN'}
            </button>
          </div>

          <div className="setting-row">
            <div>
              <strong>Control Sensitivity ({s.controlSensitivity.toFixed(1)}x)</strong>
              <small>Paddle responsiveness for mouse and touch.</small>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.6}
              step={0.1}
              value={s.controlSensitivity}
              onChange={(e) => updateSettings({ controlSensitivity: Number(e.target.value) })}
            />
          </div>

          <div className="setting-row">
            <div>
              <strong>Preferred Layout</strong>
              <small>Optimize HUD density for portrait or landscape screens.</small>
            </div>
            <div className="segmented">
              {(['auto', 'portrait', 'landscape'] as const).map((o) => (
                <button
                  key={o}
                  className={s.preferredOrientation === o ? 'active' : ''}
                  onClick={() => updateSettings({ preferredOrientation: o })}
                >
                  {o.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row danger-row">
            <div>
              <strong>Reset All Save Data</strong>
              <small>Clears coins, unlocks, stars, and high scores.</small>
            </div>
            <button className="btn-danger" onClick={resetSave}>
              <Trash2 size={15} /> RESET SAVE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
