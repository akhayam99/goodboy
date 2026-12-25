// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

const { toastMock } = vi.hoisted(() => ({ toastMock: vi.fn() }));

vi.mock('../../../../shared/components/Toast', () => ({
  useToast: () => ({ showToast: toastMock }),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, aWorkspace, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import type { TranscriptItem } from '../../../chat/utils/transcript-items';
import { PermissionRequestCard } from './index';

const SESSION_ID = brandId<SessionId>({ value: 'sess' });
const AGENT_ID = brandId<AgentId>({ value: 'agent' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'ws-1' });

const allowAndContinueMock = vi.fn(async () => undefined);
const allowWithRuleMock = vi.fn(async () => null);
const resolveMock = vi.fn(async () => null);
const denyWithReasonMock = vi.fn(async () => undefined);
const reportErrorMock = vi.fn(async () => undefined);

let useAppStore: Awaited<ReturnType<typeof importStore>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type ItemOverrides = Partial<Extract<TranscriptItem, { kind: 'permission_request' }>>;

type ItemParams = {
  readonly over?: ItemOverrides;
};

const makeItem = ({ over = {} }: ItemParams = {}): Extract<
  TranscriptItem,
  { kind: 'permission_request' }
> => ({
  kind: 'permission_request',
  key: 'perm-tu-1',
  at: brandId<IsoDateTime>({ value: '2026-05-28T03:00:00Z' }),
  toolUseId: 'tu-1',
  toolName: 'Bash',
  runId: brandId<ProviderRunId>({ value: 'run-1' }),
  input: { command: 'pnpm test --filter ledger-core' },
  ...over,
});

beforeEach(async () => {
  await resetStoryStore();
  allowAndContinueMock.mockReset().mockResolvedValue(undefined);
  allowWithRuleMock.mockReset().mockResolvedValue(null);
  resolveMock.mockReset().mockResolvedValue(null);
  denyWithReasonMock.mockReset().mockResolvedValue(undefined);
  toastMock.mockReset();
  reportErrorMock.mockClear();
  useAppStore.setState({
    sessions: [aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID, permissionMode: 'default' })],
    workspaces: [aWorkspace({ id: WORKSPACE_ID, name: 'Harborline' })],
    sessionPhaseRuns: {
      [SESSION_ID]: [
        anAgent({ id: AGENT_ID, sessionId: SESSION_ID, kind: 'implementer', name: 'Fix rounding' }),
      ],
    },
    allowAndContinue: allowAndContinueMock,
    allowWithRule: allowWithRuleMock,
    resolvePermissionRequest: resolveMock,
    denyWithReason: denyWithReasonMock,
    reportError: reportErrorMock,
  });
});
afterEach(cleanup);

describe('PermissionRequestCard', () => {
  it('names the asking agent, the exact command and the mode that asked, with no clock', () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    expect(screen.getByText(/Implementer wants to run a command/)).toBeDefined();
    expect(screen.getByText('pnpm test --filter ledger-core')).toBeDefined();
    expect(screen.getByText(/is on/)).toBeDefined();
    expect(screen.queryByText(/blocked by/)).toBeNull();
    expect(screen.queryByText(/\d{2}:\d{2}/)).toBeNull();
  });

  it('renders no actions when sessionId is missing', () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={null} agentId={null} />);
    expect(screen.queryByRole('button', { name: 'Allow and continue' })).toBeNull();
  });

  it('always-allow button names the command prefix, not the whole tool', () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    expect(screen.getByRole('button', { name: 'Always allow "pnpm test"' })).toBeDefined();
  });

  it.each([false, true])(
    'keeps Allow away and says what to do when nothing exact can be allowed, docked %s',
    async (isDocked) => {
      useAppStore.setState({
        sessions: [aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID, permissionMode: 'plan' })],
      });
      render(
        <PermissionRequestCard
          item={makeItem({ over: { input: { command: 'rm build/*' } } })}
          sessionId={SESSION_ID}
          agentId={AGENT_ID}
          isDocked={isDocked}
        />,
      );
      expect(screen.queryByRole('button', { name: 'Allow and continue' })).toBeNull();
      expect(screen.queryAllByText(/Run it in the terminal/)).toHaveLength(1);
      expect(screen.queryAllByRole('button', { name: 'Deny' })).toHaveLength(1);
    },
  );

  it('offers no saved rule for a shell that can run anything, and still allows it once', () => {
    render(
      <PermissionRequestCard
        item={makeItem({ over: { input: { command: 'bash -c "rm build/*"' } } })}
        sessionId={SESSION_ID}
        agentId={AGENT_ID}
      />,
    );
    expect(screen.queryAllByRole('button', { name: 'Allow and continue' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /^Always allow/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'More permission actions' }));
    expect(screen.queryByText('Always allow "bash" everywhere')).toBeNull();
    expect(screen.queryAllByText('Never allow "bash" in this session')).toHaveLength(1);
  });

  it('always-allow button for a file edit names the workspace', () => {
    render(
      <PermissionRequestCard
        item={makeItem({ over: { toolName: 'Edit', input: { file_path: '/repo/src/refund.ts' } } })}
        sessionId={SESSION_ID}
        agentId={AGENT_ID}
      />,
    );
    expect(screen.getByRole('button', { name: 'Always allow edits in Harborline' })).toBeDefined();
  });

  it('allow and continue grants exactly that call and resumes the turn', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Allow and continue' }));
    });
    expect(allowAndContinueMock).toHaveBeenCalledWith(
      expect.objectContaining({ toolUseId: 'tu-1', toolName: 'Bash' }),
    );
  });

  it('always-allow writes a workspace-scoped command-prefix rule and resumes the blocked call', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Always allow "pnpm test"' }));
    });
    expect(allowWithRuleMock).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: 'workspace',
        toolUseId: 'tu-1',
        pattern: { tool: 'Bash', argsMatcher: 'pnpm test *' },
      }),
    );
    expect(resolveMock).not.toHaveBeenCalled();
  });

  it('deny answers this call only: no rule, no session ban, no toast', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Deny' }));
    });
    expect(denyWithReasonMock).toHaveBeenCalledWith(
      expect.objectContaining({ toolUseId: 'tu-1', reason: '' }),
    );
    expect(resolveMock).not.toHaveBeenCalled();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('the overflow menu offers the session-wide, everywhere, never and reasoned-deny escapes', () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    fireEvent.click(screen.getByRole('button', { name: 'More permission actions' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Allow all commands in this session',
      'Always allow "pnpm test" everywhere',
      'Never allow "pnpm test" in this session',
      'Deny and tell Implementer why…',
    ]);
    const menu = screen.getByRole('menu', { name: 'More permission actions' });
    expect(document.activeElement?.textContent).toBe('Allow all commands in this session');
    fireEvent.keyDown(menu, { key: 'End' });
    expect(document.activeElement?.textContent).toBe('Deny and tell Implementer why…');
  });

  it('never allow bans the named command prefix for the session, not the whole tool', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    fireEvent.click(screen.getByRole('button', { name: 'More permission actions' }));
    await act(async () => {
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Never allow "pnpm test" in this session' }),
      );
    });
    expect(resolveMock).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: 'deny',
        pattern: { tool: 'Bash', argsMatcher: 'pnpm test *' },
      }),
    );
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('allows all commands in this session from the overflow', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    fireEvent.click(screen.getByRole('button', { name: 'More permission actions' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Allow all commands in this session' }));
    });
    expect(allowWithRuleMock).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'session', pattern: { tool: 'Bash' } }),
    );
  });

  it('words a Grep ask as reads of its folder and stores a scoped read for the session', async () => {
    render(
      <PermissionRequestCard
        item={makeItem({
          over: {
            toolName: 'Grep',
            input: { pattern: 'refund', path: '/work/ledger-core/apps/billing' },
          },
        })}
        sessionId={SESSION_ID}
        agentId={AGENT_ID}
      />,
    );
    screen.getByRole('button', { name: 'Always allow reads in apps/billing' });
    fireEvent.click(screen.getByRole('button', { name: 'More permission actions' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Allow reads in apps/billing in this session',
      'Always allow reads in apps/billing everywhere',
      'Never allow reads in apps/billing in this session',
      'Deny and tell Implementer why…',
    ]);
    await act(async () => {
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Allow reads in apps/billing in this session' }),
      );
    });
    expect(allowWithRuleMock).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: 'session',
        pattern: { tool: 'Read', argsMatcher: '//work/ledger-core/apps/billing/**' },
      }),
    );
  });

  it('never says edits or commands on a read tool, and says edits only for an edit tool', () => {
    render(
      <PermissionRequestCard
        item={makeItem({ over: { toolName: 'Glob', input: { pattern: '*.ts' } } })}
        sessionId={SESSION_ID}
        agentId={AGENT_ID}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'More permission actions' }));
    const labels = screen.getAllByRole('menuitem').map((item) => item.textContent ?? '');
    expect(labels.slice(0, 3)).toEqual([
      'Allow reads in this session',
      'Always allow reads everywhere',
      'Never allow reads in this session',
    ]);
    expect(labels.join(' ')).not.toMatch(/edits|commands/);
  });

  it('writes the global prefix rule only after its popover confirm, anchored to the overflow', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    fireEvent.click(screen.getByRole('button', { name: 'More permission actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Always allow "pnpm test" everywhere' }));

    expect(allowWithRuleMock).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog', {
      name: 'Always allow "pnpm test" in every workspace?',
    });
    expect(screen.queryByRole('menu')).toBeNull();
    const confirm = within(dialog).getByRole('group');
    await act(async () => {
      fireEvent.click(within(confirm).getByRole('button', { name: 'Allow everywhere' }));
    });
    expect(allowWithRuleMock).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: 'global',
        pattern: { tool: 'Bash', argsMatcher: 'pnpm test *' },
      }),
    );
  });

  it('denies with a reason typed into the overflow', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    fireEvent.click(screen.getByRole('button', { name: 'More permission actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Deny and tell Implementer why…' }));
    fireEvent.change(screen.getByPlaceholderText("Say why, so it doesn't try again this way"), {
      target: { value: 'this touches production data' },
    });
    const dialog = screen.getByRole('dialog', { name: 'More permission actions' });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Deny' }));
    });
    expect(denyWithReasonMock).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'this touches production data' }),
    );
  });

  it('sends a file with the reason of a denial, and only that', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    fireEvent.click(screen.getByRole('button', { name: 'More permission actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Deny and tell Implementer why…' }));
    const field = screen.getByPlaceholderText("Say why, so it doesn't try again this way");
    fireEvent.change(field, { target: { value: 'use the schema in the chart' } });
    await act(async () => {
      fireEvent.paste(field, {
        clipboardData: {
          files: [new File(['id,total'], 'harborline-ledger.csv', { type: 'text/csv' })],
        },
      });
    });
    const dialog = screen.getByRole('dialog', { name: 'More permission actions' });
    await within(dialog).findByRole('button', { name: 'Remove harborline-ledger.csv' });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Deny' }));
    });
    await waitFor(() =>
      expect(denyWithReasonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          reason: 'use the schema in the chart',
          attachments: [expect.objectContaining({ fileName: 'harborline-ledger.csv' })],
        }),
      ),
    );
  });

  describe('in the dock', () => {
    const renderDocked = ({ isMessageTyped = false }: { readonly isMessageTyped?: boolean } = {}) =>
      render(
        <PermissionRequestCard
          item={makeItem()}
          sessionId={SESSION_ID}
          agentId={AGENT_ID}
          isDocked
          isMessageTyped={isMessageTyped}
          pager="1 of 2"
        />,
      );

    const settle = () => {
      act(() => {
        vi.advanceTimersByTime(401);
      });
    };

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: false });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('names the asker and the pager, with one filled button on the right', () => {
      renderDocked();
      screen.getByText('Implementer wants to run a command');
      screen.getByText('1 of 2');
      expect(screen.getByRole('button', { name: 'Allow and continue' }).dataset.variant).toBe(
        'primary',
      );
      expect(screen.getByRole('button', { name: 'Deny' }).dataset.variant).toBe('ghost-danger');
      expect(screen.queryByText(/is on$/)).toBeNull();
    });

    it('shows the buttons disabled in the first 400ms after the ask changes, then allows', async () => {
      renderDocked();
      expect(
        screen.getByRole('button', { name: 'Allow and continue' }).hasAttribute('disabled'),
      ).toBe(true);
      settle();
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Allow and continue' }));
      });
      expect(allowAndContinueMock).toHaveBeenCalledTimes(1);
    });

    it('always allows, denies and denies with a reason through the same store paths', async () => {
      renderDocked();
      settle();
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /^Always allow/ }));
      });
      expect(allowWithRuleMock).toHaveBeenCalledWith(
        expect.objectContaining({ scope: 'workspace', agentId: AGENT_ID }),
      );
      cleanup();
      renderDocked();
      settle();
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Deny' }));
      });
      expect(denyWithReasonMock).toHaveBeenCalledWith(expect.objectContaining({ reason: '' }));
    });

    it('says the message denies before it is sent, and keeps Allow quiet', () => {
      renderDocked({ isMessageTyped: true });
      screen.getByText('Your message will deny this, with your text as the reason.');
      expect(screen.getByRole('button', { name: 'Allow and continue' }).dataset.variant).toBe(
        'quiet',
      );
      expect(screen.queryByRole('button', { name: 'Deny' })).toBeNull();
    });
  });

  it('reports a failed answer to the log and keeps the card open', async () => {
    allowAndContinueMock.mockRejectedValueOnce(new Error('database is locked'));
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Allow and continue' }));
    });
    expect(reportErrorMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't answer the Bash request" }),
    );
    expect(screen.getByRole('button', { name: 'Allow and continue' })).toBeDefined();
  });

  it('shows the pressed button as pending at once, disables the rest and ignores a second click', async () => {
    let finish: () => void = () => undefined;
    allowAndContinueMock.mockImplementationOnce(
      () =>
        new Promise<undefined>((done) => {
          finish = () => done(undefined);
        }),
    );
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    const allow = screen.getByRole('button', { name: 'Allow and continue' });
    await act(async () => {
      fireEvent.click(allow);
      fireEvent.click(allow);
    });
    expect(allow.getAttribute('aria-busy')).toBe('true');
    expect(
      screen.getByRole('button', { name: 'Always allow "pnpm test"' }).hasAttribute('disabled'),
    ).toBe(true);
    expect(screen.getByRole('button', { name: 'Deny' }).hasAttribute('disabled')).toBe(true);
    expect(allowAndContinueMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish();
    });
  });

  it('collapses to a quiet line naming what was allowed once the answer lands', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Allow and continue' }));
    });
    screen.getByText('Allowed: pnpm test --filter ledger-core');
    expect(screen.queryByRole('button', { name: 'Allow and continue' })).toBeNull();
  });

  it('lets you retry after a failed answer', async () => {
    allowAndContinueMock.mockRejectedValueOnce(new Error('database is locked'));
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Allow and continue' }));
    });
    const retry = screen.getByRole('button', { name: 'Allow and continue' });
    expect(retry.getAttribute('aria-busy')).toBeNull();
    await act(async () => {
      fireEvent.click(retry);
    });
    expect(allowAndContinueMock).toHaveBeenCalledTimes(2);
    screen.getByText('Allowed: pnpm test --filter ledger-core');
  });

  it('names a file edit by its path and clips a long command to one line', async () => {
    render(
      <PermissionRequestCard
        item={makeItem({
          over: { toolName: 'Edit', input: { file_path: '/repo/src/refund.ts' } },
        })}
        sessionId={SESSION_ID}
        agentId={AGENT_ID}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Allow and continue' }));
    });
    screen.getByText('Allowed: /repo/src/refund.ts');
    cleanup();
    const long = `gh api graphql -f query='${'x'.repeat(120)}'\nsecond line`;
    render(
      <PermissionRequestCard
        item={makeItem({ over: { input: { command: long } } })}
        sessionId={SESSION_ID}
        agentId={AGENT_ID}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Allow and continue' }));
    });
    const line = screen.getByText(/^Allowed: gh api graphql/);
    expect(line.textContent?.endsWith('…')).toBe(true);
    expect(line.textContent).not.toContain('\n');
  });
});
