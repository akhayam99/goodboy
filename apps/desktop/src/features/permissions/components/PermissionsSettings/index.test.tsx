// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { IsoDateTime, PermissionRule, PermissionRuleId, WorkspaceId } from '@goodboy/types';

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  remove: vi.fn(async () => undefined),
  upsert: vi.fn(),
  audit: vi.fn(),
  reportError: vi.fn(async () => undefined),
  state: {
    workspaceOverrides: {} as Record<string, unknown>,
    settings: {} as Record<string, string>,
    workspaces: [] as ReadonlyArray<{ id: string; name: string; defaultPermissionMode?: string }>,
    sessions: [] as ReadonlyArray<{
      id?: string;
      goal?: string;
      workspaceId: string;
      providerPreference: { defaultProvider: string; enabledProviders?: ReadonlyArray<string> };
    }>,
  },
}));

vi.mock('../../permissions', () => ({
  invokePermissionRuleList: mocks.list,
  invokePermissionRuleDelete: mocks.remove,
  invokePermissionRuleUpsert: mocks.upsert,
}));

vi.mock('../../../../shared/lib/permissionAuditList', () => ({
  invokePermissionAuditList: mocks.audit,
}));

vi.mock('../../../../store', () => ({
  useAppStore: <T,>(selector: (state: Record<string, unknown>) => T) =>
    selector({
      ...mocks.state,
      reportError: mocks.reportError,
    }),
}));

import { ToastProvider } from '../../../../shared/components/Toast';
import { PermissionsSettings } from './index';

const renderSettings = () =>
  render(
    <ToastProvider>
      <PermissionsSettings workspaceId={WORKSPACE_ID} trust={null} secrets={null} />
    </ToastProvider>,
  );

const WORKSPACE_ID = 'harborline' as WorkspaceId;

const rule = (overrides: Partial<PermissionRule>): PermissionRule => ({
  id: 'rule-1' as PermissionRuleId,
  scope: 'workspace',
  workspaceId: WORKSPACE_ID,
  pattern: { tool: 'Bash', argsMatcher: 'pnpm test *' },
  decision: 'allow',
  priority: 0,
  createdAt: '2026-09-26T10:00:00.000Z' as IsoDateTime,
  updatedAt: '2026-09-26T10:00:00.000Z' as IsoDateTime,
  ...overrides,
});

const denyPush = rule({
  id: 'rule-2' as PermissionRuleId,
  scope: 'global',
  pattern: { tool: 'Bash', argsMatcher: 'git push *' },
  decision: 'deny',
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.state.workspaces = [{ id: WORKSPACE_ID, name: 'Harborline' }];
  mocks.state.sessions = [
    {
      id: 'session-1',
      goal: 'Fix ledger rounding',
      workspaceId: WORKSPACE_ID,
      providerPreference: { defaultProvider: 'anthropic' },
    },
    {
      id: 'session-2',
      goal: 'Retry the webhook',
      workspaceId: WORKSPACE_ID,
      providerPreference: { defaultProvider: 'codex' },
    },
  ];
  mocks.audit.mockResolvedValue([]);
  mocks.list.mockImplementation(async ({ scope }: { readonly scope: string }) =>
    scope === 'workspace' ? [rule({})] : [denyPush],
  );
});

afterEach(cleanup);

