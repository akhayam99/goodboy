// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { anAgent } from '@goodboy/types/testing';
import type { AutoDelegation } from '@goodboy/db';
import { brandId, type Agent, type AgentId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { aDelegation, FIXTURE_SESSION } from '../../testing/autoViewFixtures';
import { delegationCardOf } from '../../chat/delegationCardOf';
import {
  registerDelegationDecisionPort,
  type DelegationDecisionPort,
} from '../../delegationDecisionPort';
import { AutoChildEnd } from './index';

const LEAD = brandId<AgentId>({ value: 'agent-auto-lead' });

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  registerDelegationDecisionPort({ port: null });
});

type ShowParams = {
  readonly delegation: AutoDelegation;
  readonly status?: Agent['status'];
  readonly isReplaced?: boolean;
  readonly isLeadActive?: boolean;
};

const show = ({
  delegation,
  status = 'running',
  isReplaced = false,
  isLeadActive = false,
}: ShowParams) => {
  const agent = anAgent({ id: delegation.childAgentId, status });
  const card = delegationCardOf({ isLeadActive, delegation, childAgent: agent, isReplaced });
  render(
    <AutoChildEnd
      sessionId={FIXTURE_SESSION}
      leadAgentId={LEAD}
      delegation={delegation}
      card={card}
      agent={agent}
      isReplaced={isReplaced}
      isLeadActive={isLeadActive}
    />,
  );
};

