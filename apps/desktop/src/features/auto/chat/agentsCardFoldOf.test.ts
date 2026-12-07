import { describe, expect, it } from 'vitest';
import type { AgentRowState } from './agentRowStateOf';
import { agentsCardFoldOf } from './agentsCardFoldOf';

const many = ({ count, state }: { readonly count: number; readonly state: AgentRowState }) =>
  Array.from({ length: count }, () => state);

describe('agentsCardFoldOf', () => {
  it('folds nothing up to six rows', () => {
    expect(agentsCardFoldOf({ states: many({ count: 6, state: 'done' }) }).foldedCount).toBe(0);
  });

  it('folds the done rows of a settled card above six', () => {
    const fold = agentsCardFoldOf({ states: [...many({ count: 6, state: 'done' }), 'failed'] });
    expect(fold.foldedCount).toBe(6);
    expect(fold.isFolded[6]).toBe(false);
  });

  it('keeps stopped rows visible', () => {
    const fold = agentsCardFoldOf({ states: [...many({ count: 7, state: 'done' }), 'stopped'] });
    expect(fold.isFolded.at(-1)).toBe(false);
    expect(fold.foldedCount).toBe(7);
  });

  it.each<AgentRowState>(['running', 'queued', 'needsYou'])(
    'folds nothing while a row is %s',
    (open) => {
      expect(
        agentsCardFoldOf({ states: [...many({ count: 8, state: 'done' }), open] }).foldedCount,
      ).toBe(0);
    },
  );
});
