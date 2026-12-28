import type { FrameRate, Quality } from '../types'

/** 0 is the lightest, 2 the best. */
export type Tier = 0 | 1 | 2

export const TIERS = [
  { pixelRatio: 0.8, grass: 0.4, mirror: 512 },
  { pixelRatio: 1, grass: 0.7, mirror: 768 },
  { pixelRatio: 1.5, grass: 1, mirror: 1024 },
] as const

const SIXTY = 1000 / 60
/** Frames this much longer than the goal count as slow. */
const TOLERANCE = 1.3
/** Seconds of slow frames before stepping down. */
const SLOW_SECONDS = 1.5
/** Seconds of steady frames before trying a step up, and the longest that wait can grow to. */
const PATIENCE = 10, MAX_PATIENCE = 160
/** A step up is on trial for this many seconds. */
const TRIAL_SECONDS = 5

/**
 * Decides which screen refreshes to draw on, and how much detail each frame gets.
 *
 * Browsers never run faster than the display, so a fast GPU and one that only just keeps up look the
 * same from here. The only way to find spare power is to try more detail. If that turns out slow, it
 * steps back and waits twice as long before the next try.
 *
 * It reads nothing but timestamps, so it can be tested without a GPU.
 */
export class QualityController {
  tier: Tier = 2
  /** Smoothed time between drawn frames, in milliseconds. */
  frameMs = SIXTY
  private quality: Quality = 'auto'
  private rate: FrameRate = 'auto'
  /** Auto aims for 60, then settles for 30 if the lightest tier still cannot hold it. */
  private aim: 30 | 60 = 60
  private refreshMs = SIXTY
  private intervals: number[] = []
  private lastCall: number | null = null
  private lastDrawn: number | null = null
  private settling = 2.5 // the first frames compile shaders and say nothing about speed
  private slowFor = 0
  private steadyFor = 0
  private trial = 0
  private patience = PATIENCE

  setQuality(quality: Quality) {
    this.quality = quality
    this.tier = quality === 'light' ? 0 : 2
    this.restart()
  }

  setFrameRate(rate: FrameRate) {
    this.rate = rate
    this.restart()
  }

  /** Milliseconds to aim for between drawn frames: a whole number of screen refreshes, so motion stays even. */
  get goalMs() {
    if (this.rate === 'max') return this.refreshMs
    const fps = this.rate === 'auto' ? this.aim : this.rate
    return Math.max(1, Math.floor(1000 / this.refreshMs / fps + 0.1)) * this.refreshMs
  }

  /** Call on every animation frame with its timestamp. */
  frame(now: number): { draw: boolean; tierChanged: boolean } {
    if (this.lastCall !== null) this.learnRefresh(now - this.lastCall)
    this.lastCall = now
    const since = this.lastDrawn === null ? null : now - this.lastDrawn
    if (since !== null && since < this.goalMs - this.refreshMs / 2) return { draw: false, tierChanged: false }
    this.lastDrawn = now
    return { draw: true, tierChanged: since !== null && this.judge(since) }
  }

  /** The shortest common gap between callbacks is one refresh of the display. */
  private learnRefresh(ms: number) {
    this.intervals.push(ms)
    if (this.intervals.length < 60) return
    const fast = this.intervals.sort((a, b) => a - b)[6]!
    this.intervals = []
    if (fast > 2) this.refreshMs = Math.min(this.refreshMs, fast)
  }

  private judge(ms: number): boolean {
    const goal = this.goalMs
    // One very long gap is usually a hidden tab. Capped, it is forgiven; several in a row are not.
    const seconds = Math.min(ms / 1000, 0.5)
    this.frameMs += (Math.min(ms, goal * 8) - this.frameMs) * (1 - Math.exp(-ms / 300))
    if (this.settling > 0) {
      this.settling -= seconds
      return false
    }
    if (this.quality !== 'auto') return false

    const slow = this.frameMs > goal * TOLERANCE
    this.slowFor = slow ? this.slowFor + seconds : 0
    this.steadyFor = slow ? 0 : this.steadyFor + seconds
    if (this.trial > 0) {
      this.trial -= seconds
      if (this.trial <= 0) this.patience = PATIENCE // the extra detail held up
    }

    if (this.slowFor > SLOW_SECONDS) {
      if (this.trial > 0) this.patience = Math.min(this.patience * 2, MAX_PATIENCE)
      this.trial = 0
      if (this.tier > 0) return this.step(-1)
      if (this.rate === 'auto') this.aim = 30
      this.settle()
      return false
    }
    if (this.tier < 2 && this.trial <= 0 && this.steadyFor > this.patience) {
      this.trial = TRIAL_SECONDS
      return this.step(1)
    }
    return false
  }

  private step(by: 1 | -1) {
    this.tier = (this.tier + by) as Tier
    this.settle()
    return true
  }

  /** Changing size causes one long frame of its own, so look away for a moment. */
  private settle() {
    this.settling = 0.5
    this.slowFor = this.steadyFor = 0
    this.frameMs = this.goalMs
  }

  private restart() {
    this.aim = 60
    this.trial = 0
    this.patience = PATIENCE
    this.settle()
  }
}
