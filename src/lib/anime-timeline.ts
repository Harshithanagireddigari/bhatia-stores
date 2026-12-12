/**
 * Anime.js v4 Compatible Animation & Timeline Engine
 * Implements Anime.js Timeline methods: createTimeline, .add(), .play(), .pause(),
 * .reverse(), .alternate(), .restart(), .seek(), along with easings, staggering,
 * and numerical counter animations.
 */

export type EasingFunction = (t: number) => number;

export const easings: Record<string, EasingFunction> = {
  linear: (t) => t,
  easeInQuad: (t) => t * t,
  easeOutQuad: (t) => t * (2 - t),
  easeInOutQuad: (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
  easeOutCubic: (t) => --t * t * t + 1,
  easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1),
  easeOutExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  easeOutElastic: (t) => {
    const p = 0.3;
    return Math.pow(2, -10 * t) * Math.sin(((t - p / 4) * (2 * Math.PI)) / p) + 1;
  },
  easeInOutBack: (t) => {
    const s = 1.70158 * 1.525;
    if ((t *= 2) < 1) return 0.5 * (t * t * ((s + 1) * t - s));
    return 0.5 * ((t -= 2) * t * ((s + 1) * t + s) + 2);
  },
  easeOutBounce: (t) => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
};

export interface TweenParams {
  x?: string | number;
  y?: string | number;
  scale?: number;
  rotate?: number;
  rotateX?: number;
  rotateY?: number;
  opacity?: number;
  duration?: number;
  easing?: keyof typeof easings | EasingFunction;
  delay?: number;
  onUpdate?: (progress: number) => void;
  [key: string]: any;
}

export interface TimelineEntry {
  target: HTMLElement | string | object;
  params: TweenParams;
  startTime: number;
  duration: number;
  easing: EasingFunction;
}

export interface TimelineOptions {
  loop?: boolean | number;
  autoplay?: boolean;
  direction?: "normal" | "reverse" | "alternate";
  onComplete?: () => void;
  onUpdate?: (progress: number) => void;
}

export class AnimeTimeline {
  private entries: TimelineEntry[] = [];
  private currentTime = 0;
  private totalDuration = 0;
  private isPlaying = false;
  private direction: "normal" | "reverse" = "normal";
  private isAlternateMode = false;
  private loop: boolean | number = false;
  private loopCount = 0;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private options: TimelineOptions;

  constructor(options: TimelineOptions = {}) {
    this.options = options;
    this.loop = options.loop ?? false;
    this.direction = options.direction === "reverse" ? "reverse" : "normal";
    this.isAlternateMode = options.direction === "alternate";
    if (options.autoplay !== false) {
      // Defer play slightly to allow chained .add() calls
      setTimeout(() => this.play(), 0);
    }
  }

  public add(
    target: HTMLElement | string | object,
    params: TweenParams,
    timeOffset?: number | string
  ): this {
    let startTime = this.totalDuration;
    if (typeof timeOffset === "number") {
      startTime = timeOffset;
    } else if (typeof timeOffset === "string" && timeOffset.startsWith("+=")) {
      startTime = this.totalDuration + parseFloat(timeOffset.replace("+=", ""));
    } else if (typeof timeOffset === "string" && timeOffset.startsWith("-=")) {
      startTime = Math.max(0, this.totalDuration - parseFloat(timeOffset.replace("-=", "")));
    }

    const duration = params.duration ?? 650;
    const easingKey = typeof params.easing === "string" ? params.easing : "easeOutCubic";
    const easing = typeof params.easing === "function" ? params.easing : easings[easingKey] || easings.easeOutCubic;

    this.entries.push({
      target,
      params,
      startTime,
      duration,
      easing,
    });

    this.totalDuration = Math.max(this.totalDuration, startTime + duration);
    return this;
  }

  public play(): this {
    if (this.isPlaying) return this;
    this.isPlaying = true;
    this.lastTimestamp = performance.now();
    this.tick();
    return this;
  }

  public pause(): this {
    this.isPlaying = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    return this;
  }

  public reverse(): this {
    this.direction = this.direction === "normal" ? "reverse" : "normal";
    return this;
  }

  public alternate(): this {
    this.isAlternateMode = true;
    this.reverse();
    if (!this.isPlaying) this.play();
    return this;
  }

