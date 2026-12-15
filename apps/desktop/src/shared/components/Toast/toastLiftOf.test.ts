import { describe, expect, it } from 'vitest';
import { toastLiftOf } from './toastLiftOf';

const BASE = { viewportWidth: 1440, viewportHeight: 900, gap: 8 };

describe('toastLiftOf', () => {
  it('lifts above a composer that is under the toast column', () => {
    expect(
      toastLiftOf({ ...BASE, composer: { left: 400, right: 1424, top: 780, bottom: 880 } }),
    ).toBe(128);
  });

  it('keeps the toast at the bottom when the composer ends left of the column', () => {
    expect(
      toastLiftOf({ ...BASE, composer: { left: 300, right: 1000, top: 780, bottom: 880 } }),
    ).toBeNull();
  });

  it('keeps the toast at the bottom when the composer only grazes the column', () => {
    expect(
      toastLiftOf({ ...BASE, composer: { left: 300, right: 1074, top: 780, bottom: 880 } }),
    ).toBeNull();
  });

  it('keeps the toast at the bottom when the composer only grazes the right edge of the column', () => {
    expect(
      toastLiftOf({ ...BASE, composer: { left: 1410, right: 1600, top: 780, bottom: 880 } }),
    ).toBeNull();
  });

  it('keeps the toast at the bottom when the composer starts right of the column', () => {
    expect(
      toastLiftOf({ ...BASE, composer: { left: 1430, right: 1600, top: 780, bottom: 880 } }),
    ).toBeNull();
  });

  it('keeps the toast at the bottom when the composer sits in the top half', () => {
    expect(
      toastLiftOf({ ...BASE, composer: { left: 400, right: 1424, top: 120, bottom: 200 } }),
    ).toBeNull();
  });

  it('keeps the toast at the bottom when the composer has no height', () => {
    expect(
      toastLiftOf({ ...BASE, composer: { left: 400, right: 1424, top: 800, bottom: 800 } }),
    ).toBeNull();
  });
});
