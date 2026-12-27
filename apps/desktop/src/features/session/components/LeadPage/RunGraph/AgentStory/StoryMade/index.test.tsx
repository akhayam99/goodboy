// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { PullRequestHost } from '@goodboy/types';
import { FIXTURE_SESSION } from '../../../../../../auto/testing/autoViewFixtures';
import type { RunGraphMade } from '../../../../../../auto/graph/runGraphTypes';
import { StoryMade } from '.';

afterEach(cleanup);

const EMPTY: RunGraphMade = {
  changedFileCount: 0,
  changedPaths: [],
  changedTotals: null,
  isPushed: false,
  pullRequest: null,
  reportCount: 0,
  questionCount: 0,
};

type PrParams = {
  readonly host: PullRequestHost | null;
};

const withPr = ({ host }: PrParams): RunGraphMade => ({
  ...EMPTY,
  pullRequest: { host, url: 'https://example.test/harborline/payments-api/pull/311' },
});

describe('StoryMade', () => {
  it.each([
    ['github', 'Pull request on GitHub'],
    ['gitlab', 'Pull request on GitLab'],
    ['bitbucket', 'Pull request on Bitbucket'],
  ] as const)('names the %s host on the pull request link', (host, label) => {
    render(<StoryMade sessionId={FIXTURE_SESSION} made={withPr({ host })} />);

    screen.getByRole('button', { name: label });
  });

  it('shows a plain pull request link when the host is not known', () => {
    render(<StoryMade sessionId={FIXTURE_SESSION} made={withPr({ host: null })} />);

    screen.getByRole('button', { name: 'Pull request' });
  });

  it('lists files with their totals, reports and questions, and nothing else', () => {
    render(
      <StoryMade
        sessionId={FIXTURE_SESSION}
        made={{
          ...EMPTY,
          changedFileCount: 4,
          changedTotals: { files: 4, added: 38, removed: 12 },
          reportCount: 1,
          questionCount: 2,
        }}
      />,
    );

    expect(screen.getByText(/4 files/).textContent).toContain('+38 -12');
    screen.getByText('1 report');
    screen.getByText('2 questions');
    expect(screen.queryByText('Pushed')).toBeNull();
  });
});
