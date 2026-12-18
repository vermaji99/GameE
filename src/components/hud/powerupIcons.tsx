import {
  Award,
  Clock,
  Crosshair,
  Flame,
  Ghost,
  Heart,
  Magnet,
  Maximize2,
  RotateCcw,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { PowerUpTypeId } from '../../game/types';

/** Shared power-up glyph map so the HUD and the inventory catalog stay in sync. */
export const POWERUP_ICONS: Record<PowerUpTypeId, React.ReactNode> = {
  multi_ball: <Sparkles size={16} />,
  extra_life: <Heart size={16} />,
  paddle_expand: <Maximize2 size={16} />,
  speed_boost: <Zap size={16} />,
  slow_motion: <Clock size={16} />,
  laser_attack: <Crosshair size={16} />,
  energy_shield: <Shield size={16} />,
  magnet_mode: <Magnet size={16} />,
  explosive_ball: <Flame size={16} />,
  score_multiplier: <Star size={16} />,
  time_rewind: <RotateCcw size={16} />,
  gravity_control: <Rocket size={16} />,
  ghost_ball: <Ghost size={16} />,
  invincibility: <Award size={16} />,
};

/** Derives a rarity tier from the drop weight so the catalog reads at a glance. */
export function powerUpRarity(weight: number): { label: string; color: string } {
  if (weight >= 12) return { label: 'COMMON', color: '#7bffb0' };
  if (weight >= 9) return { label: 'UNCOMMON', color: '#00e5ff' };
  if (weight >= 7) return { label: 'RARE', color: '#c77dff' };
  return { label: 'EPIC', color: '#ffd700' };
}
