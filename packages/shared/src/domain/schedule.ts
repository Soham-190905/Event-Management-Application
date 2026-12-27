export interface Interval {
  start: Date;
  end: Date;
}

/** Back-to-back intervals (one ends exactly when the other starts) don't overlap. */
export function intervalsOverlap(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}
