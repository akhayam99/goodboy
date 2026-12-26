// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

type AskParams = { readonly worktreePath: string; readonly path: string };

const { answers } = vi.hoisted(() => ({
  answers: new Map<string, (isKept: boolean) => void>(),
}));

vi.mock('../../../worktree/worktreeKeepsChange', () => ({
  worktreeKeepsChange: ({ path }: AskParams) =>
    new Promise<boolean>((resolve) => answers.set(path, resolve)),
}));

import { useIsChangeKept } from './index';

const FOLDER = '/work/ledger-core';

describe('useIsChangeKept', () => {
  it('says no until the answer came, and drops a late answer for another file', async () => {
    const { result, rerender } = renderHook(
      ({ path }: { readonly path: string | null }) => useIsChangeKept({ folder: FOLDER, path }),
      { initialProps: { path: 'a.ts' } },
    );
    expect(result.current).toBe(false);
    rerender({ path: '.env' });
    await act(async () => answers.get('a.ts')?.(true));
    expect(result.current).toBe(false);
    await act(async () => answers.get('.env')?.(false));
    expect(result.current).toBe(false);
    rerender({ path: 'b.ts' });
    await act(async () => answers.get('b.ts')?.(true));
    expect(result.current).toBe(true);
  });
});
