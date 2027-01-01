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
    } as const;

    expect(repoTrustNoteOf({ inspection })).toBe(
      "This repository's agent config didn't load: a skill that can run commands by itself (relay). Trust it in Workspace, Rules, to load it.",
    );
    expect(repoTrustNoteOf({ inspection: { ...inspection, state: 'fork' } })).toBe(
      "This branch holds code from outside this repository, so its agent config didn't load: a skill that can run commands by itself (relay).",
    );
  });
});