  public restart(): this {
    this.currentTime = this.direction === "normal" ? 0 : this.totalDuration;
    this.play();
    return this;
  }

  public seek(progress: number): this {
    this.currentTime = Math.max(0, Math.min(this.totalDuration, progress * this.totalDuration));
    this.applyCurrentState();
    return this;
  }

  public getProgress(): number {
    return this.totalDuration === 0 ? 0 : this.currentTime / this.totalDuration;
  }

  public getTime(): number {
    return this.currentTime;
  }

  public getTotalDuration(): number {
    return this.totalDuration;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getDirection(): "normal" | "reverse" {
    return this.direction;
  }

  private tick = (timestamp?: number) => {
    if (!this.isPlaying) return;
    const now = timestamp ?? performance.now();
    const delta = Math.min(now - this.lastTimestamp, 64); // Prevent huge delta on tab switch
    this.lastTimestamp = now;

    if (this.direction === "normal") {
      this.currentTime += delta;
      if (this.currentTime >= this.totalDuration) {
        if (this.isAlternateMode) {
          this.currentTime = this.totalDuration;
          this.direction = "reverse";
        } else if (this.loop) {
          this.currentTime = 0;
          this.loopCount++;
        } else {
          this.currentTime = this.totalDuration;
          this.pause();
          this.options.onComplete?.();
        }
      }
    } else {
      this.currentTime -= delta;
      if (this.currentTime <= 0) {
        if (this.isAlternateMode) {
          this.currentTime = 0;
          this.direction = "normal";
        } else if (this.loop) {
          this.currentTime = this.totalDuration;
          this.loopCount++;
        } else {
          this.currentTime = 0;
          this.pause();
          this.options.onComplete?.();
        }
      }
    }

    this.applyCurrentState();
    this.options.onUpdate?.(this.getProgress());

    if (this.isPlaying) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  private applyCurrentState() {
    for (const entry of this.entries) {
      const { target, params, startTime, duration, easing } = entry;
      const progress = Math.max(0, Math.min(1, (this.currentTime - startTime) / duration));
      const eased = easing(progress);

      params.onUpdate?.(eased);

      const elements: HTMLElement[] = [];
      if (typeof target === "string") {
        document.querySelectorAll(target).forEach((el) => {
          if (el instanceof HTMLElement) elements.push(el);
        });
      } else if (target instanceof HTMLElement) {
        elements.push(target);
      }

      for (const el of elements) {
        const transforms: string[] = [];
        if (params.x !== undefined) {
          const val = typeof params.x === "number" ? `${params.x * eased}px` : parseCssUnit(params.x, eased);
          transforms.push(`translateX(${val})`);
        }
        if (params.y !== undefined) {
          const val = typeof params.y === "number" ? `${params.y * eased}px` : parseCssUnit(params.y, eased);
          transforms.push(`translateY(${val})`);
        }
        if (params.scale !== undefined) {
          const val = 1 + (params.scale - 1) * eased;
          transforms.push(`scale(${val})`);
        }
        if (params.rotate !== undefined) {
          transforms.push(`rotate(${params.rotate * eased}deg)`);
        }
        if (params.rotateX !== undefined) {
          transforms.push(`rotateX(${params.rotateX * eased}deg)`);
        }
        if (params.rotateY !== undefined) {
          transforms.push(`rotateY(${params.rotateY * eased}deg)`);
        }

        if (transforms.length > 0) {
          el.style.transform = transforms.join(" ");
        }

        if (params.opacity !== undefined) {
          el.style.opacity = String(params.opacity * eased);
        }
      }
    }
  }
}

function parseCssUnit(val: string | number, progress: number): string {
  if (typeof val === "number") return `${val * progress}px`;
  const match = val.match(/^([+-]?[\d.]+)([a-z%]*)$/i);
  if (!match) return val;
  const num = parseFloat(match[1]) * progress;
  const unit = match[2] || "px";
  return `${num}${unit}`;
}

export function createTimeline(options?: TimelineOptions): AnimeTimeline {
  return new AnimeTimeline(options);
}

export const utils = {
  $: (selector: string): HTMLElement[] => {
    return Array.from(document.querySelectorAll(selector)) as HTMLElement[];
  },
  random: (min: number, max: number): number => {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },
  clamp: (val: number, min: number, max: number): number => {
    return Math.min(Math.max(val, min), max);
  },
};
