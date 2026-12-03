/** The time, and one way to wait. Tests hand in a clock they turn by hand. */
export type Clock = {
  now(): number;
  /** Runs `fn` after `ms` and returns a function that cancels it. */
  after(ms: number, fn: () => void): () => void;
};

export const realClock: Clock = {
  now: () => Date.now(),
  after(ms, fn) {
    const timer = setTimeout(fn, ms);
    return () => clearTimeout(timer);
  },
};
