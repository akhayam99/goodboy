import { describe, expect, it } from 'vitest';
import { aProject } from '@goodboy/types/testing';
import { isTaskOnBranch } from './isTaskOnBranch';

const LEDGER = aProject({ name: 'ledger-core' }).id;
const NOTIFY = aProject({ name: 'notify-relay' }).id;
const BRANCH = 'hl/fix-duplicate-credit';

describe('a linked task and the branch of a pull request', () => {
  it.each([
    ['an issue number of this project', 'github', 'branch', LEDGER, BRANCH, true],
    [
      'an issue number of another project on the same name',
      'github',
      'branch',
      NOTIFY,
      BRANCH,
      false,
    ],
    [
      'an issue number of another project on the session',
      'github',
      'session',
      NOTIFY,
      undefined,
      false,
    ],
    ['a merge request of another project', 'gitlab', 'session', NOTIFY, undefined, false],
    ['a ticket put on this name in another project', 'linear', 'branch', NOTIFY, BRANCH, false],
    ['a ticket of the whole session', 'linear', 'session', NOTIFY, BRANCH, true],
    ['a ticket on another branch', 'linear', 'branch', LEDGER, 'hl/other', false],
    ['an older issue number with no project', 'github', 'branch', undefined, BRANCH, false],
    ['an older ticket with no project', 'linear', 'branch', undefined, BRANCH, true],
  ] as const)('%s', (_name, provider, scope, projectId, branch, isOn) => {
    const task = {
      provider,
      scope,
      ...(projectId === undefined ? {} : { projectId }),
      ...(branch === undefined ? {} : { branch }),
    };

    expect(isTaskOnBranch({ task, projectId: LEDGER, branch: BRANCH })).toBe(isOn);
  });

  it('does not take an issue number when the project of the pull request is not known', () => {
    const task = {
      provider: 'github',
      scope: 'branch',
      projectId: LEDGER,
      branch: BRANCH,
    } as const;

    expect(isTaskOnBranch({ task, projectId: null, branch: BRANCH })).toBe(false);
  });
});
