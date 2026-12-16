import { describe, expect, it } from 'vitest';
import { AUTO_LEVELS } from './level';
import { isPublishAskedOf } from './publish';
import { LEAD_PERMISSION_PRESETS } from './permissions';
import { startWaitOf } from './startWaitOf';

describe('whether a started agent waits for the user', () => {
  it('starts the recommended next step at once at the top level and asks nothing', () => {
    for (const role of ['scout', 'planner', 'implementer', 'scribe'] as const) {
      expect(startWaitOf({ level: 5, role, isProposal: true, isQuestion: false })).toBe('start');
    }
  });

  it('asks for a proposal below the top level', () => {
    for (const level of [1, 2, 3, 4] as const) {
      expect(startWaitOf({ level, role: 'scout', isProposal: true, isQuestion: false })).toBe(
        'ask',
      );
    }
  });

  it('asks for every agent at level 1, proposed or not', () => {
    for (const role of ['scout', 'implementer'] as const) {
      expect(startWaitOf({ level: 1, role, isProposal: false, isQuestion: false })).toBe('ask');
    }
  });

  it('keeps a real question open at every level', () => {
    for (const level of AUTO_LEVELS) {
      expect(startWaitOf({ level, role: 'scout', isProposal: false, isQuestion: true })).toBe(
        'ask',
      );
    }
  });

  it('still asks for a force push of a branch the run does not own at the top level', () => {
    const { push, forcePush } = LEAD_PERMISSION_PRESETS[5];
    expect(isPublishAskedOf({ mode: 'force', push, forcePush, isOwnBranch: false })).toBe(true);
  });
});
