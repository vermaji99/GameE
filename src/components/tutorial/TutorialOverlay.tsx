import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crosshair,
  Gauge,
  Goal,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { ReactNode, useState } from 'react';
import { UI_ASSETS } from '../../config/uiAssets';
import { useGameStore } from '../../store/useGameStore';

interface TutorialStep {
  icon: ReactNode;
  title: string;
  body: string;
  points: string[];
}

const STEPS: TutorialStep[] = [
  {
    icon: <Goal size={30} />,
    title: 'Welcome to Neon Breach',
    body: 'You pilot a paddle and a plasma ball to clear glowing brick fields across the cosmos.',
    points: [
      'Your goal is simple: shatter every brick in the sector.',
      'Clear a sector to unlock the next one and earn coins & XP.',
      'Boss sectors end when you defeat the giant boss.',
    ],
  },
  {
    icon: <Crosshair size={30} />,
    title: 'Controls',
    body: 'Everything works with mouse, touch, or keyboard — pick whatever feels natural.',
    points: [
      'Move the paddle by dragging or moving the mouse left / right.',
      'Keyboard: use the Left / Right arrows or the A / D keys.',
      'Launch the ball with a tap, a click, or the Space bar.',
      'Press Esc (or the pause button) anytime to pause.',
    ],
  },
  {
    icon: <Sparkles size={30} />,
    title: 'Power-Ups',
    body: 'Destroyed bricks sometimes drop glowing power-ups — catch them with your paddle.',
    points: [
      'Caught power-ups are stored in the left panel.',
      'Tap a stored charge to deploy it when you need it.',
      'Effects include Multi-Ball, Laser, Shield, Magnet and more.',
    ],
  },
  {
    icon: <Gauge size={30} />,
    title: 'Energy & Abilities',
    body: 'Breaking bricks charges your Core Energy — spend it on powerful abilities.',
    points: [
      'Use the bottom ability buttons, or press 1 / 2 / 3 / 4 (Q / E / R / F).',
      'NOVA clears many bricks at once when the meter is full.',
      'ECHO and AEGIS spend energy for a second ball and a shield.',
    ],
  },
  {
    icon: <Target size={30} />,
    title: 'Difficulty & Progress',
    body: 'Choose your challenge and grow stronger over time.',
    points: [
      'Pick Easy, Normal, or Hard before you play — shown on the menu.',
      'Easy gives an extra life; Hard pays 30% more coins & XP.',
      'Spend coins in the shop to unlock new balls and paddles.',
    ],
  },
];

export function TutorialOverlay() {
  const { setTutorialOpen, updateSettings } = useGameStore();
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const close = () => {
    updateSettings({ tutorialSeen: true });
    setTutorialOpen(false);
  };

  const next = () => {
    if (isLast) close();
    else setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const prev = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div className="ui-overlay modal-backdrop tutorial-overlay">
      <div className="tutorial-card">
        <button className="btn-icon tutorial-skip" onClick={close} title="Skip tutorial">
          <X size={16} /> Skip
        </button>

        <div className="tutorial-icon">{current.icon}</div>
        <h2>{current.title}</h2>
        <img src={UI_ASSETS.chrome.dividerOrnament} alt="" className="chrome-divider" aria-hidden />
        <p className="tutorial-body">{current.body}</p>

        <ul className="tutorial-points">
          {current.points.map((p) => (
            <li key={p}>
              <Check size={15} /> {p}
            </li>
          ))}
        </ul>

        <div className="tutorial-dots">
          {STEPS.map((_, i) => (
            <button
              key={i}
              className={`tutorial-dot ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`}
              onClick={() => setStep(i)}
              aria-label={`Go to step ${i + 1}`}
            />
          ))}
        </div>

        <div className="tutorial-actions">
          <button className="btn-secondary" onClick={prev} disabled={step === 0}>
            <ArrowLeft size={16} /> Back
          </button>
          <button className="btn-primary-neon" onClick={next}>
            {isLast ? (
              <>
                <Check size={18} /> Start Playing
              </>
            ) : (
              <>
                Next <ArrowRight size={18} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
