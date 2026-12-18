import { BOSS_DEFINITIONS } from '../game/bosses/BossManager';
import { BrickTypeId, GameModeId, LevelDefinition } from '../game/types';
import { BRICK_CONFIGS } from './bricks';

export interface LevelThreat {
  id: BrickTypeId;
  name: string;
  color: string;
}

export interface LevelGuide {
  /** The single clear goal the player must complete. */
  objective: string;
  /** One helpful sentence describing what to expect. */
  tip: string;
  /** Notable special bricks / hazards present in the level. */
  threats: LevelThreat[];
  hasBoss: boolean;
  bossName?: string;
}

/** Priority-ordered hints — the first matching content wins. */
const TIP_RULES: Array<{ type: BrickTypeId | 'boss' | 'obstacle'; tip: string }> = [
  { type: 'boss', tip: 'Boss alert! Dodge its attacks and strike the glowing weak point.' },
  { type: 'black_hole', tip: 'Black Hole bricks spawn a vortex — keep the ball away from its center.' },
  { type: 'explosive', tip: 'Explosive bricks chain-detonate — clear them away from your ball path.' },
  { type: 'regeneration', tip: 'Regeneration bricks heal over time — finish them quickly.' },
  { type: 'shield', tip: 'Shield bricks have a barrier — hit them repeatedly to break through.' },
  { type: 'invisible', tip: 'Invisible bricks fade in and out — watch for their shimmer.' },
  { type: 'mirror', tip: 'Mirror bricks reflect lasers — avoid firing straight into them.' },
  { type: 'ice', tip: 'Ice bricks freeze neighbours until brittle — shatter frozen bricks fast.' },
  { type: 'poison', tip: 'Poison bricks leave a toxic zone behind — stay clear of it.' },
  { type: 'split', tip: 'Split bricks break into mini-bricks — be ready for extra targets.' },
  { type: 'teleport', tip: 'Teleport bricks warp your ball across the field — hold your position.' },
  { type: 'gravity', tip: 'Gravity bricks bend the ball path — expect curved bounces.' },
  { type: 'magnetic', tip: 'Magnetic bricks pull and push the ball — aim for open lanes.' },
  { type: 'chaos', tip: 'Chaos bricks trigger random reality shifts — adapt quickly.' },
  { type: 'quantum', tip: 'Quantum bricks cycle between forms — strike them when unstable.' },
  { type: 'time', tip: 'Time bricks briefly slow the arena — use the breathing room.' },
  { type: 'jackpot', tip: 'Jackpot bricks drop coins and power-ups — grab the loot!' },
  { type: 'crystal', tip: 'Crystal bricks grant bonus energy — smash them to charge your ultimate.' },
  { type: 'electric', tip: 'Electric bricks chain lightning into neighbours — line up big combos.' },
  { type: 'armored', tip: 'Armored bricks take 3 hits — keep the ball bouncing on them.' },
  { type: 'obstacle', tip: 'Arena obstacles block your ball — destroy them for bonus points.' },
];

export function getLevelGuide(
  level: LevelDefinition,
  mode: GameModeId = 'story'
): LevelGuide {
  const bossName = level.bossId ? BOSS_DEFINITIONS[level.bossId].name : undefined;

  let objective: string;
  if (mode === 'endless') {
    objective = 'Clear each wave of bricks to advance. How far can you go?';
  } else if (mode === 'time_attack') {
    objective = 'Shatter bricks fast to score before the timer runs out.';
  } else if (level.bossId) {
    objective = `Defeat ${bossName} and clear the sector.`;
  } else {
    objective = 'Shatter every brick to clear the sector.';
  }

  // Collect unique special (non-normal) brick types present.
  const present = new Set<BrickTypeId>();
  for (const b of level.bricks) {
    if (b.type !== 'normal') present.add(b.type);
  }

  const threats: LevelThreat[] = Array.from(present)
    .slice(0, 6)
    .map((id) => ({ id, name: BRICK_CONFIGS[id].name.replace(' Brick', ''), color: BRICK_CONFIGS[id].color }));

  const hasObstacles = Boolean((level.pillars && level.pillars.length) || (level.rocks && level.rocks.length));

  let tip = 'Tip: angle your paddle — the edges send the ball sharply sideways.';
  for (const rule of TIP_RULES) {
    if (rule.type === 'boss' && level.bossId) {
      tip = rule.tip;
      break;
    }
    if (rule.type === 'obstacle' && hasObstacles) {
      tip = rule.tip;
      break;
    }
    if (rule.type !== 'boss' && rule.type !== 'obstacle' && present.has(rule.type)) {
      tip = rule.tip;
      break;
    }
  }

  return {
    objective,
    tip,
    threats,
    hasBoss: Boolean(level.bossId),
    bossName,
  };
}
