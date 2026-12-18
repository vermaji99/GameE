import { QualityPreset } from '../types';

export class PerformanceManager {
  fps = 60;
  private frames = 0;
  private elapsed = 0;
  private lowFpsStreak = 0;

  detectRecommendedQuality(): QualityPreset {
    if (typeof navigator === 'undefined') return 'HIGH';
    const ua = navigator.userAgent || '';
    const isMobile = /Android|iPhone|iPad|Mobile/i.test(ua);
    const cores = navigator.hardwareConcurrency || 4;
    if (isMobile) {
      return cores >= 8 ? 'MEDIUM' : 'LOW';
    }
    return cores >= 8 ? 'HIGH' : 'MEDIUM';
  }

  sample(dt: number, currentQuality: QualityPreset): QualityPreset | null {
    this.frames += 1;
    this.elapsed += dt;
    if (this.elapsed >= 1.0) {
      this.fps = Math.round(this.frames / this.elapsed);
      this.frames = 0;
      this.elapsed = 0;

      if (this.fps < 26 && currentQuality !== 'LOW') {
        this.lowFpsStreak += 1;
        if (this.lowFpsStreak >= 3) {
          this.lowFpsStreak = 0;
          return currentQuality === 'ULTRA'
            ? 'HIGH'
            : currentQuality === 'HIGH'
              ? 'MEDIUM'
              : 'LOW';
        }
      } else {
        this.lowFpsStreak = 0;
      }
    }
    return null;
  }
}
