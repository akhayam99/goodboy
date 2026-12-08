// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { IntegrationCredentialId, SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import type { SlackConfigUpdate } from '../../../store/slices/integrations/updateSlackConfig';

type SlackSaveParams = {
  readonly workspaceId: WorkspaceId;
  readonly update: SlackConfigUpdate;
};

const { state } = vi.hoisted(() => ({
  state: {
    workspaceIntegrations: {} as Record<string, ReadonlyArray<unknown>>,
    integrationKeyChecks: {},
    connectSlack: vi.fn(async () => undefined),
    disconnectIntegration: vi.fn(async () => undefined),
    refreshSlackChannels: vi.fn(async () => undefined),
    updateSlackConfig: vi.fn(async (_params: SlackSaveParams) => undefined),
    reportError: vi.fn(async () => undefined),
    slackChannels: {} as Record<string, { readonly channels: ReadonlyArray<unknown> }>,
    forgetIntegrationCredential: vi.fn(async () => undefined),
    integrationCredentials: [] as ReadonlyArray<unknown>,
    integrationCredentialUsage: {} as Record<string, number>,
  },
}));

vi.mock('../../../store', () => ({
  EMPTY_ARRAY: Object.freeze([]),
  useAppStore: <T,>(selector: (s: typeof state) => T) => selector(state),
}));

const { openUrl } = vi.hoisted(() => ({ openUrl: vi.fn(async () => undefined) }));

vi.mock('../../../shared/lib/editor', () => ({ openUrl }));

const WS_ID = 'ws-1' as WorkspaceId;

const slackIntegration: SlackIntegrationBinding = {
  id: 'wi-1' as never,
  workspaceId: WS_ID,
  projectId: null,
  provider: 'slack',
  credentialId: 'cred-1' as IntegrationCredentialId,
  config: {
    teamId: 'T01',
    teamName: 'Acme',
    userId: 'U09',
    userName: 'goodboy',
    followedChannels: [],
    hasSelectedChannels: true,
    includePrivate: false,
    agentPolicy: {
      readFollowed: 'allow',
      readOthers: 'off',
      reply: 'ask',
      react: 'allow',
    },
    signature: { agents: true, own: false, text: 'Written with Goodboy' },
  },
  createdAt: '2026-01-01T00:00:00.000Z' as never,
  updatedAt: '2026-01-01T00:00:00.000Z' as never,
};

beforeEach(() => {
  state.workspaceIntegrations = {};
  state.connectSlack = vi.fn(async () => undefined);
  state.disconnectIntegration = vi.fn(async () => undefined);
  state.refreshSlackChannels = vi.fn(async () => undefined);
  state.updateSlackConfig = vi.fn(async (_params: SlackSaveParams) => undefined);
  state.slackChannels = {};
  state.forgetIntegrationCredential = vi.fn(async () => undefined);
  state.integrationCredentials = [];
  state.integrationCredentialUsage = {};
  openUrl.mockClear();
});
afterEach(cleanup);

import { ToolOwnSections } from '../../connections/components/IntegrationDetail/ToolOwnSections';
import { SlackFormBody } from './SlackFormBody';
import { buildSlackManifestUrl, SLACK_USER_SCOPES } from './slackAppManifest';

