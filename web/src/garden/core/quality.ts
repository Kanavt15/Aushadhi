/** 0 is the lightest, 2 the best. */
export type Tier = 0 | 1 | 2

export const TIERS = [
  { pixelRatio: 0.8, grass: 0.4, mirror: 512 },
  { pixelRatio: 1, grass: 0.7, mirror: 768 },
  { pixelRatio: 1.5, grass: 1, mirror: 1024 },
] as const

/** Watches frame times and steps the quality down when they stay slow. */
export class QualityController {
  tier: Tier = 2
  /** Smoothed frame time in milliseconds. */
  frameMs = 16
  private auto = true
  private slow = 0
  private seconds = 0

  setMode(mode: 'auto' | 'high' | 'light') {
    this.auto = mode === 'auto'
    this.tier = mode === 'light' ? 0 : 2
    this.slow = 0
  }

  /** Call once a frame. Returns true when the tier changed. */
  frame(ms: number): boolean {
    this.seconds += Math.min(ms / 1000, 0.05)
    if (ms < 3000) this.frameMs += (Math.min(ms, 1000) - this.frameMs) * (ms > 100 ? 0.25 : 0.05)
    if (!this.auto || this.seconds <= 2.5) return false
    const verySlow = this.frameMs > 100
    this.slow = this.frameMs > 25 ? this.slow + 1 : 0
    if (this.slow <= (verySlow ? 8 : 70) || this.tier === 0) return false
    this.tier = (this.tier - 1) as Tier
    this.slow = verySlow ? 0 : -60
    return true
  }
}
