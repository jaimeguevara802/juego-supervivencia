export class Cooldown {
  private lastTime: number = 0;
  private duration: number;

  constructor(durationMs: number) {
    this.duration = durationMs;
  }

  isReady(currentTime: number): boolean {
    return currentTime - this.lastTime >= this.duration;
  }

  trigger(currentTime: number): void {
    this.lastTime = currentTime;
  }

  getRemaining(currentTime: number): number {
    return Math.max(0, this.duration - (currentTime - this.lastTime));
  }

  getRatio(currentTime: number): number {
    if (this.duration === 0) return 0;
    return this.getRemaining(currentTime) / this.duration;
  }

  setDuration(durationMs: number): void {
    this.duration = durationMs;
  }
}
