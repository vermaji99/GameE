import { TimeEchoPoint } from '../types_internal';

export class AbilityManager {
  energy = 0;
  maxEnergy = 100;
  echoHistory: TimeEchoPoint[] = [];
  timeEchoTimer = 0;
  echoActive = false;
  echoReplayIndex = 0;
  private echoRecordAccum = 0;

  reset(startingBonusEnergy = 0): void {
    this.energy = Math.min(this.maxEnergy, startingBonusEnergy);
    this.echoHistory = [];
    this.timeEchoTimer = 0;
    this.echoActive = false;
    this.echoReplayIndex = 0;
    this.echoRecordAccum = 0;
  }

  addEnergy(amount: number, upgradeLevel: number, isQuantumPaddle: boolean): void {
    const mult = (1 + upgradeLevel * 0.15) * (isQuantumPaddle ? 1.2 : 1.0);
    this.energy = Math.min(this.maxEnergy, this.energy + amount * mult);
  }

  isUltimateReady(): boolean {
    return this.energy >= this.maxEnergy;
  }

  consumeUltimate(): boolean {
    if (this.energy < this.maxEnergy) return false;
    this.energy = 0;
    return true;
  }

  recordBallTrajectory(dt: number, x: number, z: number): void {
    this.echoRecordAccum += dt;
    if (this.echoRecordAccum < 0.04) return;
    this.echoRecordAccum = 0;
    this.echoHistory.push({ x, z });
    if (this.echoHistory.length > 140) {
      this.echoHistory.shift();
    }
  }

  triggerTimeEcho(): boolean {
    if (this.echoHistory.length < 10) return false;
    this.echoActive = true;
    this.echoReplayIndex = 0;
    this.timeEchoTimer = 4.5;
    return true;
  }

  stepTimeEcho(dt: number): TimeEchoPoint | null {
    if (!this.echoActive) return null;
    this.timeEchoTimer -= dt;
    if (this.timeEchoTimer <= 0 || this.echoReplayIndex >= this.echoHistory.length) {
      this.echoActive = false;
      return null;
    }
    const pt = this.echoHistory[this.echoReplayIndex];
    this.echoReplayIndex += 1;
    return pt;
  }
}
