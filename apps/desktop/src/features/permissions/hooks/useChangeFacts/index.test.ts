// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ChangeFacts } from '../../../worktree/worktreeChangeFacts';

type AskParams = { readonly path: string };

const { answers } = vi.hoisted(() => ({
  answers: new Map<string, (facts: ChangeFacts) => void>(),
}));

vi.mock('../../../worktree/worktreeChangeFacts', async (load) => ({
  ...(await load<typeof import('../../../worktree/worktreeChangeFacts')>()),
  worktreeChangeFacts: ({ path }: AskParams) =>
    new Promise<ChangeFacts>((resolve) => answers.set(path, resolve)),
}));

import { useChangeFacts } from './index';

const FOLDER = '/work/ledger-core';
const KEPT: ChangeFacts = { isKept: true, isSaved: true, present: { kind: 'none' } };

describe('useChangeFacts', () => {
  it('says not kept until the answer came, and drops a late answer for another file', async () => {
    const { result, rerender } = renderHook(
      ({ path }: { readonly path: string | null }) =>
        useChangeFacts({ folder: FOLDER, path, isReplaced: true }),
      { initialProps: { path: 'a.ts' } },
    );
    expect(result.current).toEqual({ isKept: false, isSaved: false, present: { kind: 'unread' } });
    rerender({ path: '.env' });
    await act(async () => answers.get('a.ts')?.(KEPT));
    expect(result.current.isKept).toBe(false);
    rerender({ path: 'b.ts' });
    await act(async () => answers.get('b.ts')?.(KEPT));
    expect(result.current).toEqual(KEPT);
  });
});
