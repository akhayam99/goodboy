// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type ProjectId, type SessionId } from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import { AccountsCard } from './AccountsCard';
import { MonthCard } from './MonthCard';
import { aRepoStatus } from '../../../../features/workspace/testing/aRepoStatus';
import { ProjectsCard } from './ProjectsCard';
import { ProvidersCard } from './ProvidersCard';
import { PullRequestsCard } from './PullRequestsCard';
import { RulesCard } from './RulesCard';
import { WorkersCard } from './WorkersCard';

const INVITING = /^(add|edit|open|set|connect|choose|change) \S/i;

const CARD_TITLES = new Set(['Open pull requests']);

const LEDGER_CORE = aProject({
  id: brandId<ProjectId>({ value: 'project-ledger-core' }),
  name: 'ledger-core',
  description: null,
});
const NOTIFY_RELAY = aProject({
  id: brandId<ProjectId>({ value: 'project-notify-relay' }),
  name: 'notify-relay',
  description: 'Sends the receipts',
});
const SESSION = brandId<SessionId>({ value: 'session-payout' });

const noop = (): void => undefined;

const leadsToClick = ({ node }: { readonly node: Element }): boolean => {
  if (node.closest('h1, h2, h3, h4, [role="heading"]') !== null) {
    return true;
  }
  if (node.closest('button, a, [role="button"], [role="link"]') !== null) {
    return true;
  }
  const row = node.closest('[data-row]');
  return row !== null && row.querySelector(':scope > button') !== null;
};

const invitingTextsOutsideClicks = (container: HTMLElement): ReadonlyArray<string> => {
  const found: string[] = [];
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node.textContent?.trim() ?? '';
    const parent = node.parentElement;
    if (
      text !== '' &&
      parent !== null &&
      !CARD_TITLES.has(text) &&
      INVITING.test(text) &&
      !leadsToClick({ node: parent })
    ) {
      found.push(text);
    }
  }
  return found;
};

afterEach(() => {
  cleanup();
});

describe('the Overview cards', () => {
  it('shows no inviting text that a click does not answer', () => {
    const { container } = render(
      <>
        <ProjectsCard
          repoStatus={aRepoStatus()}
          projects={[LEDGER_CORE, NOTIFY_RELAY]}
          work={{}}
          onOpen={noop}
          onOpenProject={noop}
        />
        <ProvidersCard
          rows={[
            {
              provider: 'anthropic',
              label: 'Claude',
              spentUsd: 12,
              limitUsd: 40,
              pctUsed: 30,
              ratio: 0.3,
              tone: 'primary',
              resetsAtMs: null,
              role: 'Default for new work',
            },
          ]}
          onOpen={noop}
          onOpenProvider={noop}
        />
        <PullRequestsCard
          pullRequests={[
            {
              sessionId: SESSION,
              number: 12,
              title: 'Speed up the payout export',
              repo: 'ledger-core',
              word: 'Ready to review',
              updatedAt: '2026-12-19T10:00:00.000Z',
            },
          ]}
          onOpen={noop}
          onOpenPullRequest={noop}
        />
        <RulesCard rows={[{ label: 'Level', value: 'Ask me first' }]} onOpen={noop} />
        <AccountsCard
          rows={[{ provider: 'github', name: 'GitHub', detail: 'all workspaces' }]}
          onOpen={noop}
          onOpenAccount={noop}
        />
        <WorkersCard
          rows={[
            { kind: 'you', title: 'Amin', detail: 'Owner' },
            { kind: 'lead', title: 'Lead', detail: '2 workflows' },
          ]}
          onOpen={noop}
          onOpenLead={noop}
        />
        <MonthCard
          month={{ sessions: 4, merged: 2 }}
          spend={{ spentUsd: 12, limitUsd: 40 }}
          onOpen={noop}
        />
      </>,
    );

    expect(screen.queryByText('No description')).not.toBeNull();
    expect(invitingTextsOutsideClicks(container)).toEqual([]);
  });

  it('opens what a row names', () => {
    const onOpenProject = vi.fn();
    const onOpenPullRequest = vi.fn();
    const onOpenProvider = vi.fn();
    const onOpenAccount = vi.fn();
    const onOpenLead = vi.fn();
    render(
      <>
        <ProjectsCard
          repoStatus={aRepoStatus()}
          projects={[LEDGER_CORE]}
          work={{}}
          onOpen={noop}
          onOpenProject={onOpenProject}
        />
        <PullRequestsCard
          pullRequests={[
            {
              sessionId: SESSION,
              number: 12,
              title: 'Speed up the payout export',
              repo: 'ledger-core',
              word: 'Ready to review',
              updatedAt: '2026-12-19T10:00:00.000Z',
            },
          ]}
          onOpen={noop}
          onOpenPullRequest={onOpenPullRequest}
        />
        <ProvidersCard
          rows={[
            {
              provider: 'anthropic',
              label: 'Claude',
              spentUsd: 12,
              limitUsd: null,
              pctUsed: null,
              ratio: 0,
              tone: 'primary',
              resetsAtMs: null,
              role: null,
            },
          ]}
          onOpen={noop}
          onOpenProvider={onOpenProvider}
        />
        <AccountsCard
          rows={[{ provider: 'github', name: 'GitHub', detail: 'all workspaces' }]}
          onOpen={noop}
          onOpenAccount={onOpenAccount}
        />
        <WorkersCard
          rows={[{ kind: 'lead', title: 'Lead', detail: '' }]}
          onOpen={noop}
          onOpenLead={onOpenLead}
        />
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Edit ledger-core' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Speed up the payout export' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Claude' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open GitHub' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Lead' }));

    expect(onOpenProject).toHaveBeenCalledWith({ projectId: LEDGER_CORE.id });
    expect(onOpenPullRequest).toHaveBeenCalledWith({ sessionId: SESSION });
    expect(onOpenProvider).toHaveBeenCalledWith({ provider: 'anthropic' });
    expect(onOpenAccount).toHaveBeenCalledWith({ provider: 'github' });
    expect(onOpenLead).toHaveBeenCalledTimes(1);
  });
});
