export class ScoreManager {
  score = 0;
  combo = 0;
  maxCombo = 0;
  comboTimer = 0;
  multiplier = 1;
  bricksDestroyed = 0;
  powerUpsCollected = 0;
  bossesDefeated = 0;
  comboDominationTriggeredAt = 0;

  reset(): void {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.bricksDestroyed = 0;
    this.powerUpsCollected = 0;
    this.bossesDefeated = 0;
    this.comboDominationTriggeredAt = 0;
  }

  registerBrickHit(basePoints: number, bonusMult = 1, modeMult = 1): {
    awarded: number;
    triggeredComboDomination: boolean;
  } {
    this.combo += 1;
    if (this.combo > this.maxCombo) {
      this.maxCombo = this.combo;
    }
    this.comboTimer = 3.2;

    this.multiplier = Math.min(8, 1 + Math.floor(this.combo / 4) * 0.5);
    const totalMult = this.multiplier * bonusMult * modeMult;
    const awarded = Math.round(basePoints * totalMult);
    this.score += awarded;

    let triggeredComboDomination = false;
    if (this.combo >= 10 && this.combo % 10 === 0 && this.combo !== this.comboDominationTriggeredAt) {
      this.comboDominationTriggeredAt = this.combo;
      triggeredComboDomination = true;
    }

    return { awarded, triggeredComboDomination };
  }

  addFlatPoints(points: number): void {
    this.score += Math.round(points);
  }

  onPaddleBounce(): void {
    // Keep combo alive briefly on paddle return
    if (this.combo > 0) {
      this.comboTimer = Math.max(this.comboTimer, 2.5);
    }
  }

  resetCombo(): void {
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.comboDominationTriggeredAt = 0;
  }

  update(dt: number): void {
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.resetCombo();
      }
    }
  }

  computeStars(livesRemaining: number, maxLives: number): number {
    if (livesRemaining >= maxLives) return 3;
    if (livesRemaining >= 2) return 2;
    return 1;
  }
}
