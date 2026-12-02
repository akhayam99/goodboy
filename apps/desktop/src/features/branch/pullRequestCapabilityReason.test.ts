// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { capabilityReasonOf } from './pullRequestCapabilityReason';

describe('capabilityReasonOf', () => {
  it('has no reason where the host can do it', () => {
    expect(capabilityReasonOf({ kind: 'github', capability: 'canEditTitle' })).toBeNull();
    expect(capabilityReasonOf({ kind: 'github', capability: 'canSetDraft' })).toBeNull();
  });

  it('says why Bitbucket cannot mark a pull request ready', () => {
    expect(capabilityReasonOf({ kind: 'bitbucket', capability: 'canSetDraft' })).toBe(
      'Bitbucket has no draft pull requests',
    );
  });

  it('has no reason on GitLab, where every write is built', () => {
    expect(capabilityReasonOf({ kind: 'gitlab', capability: 'canEditTitle' })).toBeNull();
    expect(capabilityReasonOf({ kind: 'gitlab', capability: 'canChooseMergeMethod' })).toBeNull();
    expect(capabilityReasonOf({ kind: 'gitlab', capability: 'canReopen' })).toBeNull();
  });

  it.each([
    ['canEditTitle', 'Push this branch to a host to edit the title of a pull request'],
    ['canEditBody', 'Push this branch to a host to edit the description of a pull request'],
    ['canRequestReviewers', 'Push this branch to a host to request reviewers for a pull request'],
    ['canSetDraft', 'Push this branch to a host to change the draft state of a pull request'],
    ['canReadChecks', 'Push this branch to a host to read the checks of a pull request'],
    [
      'canChooseMergeMethod',
      'Push this branch to a host to choose a merge method for a pull request',
    ],
    ['canClose', 'Push this branch to a host to close a pull request'],
    ['canReopen', 'Push this branch to a host to reopen a pull request'],
    ['canCancelAutoMerge', 'Push this branch to a host to cancel auto-merge for a pull request'],
    [
      'canMergeWhenGreen',
      'Push this branch to a host to turn on merge when green for a pull request',
    ],
  ] as const)('tells a branch with no host to push it before %s', (capability, reason) => {
    expect(capabilityReasonOf({ kind: 'local', capability })).toBe(reason);
  });

  it.each([
    [
      'gitlab',
      'canMergeWhenGreen',
      'To turn on merge when green for a merge request, open it on GitLab',
    ],
    [
      'bitbucket',
      'canCancelAutoMerge',
      'To cancel auto-merge for a pull request, open it on Bitbucket',
    ],
    [
      'bitbucket',
      'canMergeWhenGreen',
      'To turn on merge when green for a pull request, open it on Bitbucket',
    ],
  ] as const)('names the noun and the host for %s without %s', (kind, capability, reason) => {
    expect(capabilityReasonOf({ kind, capability })).toBe(reason);
  });

  it('says why Bitbucket cannot reopen a declined pull request', () => {
    expect(capabilityReasonOf({ kind: 'bitbucket', capability: 'canReopen' })).toBe(
      "Bitbucket can't reopen a declined pull request",
    );
  });

  it('has nothing to say where Bitbucket can write', () => {
    for (const capability of [
      'canEditTitle',
      'canEditBody',
      'canRequestReviewers',
      'canReadChecks',
      'canChooseMergeMethod',
      'canClose',
    ] as const) {
      expect(capabilityReasonOf({ kind: 'bitbucket', capability })).toBeNull();
    }
  });
});
