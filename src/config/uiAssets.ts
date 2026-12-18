import { GameModeId } from '../game/types';

export const UI_ASSETS = {
  backdrops: {
    heroCosmic: '/assets/ui/backdrops/hero-cosmic.jpg',
    worldMapNebula: '/assets/ui/backdrops/world-map-nebula.jpg',
    shopHangar: '/assets/ui/backdrops/shop-hangar.jpg',
    victoryAurora: '/assets/ui/backdrops/victory-aurora.jpg',
  },
  materials: {
    panelGlass: '/assets/ui/materials/panel-glass.jpg',
    carbonHexPlate: '/assets/ui/materials/carbon-hex-plate.jpg',
    hologramNoise: '/assets/ui/materials/hologram-noise.jpg',
  },
  overlays: {
    circuitTraces: '/assets/ui/overlays/circuit-traces.jpg',
    hexMesh: '/assets/ui/overlays/hex-mesh.jpg',
    holoGrid: '/assets/ui/overlays/holo-grid.jpg',
    scanlines: '/assets/ui/overlays/scanlines.jpg',
    vignette: '/assets/ui/overlays/vignette.jpg',
  },
  chrome: {
    cornerBracketCyan: '/assets/ui/chrome/corner-bracket-cyan.jpg',
    cornerBracketGold: '/assets/ui/chrome/corner-bracket-gold.jpg',
    dividerOrnament: '/assets/ui/chrome/divider-ornament.jpg',
    ctaButtonCyan: '/assets/ui/chrome/cta-button-cyan.jpg',
    ctaButtonMagenta: '/assets/ui/chrome/cta-button-magenta.jpg',
    hudTopFrame: '/assets/ui/chrome/hud-top-frame.jpg',
    bossBarFrame: '/assets/ui/chrome/boss-bar-frame.jpg',
    progressBarEnergy: '/assets/ui/chrome/progress-bar-energy.jpg',
  },
  badges: {
    bossSkull: '/assets/ui/badges/badge-boss-skull.svg',
    victoryCrest: '/assets/ui/badges/badge-victory-crest.svg',
    defeatCore: '/assets/ui/badges/badge-defeat-core.svg',
  },
  credits: {
    developerAvatar: '/assets/ui/credits/dev-shubham-verma.png',
  },
} as const;

export const REGION_EMBLEMS: string[] = [
  '/assets/ui/emblems/region-01-neon-reach.svg',
  '/assets/ui/emblems/region-02-orbital-belt.svg',
  '/assets/ui/emblems/region-03-magma-veins.svg',
  '/assets/ui/emblems/region-04-cryo-expanse.svg',
  '/assets/ui/emblems/region-05-quanta-field.svg',
  '/assets/ui/emblems/region-06-xeno-bloom.svg',
  '/assets/ui/emblems/region-07-null-void.svg',
  '/assets/ui/emblems/region-08-starlight-rim.svg',
  '/assets/ui/emblems/region-09-singularity-deep.svg',
  '/assets/ui/emblems/region-10-omega-horizon.svg',
];

export const MODE_BADGES: Partial<Record<GameModeId, string>> = {
  story: '/assets/ui/badges/badge-mode-story.svg',
  endless: '/assets/ui/badges/badge-mode-endless.svg',
  time_attack: '/assets/ui/badges/badge-mode-timeattack.svg',
};
