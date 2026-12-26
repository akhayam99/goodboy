// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AgentId,
  IntegrationDraft,
  IntegrationDraftId,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import type { SlackChannel, SlackMessage, SlackUser } from '../../../integrations/slack/client';
import { CommandError } from '../../../../shared/lib/invokeCommand';
import { overridesWithAttribution } from '../../../../__tests__/helpers/attributionOverrides';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  type StoryStore,
} from '../../../../store/storyHarness';

const client = vi.hoisted(() => ({
  slackGetThread: vi.fn(),
  slackListUsers: vi.fn(),
  slackListChannels: vi.fn(),
  slackListThreadHeads: vi.fn(async () => []),
  slackPostReply: vi.fn(async () => undefined),
}));

vi.mock('../../../integrations/slack/client', () => client);

const drafts = vi.hoisted(() => ({
  decideSlackDraft: vi.fn(async () => true),
  loadPendingSlackDraftsForSession: vi.fn(async () => []),
}));

vi.mock('../../../integrations/slack/drafts', () => drafts);

let useAppStore: StoryStore;
let TranscriptRows: typeof import('./TranscriptRows').TranscriptRows;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ TranscriptRows } = await import('./TranscriptRows'));
}, STORE_IMPORT_TIMEOUT_MS);

const WORKSPACE_ID = 'ws-1' as WorkspaceId;
const SESSION_ID = 's1' as SessionId;

const channels: ReadonlyArray<SlackChannel> = [{ id: 'C1', name: 'payments' }] as never;
const users: ReadonlyArray<SlackUser> = [{ id: 'U1', name: 'Robin Vale' }] as never;
const rootMessage: SlackMessage = {
  ts: '111.1',
  threadTs: null,
  userId: 'U1',
  botId: null,
  text: 'Does anyone know why the refund job skipped last night?',
  subtype: null,
  replyCount: 0,
  replyUserCount: 0,
  postedAt: null,
  latestReplyAt: null,
  reactions: [],
};

const draft: IntegrationDraft = {
  id: 'd1' as IntegrationDraftId,
  workspaceId: WORKSPACE_ID,
  sessionId: SESSION_ID,
  provider: 'slack',
  verb: 'reply',
  target: { channelId: 'C1', threadTs: '111.1' },
  body: 'The cron moved to UTC in Tuesday’s deploy.',
  status: 'pending',
  createdAt: '2026-09-26T00:00:00.000Z',
  updatedAt: '2026-09-26T00:00:00.000Z',
  decidedAt: null,
};

const renderTranscript = (slackDrafts: ReadonlyArray<IntegrationDraft>) =>
  render(
    <ul>
      <TranscriptRows
        rows={[]}
        oqByTurnOrdinal={new Map()}
        slackDrafts={slackDrafts}
        sessionId={SESSION_ID}
        selectedAgentId={'a1' as AgentId}
        workingDir={null}
        onRefreshAuth={() => undefined}
        onOpenDiff={() => undefined}
        isThinking={false}
        thinkingPhrase="Thinking"
        onRetryRun={() => undefined}
        retryingRunId={null}
      />
    </ul>,
  );

beforeEach(() => {
  client.slackGetThread.mockReset().mockResolvedValue([rootMessage]);
  client.slackListUsers.mockReset().mockResolvedValue(users);
  client.slackListChannels.mockReset().mockResolvedValue(channels);
  client.slackListThreadHeads.mockClear();
  client.slackPostReply.mockClear();
  drafts.decideSlackDraft.mockClear();
  useAppStore.setState({
    slackThreads: {},
    slackUsers: {},
    slackChannels: {},
    workspaceOverrides: {
      [WORKSPACE_ID]: overridesWithAttribution({ attributionFooter: false }),
    },
    sessionSlackDrafts: { [SESSION_ID]: [draft] },
  });
});

afterEach(cleanup);

