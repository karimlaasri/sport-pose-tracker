import type { Pt } from "./types";

// Raw keypoint shape returned by the pose detector
export type KP = {
  x: number;
  y: number;
  score?: number;
};

// Calculates the angle ABC in degrees
export function angleDeg(a: Pt, b: Pt, c: Pt): number | null {
  const abx = a.x - b.x;
  const aby = a.y - b.y;
  const cbx = c.x - b.x;
  const cby = c.y - b.y;

  const dot = abx * cbx + aby * cby;

  const magAB = Math.hypot(abx, aby);
  const magCB = Math.hypot(cbx, cby);

  if (magAB === 0 || magCB === 0) return null;

  let cosTheta = dot / (magAB * magCB);
  cosTheta = Math.max(-1, Math.min(1, cosTheta));

  const thetaRad = Math.acos(cosTheta);
  return (thetaRad * 180) / Math.PI;
}

// Checks whether a detected keypoint is usable
export function isGood(k: KP | undefined, min = 0.4): k is KP {
  return (
    !!k &&
    typeof k.x === "number" &&
    typeof k.y === "number" &&
    (k.score ?? 0) >= min
  );
}

// Converts a detector keypoint into the app point shape
export function p(k: KP): Pt {
  return { x: k.x, y: k.y };
}

// Returns a valid point or null if the keypoint is missing / too weak
export function ptOrNull(k: KP | undefined): Pt | null {
  return isGood(k) ? p(k) : null;
}