import { describe, expect, it } from 'vitest';
import { isArtifactReferenced } from './isArtifactReferenced';

const ARTIFACTS = [
  { artifactId: 'artifact-a1', kind: 'plan', title: 'Retry cap for payments-api' },
  { artifactId: 'artifact-b2', kind: 'report', title: 'Northwind audit' },
] as const;

describe('isArtifactReferenced', () => {
  it('stays quiet for a plain instruction', () => {
    expect(
      isArtifactReferenced({ text: 'run the tests in ledger-core', artifacts: ARTIFACTS }),
    ).toBe(false);
  });

  it('matches a kind as a whole word, never inside a longer one', () => {
    expect(isArtifactReferenced({ text: 'Fix the reporting timeout', artifacts: ARTIFACTS })).toBe(
      false,
    );
    expect(
      isArtifactReferenced({ text: 'Stop planning around the cache', artifacts: ARTIFACTS }),
    ).toBe(false);
    expect(isArtifactReferenced({ text: 'send the audit report', artifacts: [ARTIFACTS[1]] })).toBe(
      true,
    );
  });

  it('fires when the words name an artifact noun, a kind, an id or a title', () => {
    expect(isArtifactReferenced({ text: 'change the plan', artifacts: ARTIFACTS })).toBe(true);
    expect(isArtifactReferenced({ text: 'cambia la bozza', artifacts: ARTIFACTS })).toBe(true);
    expect(isArtifactReferenced({ text: 'fix artifact-b2 now', artifacts: ARTIFACTS })).toBe(true);
    expect(isArtifactReferenced({ text: 'redo the northwind audit', artifacts: ARTIFACTS })).toBe(
      true,
    );
  });
});