describe('SlackFormBody', () => {
  it('walks the setup one step at a time before the token field', () => {
    render(<SlackFormBody workspaceId={WS_ID} />);

    const firstStep = screen.getByRole('button', { name: /open Slack with the scopes filled in/i });
    const field = screen.getByLabelText(/user token/i);

    expect(firstStep.compareDocumentPosition(field)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getByText('Step 1 of 3')).toBeDefined();
    expect(screen.queryByText(/Copy the User OAuth Token/i)).toBeNull();
    expect(screen.queryByRole('link', { name: /create a Slack app/i })).toBeNull();
  });

  it('opens Slack through the app rather than a raw anchor', () => {
    render(<SlackFormBody workspaceId={WS_ID} />);
    fireEvent.click(screen.getByRole('button', { name: /open Slack with the scopes filled in/i }));
    expect(openUrl).toHaveBeenCalledWith(buildSlackManifestUrl({ userScopes: SLACK_USER_SCOPES }));
  });

  it('keeps Connect disabled until a token is pasted', () => {
    render(<SlackFormBody workspaceId={WS_ID} />);
    const connect = screen.getByRole('button', { name: /^connect$/i }) as HTMLButtonElement;
    expect(connect.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/user token/i), { target: { value: ' xoxp-secret ' } });
    expect(connect.disabled).toBe(false);
  });

  it('trims the pasted token before connecting', async () => {
    const onConnected = vi.fn();
    render(<SlackFormBody workspaceId={WS_ID} onConnected={onConnected} />);
    fireEvent.change(screen.getByLabelText(/user token/i), { target: { value: ' xoxp-secret ' } });
    fireEvent.click(screen.getByRole('button', { name: /^connect$/i }));
    await waitFor(() =>
      expect(state.connectSlack).toHaveBeenCalledWith({
        workspaceId: WS_ID,
        userToken: 'xoxp-secret',
        credentialId: null,
      }),
    );
    await waitFor(() => expect(onConnected).toHaveBeenCalledOnce());
  });

  it('keeps the scope list behind a quiet disclosure and names every scope there', () => {
    render(<SlackFormBody workspaceId={WS_ID} />);
    expect(screen.queryByText('channels:read')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /scopes needed/i }));
    expect(screen.getByText('channels:read')).toBeDefined();
    expect(screen.getByText('channels:history')).toBeDefined();
    expect(screen.getByText('users:read')).toBeDefined();
    expect(screen.getByText('chat:write')).toBeDefined();
    expect(screen.getByText('reactions:write')).toBeDefined();
    expect(screen.queryByText(/never leaving this machine/i)).toBeNull();
  });

  it('promises the channels you are in and says replies go out under your name', () => {
    render(<SlackFormBody workspaceId={WS_ID} />);
    fireEvent.click(screen.getByRole('button', { name: /scopes needed/i }));
    expect(screen.getByText(/reads the public channels you joined/i)).toBeDefined();
    expect(screen.getByText(/go out as you/i)).toBeDefined();
    expect(screen.queryByText(/the bot has joined/i)).toBeNull();
    expect(screen.queryByText(/Public channels only/i)).toBeNull();
  });

  it('rejects a pasted bot token before calling connectSlack', async () => {
    const onConnected = vi.fn();
    render(<SlackFormBody workspaceId={WS_ID} onConnected={onConnected} />);
    fireEvent.change(screen.getByLabelText(/user token/i), { target: { value: 'xoxb-bad' } });
    fireEvent.click(screen.getByRole('button', { name: /^connect$/i }));
    expect(await screen.findByText(/that is a bot token/i)).toBeDefined();
    expect(state.connectSlack).not.toHaveBeenCalled();
    expect(onConnected).not.toHaveBeenCalled();
  });

  it('shows the failure and skips onConnected when the probe is rejected', async () => {
    const onConnected = vi.fn();
    state.connectSlack = vi.fn(async () => {
      throw new Error('slack rejected the token');
    });
    render(<SlackFormBody workspaceId={WS_ID} onConnected={onConnected} />);
    fireEvent.change(screen.getByLabelText(/user token/i), { target: { value: 'xoxp-bad' } });
    fireEvent.click(screen.getByRole('button', { name: /^connect$/i }));
    expect(await screen.findByText(/slack rejected the token/i)).toBeDefined();
    expect(onConnected).not.toHaveBeenCalled();
  });

  describe('when Slack is already connected', () => {
    beforeEach(() => {
      state.workspaceIntegrations = { [WS_ID]: [slackIntegration] };
    });

    it('names the person the token belongs to, never a bot', () => {
      render(<SlackFormBody workspaceId={WS_ID} />);
      expect(screen.getByText(/Connected as goodboy/i)).toBeDefined();
      expect(screen.getByText('Acme')).toBeDefined();
      expect(screen.queryByText(/bot user/i)).toBeNull();
      expect(screen.queryByRole('button', { name: /^connect$/i })).toBeNull();
    });

    it('arms the disconnect confirm instead of disconnecting immediately', () => {
      render(<SlackFormBody workspaceId={WS_ID} />);
      fireEvent.click(screen.getByRole('button', { name: /disconnect slack/i }));
      expect(screen.getByText(/Disconnect Slack\?/i)).toBeDefined();
      expect(state.disconnectIntegration).not.toHaveBeenCalled();
    });

    it('persists a followed channel and exposes the agent defaults', () => {
      state.slackChannels = {
        [WS_ID]: {
          channels: [
            {
              id: 'C1',
              name: 'payments',
              isMember: true,
              topic: null,
              memberCount: 8,
            },
          ],
        },
      };
      render(<ToolOwnSections workspaceId={WS_ID} binding={slackIntegration} />);

      fireEvent.click(screen.getByRole('checkbox', { name: /payments/i }));

      expect(state.updateSlackConfig).toHaveBeenCalledWith({
        workspaceId: WS_ID,
        update: expect.any(Function),
      });
      const [call] = state.updateSlackConfig.mock.calls;
      expect(call?.[0]?.update({ config: slackIntegration.config })).toMatchObject({
        followedChannels: [{ id: 'C1', name: 'payments' }],
        hasSelectedChannels: true,
      });
      expect(screen.getAllByRole('tab', { name: 'Ask first' })).toHaveLength(2);
      screen.getByDisplayValue('Written with Goodboy');
    });

    it('says a Slack setting did not save, keeps the old value and saves it again on Retry', async () => {
      state.updateSlackConfig = vi
        .fn<(params: SlackSaveParams) => Promise<undefined>>()
        .mockRejectedValueOnce(new Error('database is locked'))
        .mockResolvedValue(undefined);
      render(<ToolOwnSections workspaceId={WS_ID} binding={slackIntegration} />);

      fireEvent.click(screen.getByRole('switch', { name: /private channels/i }));

      const alert = await screen.findByRole('alert');
      within(alert).getByText('database is locked');
      expect(
        screen.getByRole('switch', { name: /private channels/i }).getAttribute('aria-checked'),
      ).toBe('false');
      fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));

      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      expect(state.updateSlackConfig).toHaveBeenCalledTimes(2);
      const retried = state.updateSlackConfig.mock.calls[1]?.[0];
      expect(retried?.update({ config: slackIntegration.config }).includePrivate).toBe(true);
    });

    it('disconnects Slack for the workspace once the confirm is confirmed', async () => {
      render(<SlackFormBody workspaceId={WS_ID} />);
      fireEvent.click(screen.getByRole('button', { name: /disconnect slack/i }));
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: /^disconnect slack$/i }),
      );
      await waitFor(() =>
        expect(state.disconnectIntegration).toHaveBeenCalledWith({
          workspaceId: WS_ID,
          provider: 'slack',
        }),
      );
    });
  });
});