describe('the end of an Auto child page', () => {
  it('asks for your OK with Confirm and Decline, never Queued or Stop', async () => {
    const port = vi.fn<DelegationDecisionPort>(async () => 'confirmed');
    registerDelegationDecisionPort({ port });
    const delegation = aDelegation({ key: 'impl', role: 'implementer', state: 'awaiting_confirm' });
    show({ delegation });

    screen.getByText('Needs you');
    expect(screen.queryByText('Queued')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => expect(port).toHaveBeenCalledTimes(1));
    expect(port).toHaveBeenCalledWith({ delegationId: delegation.id, decision: 'confirm' });
  });

  it('declines the child through the same port', async () => {
    const port = vi.fn<DelegationDecisionPort>(async () => 'declined');
    registerDelegationDecisionPort({ port });
    const delegation = aDelegation({ key: 'impl', role: 'implementer', state: 'awaiting_confirm' });
    show({ delegation });

    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));

    await waitFor(() =>
      expect(port).toHaveBeenCalledWith({ delegationId: delegation.id, decision: 'decline' }),
    );
  });

  it('offers a restarted browser child its page again, never a bare Confirm', async () => {
    const store = await importStore();
    const startBrowserWork = vi.fn(async () => undefined);
    store.setState({ browserSessionTabs: { [FIXTURE_SESSION]: [] }, startBrowserWork });
    const base = aDelegation({ key: 'scout', role: 'scout', state: 'awaiting_confirm' });
    const browser = { url: 'https://acme.test/', site: 'https://acme.test', isRestarted: true };
    show({ delegation: { ...base, request: { ...base.request, browser } } });

    screen.getByText('Goodboy restarted');
    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open acme.test again' }));
    expect(startBrowserWork).toHaveBeenCalledWith({
      sessionId: FIXTURE_SESSION,
      delegationId: base.id,
      url: browser.url,
      site: browser.site,
      by: 'hand',
      isCovered: false,
      openTab: expect.any(Function),
    });
  });

  it('says a paused child asked a question and offers nothing to stop', () => {
    const delegation = aDelegation({ key: 'impl', role: 'implementer', state: 'paused' });
    show({ delegation });

    screen.getByText('Needs your answer');
    expect(screen.queryByText('Queued')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
  });

  it('keeps Queued and Stop for a child that was only accepted', () => {
    const delegation = aDelegation({ key: 'impl', role: 'implementer', state: 'accepted' });
    show({ delegation, status: 'pending' });

    screen.getByText('Queued');
    screen.getByRole('button', { name: 'Stop' });
  });

  it('leaves the word and Stop to the live row and the box while the child runs', () => {
    const delegation = aDelegation({ key: 'impl', role: 'implementer', state: 'running' });
    show({ delegation, status: 'running' });

    expect(screen.queryByText('Running')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
  });

  it('leaves a stopped child to the page notice, with no second Retry at the end', () => {
    const delegation = aDelegation({
      key: 'impl',
      role: 'implementer',
      state: 'settled',
      outcome: 'stopped',
    });
    show({ delegation, status: 'stopped' });

    expect(screen.queryByText('Stopped')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry through Auto' })).toBeNull();
  });

  it('reads a child the silence stopped as Needs you with its reason, and leaves Retry to the dock', () => {
    const delegation = {
      ...aDelegation({ key: 'impl', role: 'implementer', state: 'settled', outcome: 'timed_out' }),
      reason: 'no_activity',
    };
    show({ delegation, status: 'stopped' });

    screen.getByText('Needs you: No output for 30 minutes. Its work is kept.');
    expect(screen.queryByText(/^Failed/)).toBeNull();
    expect(screen.queryByRole('button', { name: /^Retry/ })).toBeNull();
  });

  it('keeps the failure and leaves Retry to the dock when the child failed', () => {
    const delegation = aDelegation({
      key: 'impl',
      role: 'implementer',
      state: 'settled',
      outcome: 'failed',
    });
    show({ delegation, status: 'failed' });

    screen.getByText(/^Failed/);
    expect(screen.queryByRole('button', { name: /^Retry/ })).toBeNull();
  });

  it('reads a child that came back as Returned to the Lead with its request, never Failed or Needs you', () => {
    const delegation = {
      ...aDelegation({ key: 'scout', role: 'scout', state: 'settled', outcome: 'blocked' }),
      reason: 'declared_blocked',
      result: { declared: { summary: 'Needs a shell to read commits in payments-api.' } },
    };
    show({ delegation, status: 'blocked' });

    screen.getByText('Returned to the Lead: Needs a shell to read commits in payments-api.');
    expect(screen.queryByText(/Failed/)).toBeNull();
    expect(screen.queryByText('Needs you')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Retry/ })).toBeNull();
    expect(document.body.textContent).not.toContain('declared_blocked');
  });

  it('keeps the outcome marker out of the Returned to the Lead tail', () => {
    const delegation = {
      ...aDelegation({ key: 'scout', role: 'scout', state: 'settled', outcome: 'blocked' }),
      reason: 'declared_blocked',
      result: {
        declared: {
          summary:
            'Needs a shell to read commits in payments-api.\n\n<<outcome>>Blocked: needs a shell<</outcome>>',
        },
      },
    };
    show({ delegation, status: 'blocked' });

    screen.getByText('Returned to the Lead: Needs a shell to read commits in payments-api.');
    expect(document.body.textContent).not.toContain('<<outcome>>');
    expect(document.body.textContent).not.toContain('needs a shell<');
  });

  it('ends a completed child with one way back to the Lead and no Returned line', () => {
    const delegation = aDelegation({
      key: 'impl',
      role: 'implementer',
      state: 'settled',
      outcome: 'completed',
    });
    show({ delegation, status: 'completed' });

    expect(screen.queryByText('Returned to the Lead')).toBeNull();
    screen.getByRole('button', { name: 'Back to the Lead' });
  });

  it.each([
    { reason: 'process_error', sentence: 'The agent ended with an error.' },
    {
      reason: 'no_closing_envelope',
      sentence: 'It ended without saying whether the work was done.',
    },
    { reason: 'report_missing', sentence: 'It ended without writing its report.' },
    { reason: null, sentence: 'The agent did not finish.' },
  ])('says a real failure with a sentence, never the code ($reason)', ({ reason, sentence }) => {
    const delegation = {
      ...aDelegation({ key: 'impl', role: 'implementer', state: 'settled', outcome: 'failed' }),
      reason,
    };
    show({ delegation, status: 'failed' });

    screen.getByText(`Failed: ${sentence}`);
    expect(document.body.textContent).not.toMatch(/_/);
  });

  it('draws no Failed or Needs you for a returned child that Auto handed on', () => {
    const delegation = {
      ...aDelegation({ key: 'scout', role: 'scout', state: 'settled', outcome: 'blocked' }),
      reason: 'declared_blocked',
    };
    show({ delegation, status: 'completed', isReplaced: true });

    expect(screen.queryByText(/Failed/)).toBeNull();
    expect(screen.queryByText('Needs you')).toBeNull();
  });

  it.each([false, true])(
    'never draws Blocked or the reason sentence for a persisted blocked result (replaced: %s)',
    (isReplaced) => {
      const delegation = {
        ...aDelegation({ key: 'scout', role: 'scout', state: 'settled', outcome: 'blocked' }),
        reason: 'declared_blocked',
        result: { reason: 'declared_blocked', outcome: 'blocked' },
      };
      show({ delegation, status: 'blocked', isReplaced });

      expect(screen.queryByText(/Blocked/)).toBeNull();
      expect(screen.queryByText(/Failed/)).toBeNull();
      expect(screen.queryAllByText(/can't go on/)).toHaveLength(isReplaced ? 0 : 1);
    },
  );

  it('does not read Idle or Returned to the Lead for a returned child that Auto replaced', () => {
    const delegation = {
      ...aDelegation({ key: 'scout', role: 'scout', state: 'settled', outcome: 'blocked' }),
      reason: 'declared_blocked',
    };
    show({ delegation, status: 'blocked', isReplaced: true });

    expect(screen.queryByText(/Returned to the Lead/)).toBeNull();
    expect(screen.queryByText('Idle')).toBeNull();
  });

  it.each([
    ['a replaced child', { isReplaced: true, isLeadActive: false }],
    ['a child the Lead is handling', { isReplaced: false, isLeadActive: true }],
  ])('shows no red Failed line for %s', (_name, flags) => {
    const delegation = aDelegation({
      key: 'impl',
      role: 'implementer',
      state: 'settled',
      outcome: 'failed',
    });
    show({ delegation, status: 'failed', ...flags });

    expect(screen.queryByText(/^Failed/)).toBeNull();
    expect(screen.queryByText('Returned to the Lead')).toBeNull();
  });

  it('keeps the red Failed line when nobody handles the failed child', () => {
    const delegation = aDelegation({
      key: 'impl',
      role: 'implementer',
      state: 'settled',
      outcome: 'failed',
    });
    show({ delegation, status: 'failed' });

    expect(screen.getAllByText(/Failed/).length).toBeGreaterThan(0);
  });
});
