import { angleDeg, isGood, ptOrNull } from "./poseMath";

describe("poseMath", () => {
  test("angleDeg returns 90 degrees for a right angle", () => {
    const result = angleDeg(
      { x: 1, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 1 }
    );

    expect(result).not.toBeNull();
    expect(result ?? NaN).toBeCloseTo(90, 5);
  });

  test("angleDeg returns 180 degrees for a straight line", () => {
    const result = angleDeg(
      { x: -1, y: 0 },
      { x: 0, y: 0 },
      { x: 1, y: 0 }
    );

    expect(result).not.toBeNull();
    expect(result ?? NaN).toBeCloseTo(180, 5);
  });

  test("angleDeg returns null when one vector has zero length", () => {
    const result = angleDeg(
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 1, y: 1 }
    );

    expect(result).toBeNull();
  });

  test("isGood accepts keypoints above the minimum score", () => {
    expect(isGood({ x: 10, y: 20, score: 0.9 })).toBe(true);
  });

  test("isGood rejects keypoints below the minimum score", () => {
    expect(isGood({ x: 10, y: 20, score: 0.2 })).toBe(false);
  });

  test("ptOrNull returns a point for a valid keypoint", () => {
    expect(ptOrNull({ x: 5, y: 7, score: 0.8 })).toEqual({ x: 5, y: 7 });
  });

  test("ptOrNull returns null for a weak keypoint", () => {
    expect(ptOrNull({ x: 5, y: 7, score: 0.1 })).toBeNull();
  });
});