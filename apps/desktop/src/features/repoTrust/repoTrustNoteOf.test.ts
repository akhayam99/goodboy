import { describe, expect, it } from 'vitest';
import { repoTrustNoteOf } from './repoTrustNoteOf';

describe('repoTrustNoteOf', () => {
  it('points an undecided repository to the Rules tab of Workspace', () => {
    const inspection = {
      repoKey: 'ledger-core',
      state: 'ask',
      files: [],
      digest: null,
      digestBeforeSkills: null,
      isOutside: false,
      isTextHeld: false,
      hasHeldSkills: false,
      hasHeldAgents: false,
    } as const;

    expect(repoTrustNoteOf({ inspection })).toContain('Workspace, Rules');
  });

  it('names what was held back in plain words', () => {
    const inspection = {
      repoKey: 'ledger-core',
      state: 'ask',
      files: ['.claude/skills/relay/SKILL.md'],
      digest: 'digest-ledger-core',
      digestBeforeSkills: null,
      isOutside: false,
      isTextHeld: false,
      hasHeldSkills: false,
      hasHeldAgents: false,
    } as const;

    expect(repoTrustNoteOf({ inspection })).toBe(
      "This repository's agent config didn't load: a skill that can run commands by itself (relay). Trust it in Workspace, Rules, to load it.",
    );
    expect(repoTrustNoteOf({ inspection: { ...inspection, state: 'fork' } })).toBe(
      "This branch holds code from outside this repository, so its agent config didn't load: a skill that can run commands by itself (relay).",
    );
  });

  it('says when only the texts of code from outside were held back', () => {
    const inspection = {
      repoKey: 'ledger-core',
      state: 'none',
      files: [],
      digest: null,
      digestBeforeSkills: null,
      isOutside: true,
      isTextHeld: true,
      hasHeldSkills: true,
      hasHeldAgents: false,
    } as const;

    expect(repoTrustNoteOf({ inspection, isTextHeldBack: true })).toBe(
      "This branch holds code from outside this repository, so its instructions and skills didn't load.",
    );
    expect(repoTrustNoteOf({ inspection })).toBeNull();
  });
});