describe('SlackDraftCard inside the transcript', () => {
  it('shows the quoted thread, the draft body, and Send, Edit, Discard', async () => {
    renderTranscript([draft]);

    expect(await screen.findByText('Reply ready for #payments')).toBeDefined();
    screen.getByText('Needs you');
    expect(
      await screen.findByText(
        'Robin Vale: Does anyone know why the refund job skipped last night?',
      ),
    ).toBeDefined();
    screen.getByText(draft.body);
    screen.getByRole('button', { name: 'Send' });
    screen.getByRole('button', { name: 'Edit' });
    screen.getByRole('button', { name: 'Discard' });
  });

  it('names the right that Slack misses, and keeps the reply for the person to send', async () => {
    client.slackPostReply.mockRejectedValueOnce(
      new CommandError({
        kind: 'auth',
        message: 'missing_scope: chat:write',
        cause: null,
        failure: null,
      }),
    );
    renderTranscript([draft]);
    fireEvent.click(await screen.findByRole('button', { name: 'Send' }));

    await screen.findByText('Slack asks for one more right: chat:write');
    screen.getByText('This token can only read, so nothing was sent.');
    fireEvent.click(screen.getByRole('button', { name: 'Let it reply' }));
    screen.getByRole('region', { name: 'Connect Slack' });
    screen.getByText('chat:write');
    expect(drafts.decideSlackDraft).not.toHaveBeenCalled();
    expect(client.slackPostReply).toHaveBeenCalledOnce();
  });

  it('sends the draft as-is and removes it from the session store', async () => {
    renderTranscript([draft]);
    await screen.findByText('Reply ready for #payments');

    await act(async () => {
      screen.getByRole('button', { name: 'Send' }).click();
    });

    await waitFor(() =>
      expect(client.slackPostReply).toHaveBeenCalledWith({
        workspaceId: WORKSPACE_ID,
        channelId: 'C1',
        threadTs: '111.1',
        text: draft.body,
      }),
    );
    expect(drafts.decideSlackDraft).toHaveBeenCalledWith({
      id: draft.id,
      status: 'sent',
      body: draft.body,
    });
    expect(useAppStore.getState().sessionSlackDrafts[SESSION_ID]).toEqual([]);
  });

  it('edits the body before sending', async () => {
    renderTranscript([draft]);
    await screen.findByText('Reply ready for #payments');

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Edit reply'), {
      target: { value: 'Fixed, redeployed at 01:00 Europe/Rome.' },
    });
    await act(async () => {
      screen.getByRole('button', { name: 'Send' }).click();
    });

    await waitFor(() =>
      expect(client.slackPostReply).toHaveBeenCalledWith(
        expect.objectContaining({ text: 'Fixed, redeployed at 01:00 Europe/Rome.' }),
      ),
    );
  });

  it('discards the draft without posting to Slack', async () => {
    renderTranscript([draft]);
    await screen.findByText('Reply ready for #payments');

    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));

    await waitFor(() =>
      expect(drafts.decideSlackDraft).toHaveBeenCalledWith({ id: draft.id, status: 'discarded' }),
    );
    expect(client.slackPostReply).not.toHaveBeenCalled();
    expect(useAppStore.getState().sessionSlackDrafts[SESSION_ID]).toEqual([]);
  });

  it('says why a reply did not go out and keeps the draft', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    client.slackPostReply.mockRejectedValueOnce(new Error('channel_not_found'));
    renderTranscript([draft]);
    await screen.findByText('Reply ready for #payments');

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't send the Slack reply", sessionId: SESSION_ID }),
      ),
    );
    expect(drafts.decideSlackDraft).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Send' }));
    await waitFor(() => expect(client.slackPostReply).toHaveBeenCalledTimes(2));
  });

  it('never posts a reply twice when only the draft failed to close', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    drafts.decideSlackDraft.mockRejectedValueOnce(new Error('database is locked'));
    renderTranscript([draft]);
    await screen.findByText('Reply ready for #payments');

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't mark the Slack reply as sent" }),
      ),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Mark as sent' }));

    await waitFor(() => expect(drafts.decideSlackDraft).toHaveBeenCalledTimes(2));
    expect(client.slackPostReply).toHaveBeenCalledTimes(1);
  });
});
