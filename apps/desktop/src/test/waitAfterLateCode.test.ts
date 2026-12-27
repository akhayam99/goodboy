// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a wait in a test', () => {
  it('starts only once the code that loads on demand has landed', async () => {
    let land = (): void => undefined;
    const landed = vi.spyOn(vi, 'dynamicImportSettled').mockReturnValue(
      new Promise((resolve) => {
        land = resolve;
      }),
    );
    const looks = vi.fn();

    const wait = waitFor(looks);
    await vi.waitFor(() => expect(landed).toHaveBeenCalled());
    expect(looks).not.toHaveBeenCalled();
    land();
    await wait;

    expect(looks).toHaveBeenCalled();
  });
});
