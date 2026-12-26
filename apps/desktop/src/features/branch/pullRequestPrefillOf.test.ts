import { describe, expect, it } from 'vitest';
import { aProject } from '@goodboy/types/testing';
import { pullRequestPrefillOf } from './pullRequestPrefillOf';

const PROJECT_ID = aProject({ name: 'ledger-core' }).id;
const BRANCH = 'hl/member-nav-copy';

type CommitParams = {
  readonly subject: string;
  readonly timestamp: number;
};

const commit = ({ subject, timestamp }: CommitParams) => ({ subject, timestamp });

const COMMITS = [
  commit({ subject: 'Update the nav snapshot tests', timestamp: 300 }),
  commit({ subject: 'Move the nav copy into navLabels', timestamp: 200 }),
  commit({ subject: 'Shorten the member nav labels', timestamp: 100 }),
];

const LINEAR = {
  provider: 'linear' as const,
  identifier: 'HL-1372',
  title: 'Member nav labels overflow',
  branch: BRANCH,
};

describe('pullRequestPrefillOf', () => {
  it('takes the headline of a single commit as the title', () => {
    expect(
      pullRequestPrefillOf({
        commits: [commit({ subject: 'Shorten the member nav labels', timestamp: 1 })],
        tasks: [],
        projectId: null,
        branch: BRANCH,
      }),
    ).toEqual({ title: 'Shorten the member nav labels', body: '' });
  });

  it('names the issue and the first headline when the branch has several commits', () => {
    const prefill = pullRequestPrefillOf({
      commits: COMMITS,
      tasks: [LINEAR],
      projectId: null,
      branch: BRANCH,
    });

    expect(prefill.title).toBe('HL-1372: Shorten the member nav labels');
    expect(prefill.body).toBe(
      [
        '- Move the nav copy into navLabels',
        '- Update the nav snapshot tests',
        '',
        'Closes HL-1372',
      ].join('\n'),
    );
  });

  it('keeps the first headline when no issue is linked', () => {
    expect(
      pullRequestPrefillOf({ commits: COMMITS, tasks: [], projectId: null, branch: BRANCH }).title,
    ).toBe('Shorten the member nav labels');
  });

  it('leaves GitHub issues to the closing references the form adds', () => {
    const prefill = pullRequestPrefillOf({
      commits: COMMITS,
      tasks: [
        {
          provider: 'github',
          projectId: PROJECT_ID,
          identifier: '#412',
          title: 'Nav overflow',
          branch: BRANCH,
        },
      ],
      projectId: PROJECT_ID,
      branch: BRANCH,
    });

    expect(prefill.title).toBe('#412: Shorten the member nav labels');
    expect(prefill.body).not.toContain('Closes');
    expect(prefill.body).not.toContain('Shorten the member nav labels');
  });

  it('skips an issue of another branch and one the branch is only part of', () => {
    const prefill = pullRequestPrefillOf({
      commits: COMMITS,
      tasks: [
        { ...LINEAR, branch: 'hl/other' },
        { ...LINEAR, identifier: 'HL-1300', relation: 'part-of' },
      ],
      projectId: null,
      branch: BRANCH,
    });

    expect(prefill.title).toBe('Shorten the member nav labels');
    expect(prefill.body).not.toContain('Closes');
  });

  it('leaves fixup commits out and does not repeat the title in the body', () => {
    const prefill = pullRequestPrefillOf({
      commits: [
        commit({ subject: 'Keep the processor event id on every credit row', timestamp: 100 }),
        commit({ subject: 'Reject a second posting for the same event id', timestamp: 200 }),
        commit({ subject: 'fixup! Reject a second posting for the same event id', timestamp: 300 }),
      ],
      tasks: [],
      projectId: null,
      branch: BRANCH,
    });

    expect(prefill.title).toBe('Keep the processor event id on every credit row');
    expect(prefill.body).toBe('- Reject a second posting for the same event id');
  });

  it('falls back to the issue title when the branch has no commit yet', () => {
    expect(
      pullRequestPrefillOf({ commits: [], tasks: [LINEAR], projectId: null, branch: BRANCH }),
    ).toEqual({
      title: 'HL-1372: Member nav labels overflow',
      body: 'Closes HL-1372',
    });
  });
});