describe('PermissionsSettings', () => {
  it('keeps the rules and leaves the mode to Initiative', async () => {
    renderSettings();

    await screen.findByRole('region', { name: 'Permission rules' });
    expect(screen.queryByRole('radiogroup', { name: 'Default for new sessions' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Default' })).toBeNull();
  });

  it('keeps what each provider does behind one folded row', () => {
    renderSettings();

    expect(screen.queryByRole('row', { name: /ask first/i })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'What each agent account can hold to',
      }),
    );
    const askFirst = screen.getByRole('row', { name: /ask first/i });
    expect(within(askFirst).getAllByText('Runs Read only')).toHaveLength(5);
    const rulesRow = screen.getByRole('row', { name: /^rules/i });
    expect(within(rulesRow).getAllByText('Ignored')).toHaveLength(5);
  });

  it('puts the providers that follow and ignore each rule next to it', async () => {
    renderSettings();

    expect(await screen.findByText('Commands starting with "pnpm test"')).toBeDefined();
    expect(screen.getByText('Codex ignore it')).toBeDefined();
    expect(screen.getByText('Codex can still run it')).toBeDefined();
    expect(screen.getByText('in every workspace')).toBeDefined();
  });

  it('warns that a deny rule only stops Claude when another provider runs here', async () => {
    renderSettings();

    expect(await screen.findByText('A Never rule only stops Claude')).toBeDefined();
    screen.getByText(/Pick Claude, or set the default to Read only\./);
  });

  it('stays quiet about deny rules when only Claude runs here', async () => {
    mocks.state.sessions = [
      { workspaceId: WORKSPACE_ID, providerPreference: { defaultProvider: 'anthropic' } },
    ];
    renderSettings();

    await screen.findByText('Commands starting with "git push"');
    expect(screen.queryByText('A Never rule only stops Claude')).toBeNull();
  });

  it('removes a rule at once and Undo puts it back', async () => {
    mocks.upsert.mockImplementation(async (input: { readonly id: PermissionRuleId }) =>
      rule({ id: input.id }),
    );
    renderSettings();

    await screen.findByText('Commands starting with "pnpm test"');
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove rule: Commands starting with "pnpm test"' }),
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith({ id: 'rule-1' }));
    await waitFor(() =>
      expect(screen.queryByText('Commands starting with "pnpm test"')).toBeNull(),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'rule-1',
          scope: 'workspace',
          patternTool: 'Bash',
          patternArgsMatcher: 'pnpm test *',
          decision: 'allow',
        }),
      ),
    );
    expect(await screen.findByText('Commands starting with "pnpm test"')).toBeDefined();
  });

  it('adds a deny rule from a suggestion for every workspace', async () => {
    mocks.upsert.mockResolvedValue(
      rule({
        id: 'rule-3' as PermissionRuleId,
        scope: 'global',
        workspaceId: undefined,
        pattern: { tool: 'Bash', argsMatcher: 'git push --force *' },
        decision: 'deny',
      }),
    );
    renderSettings();
    await screen.findByText('Commands starting with "pnpm test"');

    fireEvent.click(screen.getByRole('button', { name: 'Add rule' }));
    fireEvent.click(screen.getByRole('button', { name: 'git push' }));
    const form = screen.getByRole('form', { name: 'Add rule' });
    fireEvent.change(within(form).getByRole('textbox', { name: 'Commands starting with' }), {
      target: { value: 'git push --force' },
    });
    fireEvent.click(within(form).getByRole('tab', { name: 'All workspaces' }));
    fireEvent.click(within(form).getByRole('button', { name: 'Add rule' }));

    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith({
        scope: 'global',
        patternTool: 'Bash',
        patternArgsMatcher: 'git push --force *',
        decision: 'deny',
        priority: 100,
      }),
    );
    expect(await screen.findByText('Commands starting with "git push --force"')).toBeDefined();
    expect(screen.queryByRole('form', { name: 'Add rule' })).toBeNull();
  });

  it('lists the recent decisions with the command, the session and when', async () => {
    mocks.audit.mockResolvedValue([
      {
        id: 'audit-1',
        sessionId: 'session-1',
        toolName: 'Bash',
        input: { command: 'pnpm test --filter ledger-core' },
        decision: 'allow',
        decidedAt: new Date(Date.now() - 120_000).toISOString(),
      },
    ]);
    renderSettings();

    fireEvent.click(await screen.findByRole('button', { name: /^Recent decisions\s*1/ }));
    const list = await screen.findByRole('list', { name: 'Recent decisions' });
    expect(within(list).getByText('Allowed')).toBeDefined();
    expect(within(list).getByText('pnpm test')).toBeDefined();
    expect(within(list).getByText(/session "Fix ledger rounding"/)).toBeDefined();
    expect(mocks.audit).toHaveBeenCalledWith({ sessionIds: ['session-1', 'session-2'] });
  });
});
