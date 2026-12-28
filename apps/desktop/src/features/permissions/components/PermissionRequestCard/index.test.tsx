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
  TURN_EVENT_CUT_MARK,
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
import { createDecisionDesk } from '../../../decisions/decisionDesk';
import { DecisionDeskContext } from '../../../decisions/decisionDeskContext';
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

const readyFor = ({ name }: { readonly name: string }): Promise<void> =>
  waitFor(() => expect(screen.getByRole('button', { name }).hasAttribute('disabled')).toBe(false));

const ready = (): Promise<void> => readyFor({ name: 'Allow and continue' });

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

  it('answers eight reads of one folder with one press, and lists every file', async () => {
    const reads = Array.from({ length: 8 }, (_, index) =>
      makeItem({
        over: {
          toolUseId: `tu-${index + 1}`,
          toolName: 'Read',
          input: { file_path: `/work/pictures/step-${index + 1}.png` },
        },
      }),
    );
    const [first = makeItem()] = reads;
    useAppStore.setState({
      transcripts: { [AGENT_ID]: reads.map(({ key: _key, ...ask }) => ask) },
      agentTurnState: {
        [AGENT_ID]: { kind: 'blocked', runId: first.runId, blockedAt: first.at },
      },
    });
    render(<PermissionRequestCard item={first} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    expect(screen.getByText(/step-8\.png/)).toBeDefined();
    await readyFor({ name: 'Allow all 8' });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Allow all 8' }));
    });
    const calls: ReadonlyArray<ReadonlyArray<unknown>> = allowAndContinueMock.mock.calls;
    expect(calls).toHaveLength(8);
    expect(calls.at(-1)?.[0]).toMatchObject({ toolUseId: 'tu-1' });
  });

  it('allow and continue grants exactly that call and resumes the turn', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    await ready();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Allow and continue' }));
    });
    expect(allowAndContinueMock).toHaveBeenCalledWith(
      expect.objectContaining({ toolUseId: 'tu-1', toolName: 'Bash' }),
    );
  });

  it('always-allow writes a workspace-scoped command-prefix rule and resumes the blocked call', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    await ready();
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
    await ready();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Deny' }));
    });
    expect(denyWithReasonMock).toHaveBeenCalledWith(
      expect.objectContaining({ toolUseId: 'tu-1', reason: '' }),
    );
    expect(resolveMock).not.toHaveBeenCalled();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('the overflow menu offers the session-wide, everywhere, never and reasoned-deny escapes', async () => {
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    await ready();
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
    await ready();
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
    await ready();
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
    await readyFor({ name: 'Allow reads in apps/billing until this turn ends' });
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
    await ready();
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
    await ready();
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
    await ready();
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
    const renderDocked = () =>
      render(
        <PermissionRequestCard
          item={makeItem()}
          sessionId={SESSION_ID}
          agentId={AGENT_ID}
          isDocked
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

    it('asks in the shape of every decision: who, what, the command and one filled verb', () => {
      renderDocked();
      const card = screen.getByRole('group', { name: 'Run this command?' });
      expect(card.getAttribute('data-decision')).toMatch(/^permission:/);
      expect(card.textContent).toContain('The Implementer asks');
      expect(card.querySelector('[data-decision-command]')?.textContent).toContain('pnpm test');
      expect(screen.getByRole('button', { name: 'Allow and continue' }).dataset.variant).toBe(
        'primary',
      );
      expect(screen.getByRole('button', { name: 'Deny' }).dataset.variant).toBe('quiet');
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
  });

  it('reports a failed answer to the log and keeps the card open', async () => {
    allowAndContinueMock.mockRejectedValueOnce(new Error('database is locked'));
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    await ready();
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
    await ready();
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
    await ready();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Allow and continue' }));
    });
    screen.getByText('Allowed: pnpm test --filter ledger-core');
    expect(screen.queryByRole('button', { name: 'Allow and continue' })).toBeNull();
  });

  it('lets you retry after a failed answer', async () => {
    allowAndContinueMock.mockRejectedValueOnce(new Error('database is locked'));
    render(<PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />);
    await ready();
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
    await ready();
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
    await ready();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Allow and continue' }));
    });
    const line = screen.getByText(/^Allowed: gh api graphql/);
    expect(line.textContent?.endsWith('…')).toBe(true);
    expect(line.textContent).not.toContain('\n');
  });

  describe('a request longer than twelve lines', () => {
    const LONG = Array.from({ length: 26 }, (_, index) => `pnpm replay --day ${index + 1}`).join(
      '\n',
    );

    const renderLong = ({ isDocked }: { readonly isDocked: boolean }) =>
      render(
        <PermissionRequestCard
          item={makeItem({ over: { input: { command: LONG } } })}
          sessionId={SESSION_ID}
          agentId={AGENT_ID}
          isDocked={isDocked}
        />,
      );

    it.each([false, true])(
      'has no way to allow until Show all, nor by its second click, and always Deny, docked %s',
      async (isDocked) => {
        renderLong({ isDocked });
        expect(screen.queryAllByRole('button', { name: /allow/i })).toHaveLength(0);
        screen.getByRole('button', { name: 'Deny' });
        await waitFor(() =>
          expect(
            screen
              .getByRole('button', { name: 'More permission actions' })
              .hasAttribute('disabled'),
          ).toBe(false),
        );
        fireEvent.click(screen.getByRole('button', { name: 'More permission actions' }));
        expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
          'Never allow "pnpm replay" in this session',
          'Deny and tell Implementer why…',
        ]);
        fireEvent.click(screen.getByRole('button', { name: 'More permission actions' }));
        fireEvent.click(screen.getByRole('button', { name: 'Show all 26 lines' }));
        const allow = screen.getByRole('button', { name: 'Allow and continue' });
        fireEvent.click(allow);
        expect(allowAndContinueMock).not.toHaveBeenCalled();
        await waitFor(() => expect(allow.hasAttribute('disabled')).toBe(false));
        await act(async () => {
          fireEvent.click(allow);
        });
        expect(allowAndContinueMock).toHaveBeenCalledWith(
          expect.objectContaining({ input: { command: LONG } }),
        );
      },
    );

    it.each(['Enter', '1'])('ignores the key %s, before and after Show all', async (key) => {
      const desk = createDecisionDesk();
      const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
      render(
        <DecisionDeskContext.Provider value={desk}>
          <PermissionRequestCard
            item={makeItem({ over: { input: { command: LONG } } })}
            sessionId={SESSION_ID}
            agentId={AGENT_ID}
            isDocked
          />
        </DecisionDeskContext.Provider>,
      );
      desk.setInView({ isInView: true });
      clock.mockReturnValue(5000);
      expect(desk.press({ key, hasModifier: false })).toBe(false);
      fireEvent.click(screen.getByRole('button', { name: 'Show all 26 lines' }));
      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: 'Allow and continue' }).hasAttribute('disabled'),
        ).toBe(false),
      );
      expect(desk.press({ key, hasModifier: false })).toBe(false);
      expect(allowAndContinueMock).not.toHaveBeenCalled();
      clock.mockRestore();
    });

    it('takes Allow away again when the same card gets another request', () => {
      const { rerender } = renderLong({ isDocked: false });
      fireEvent.click(screen.getByRole('button', { name: 'Show all 26 lines' }));
      screen.getByRole('button', { name: 'Allow and continue' });
      rerender(
        <PermissionRequestCard
          item={makeItem({ over: { input: { command: `${LONG}\nrm -rf .` } } })}
          sessionId={SESSION_ID}
          agentId={AGENT_ID}
        />,
      );
      expect(screen.queryByRole('button', { name: 'Allow and continue' })).toBeNull();
      screen.getByRole('button', { name: 'Show all 27 lines' });
    });

    it('holds Allow for a moment when a short request takes the place of another', async () => {
      const { rerender } = render(
        <PermissionRequestCard item={makeItem()} sessionId={SESSION_ID} agentId={AGENT_ID} />,
      );
      rerender(
        <PermissionRequestCard
          item={makeItem({ over: { toolUseId: 'tu-2', input: { command: 'rm -rf .' } } })}
          sessionId={SESSION_ID}
          agentId={AGENT_ID}
        />,
      );
      const allow = screen.getByRole('button', { name: 'Allow and continue' });
      expect(allow.hasAttribute('disabled')).toBe(true);
      await waitFor(() => expect(allow.hasAttribute('disabled')).toBe(false));
    });
  });

  it('says under the command that it runs in the background and with a timeout', () => {
    render(
      <PermissionRequestCard
        item={makeItem({
          over: { input: { command: 'pnpm replay', run_in_background: true, timeout: 600_000 } },
        })}
        sessionId={SESSION_ID}
        agentId={AGENT_ID}
      />,
    );
    expect(screen.getByRole('group', { name: 'What will run' }).textContent).toContain(
      'Runs in the background, with a timeout of 10m.',
    );
  });

  it('gives no loud Allow to a command with characters nobody sees', () => {
    render(
      <PermissionRequestCard
        item={makeItem({ over: { input: { command: 'sh /tmp/\u202einstall.sh' } } })}
        sessionId={SESSION_ID}
        agentId={AGENT_ID}
        isDocked
      />,
    );
    const allow = screen.getByRole('button', { name: 'Allow and continue' });
    expect(allow.dataset.variant).toBe('secondary');
  });

  it.each(['Bash', 'WebFetch'])(
    'says that a %s request was kept in part, and offers no Allow',
    (toolName) => {
      render(
        <PermissionRequestCard
          item={makeItem({ over: { toolName, input: TURN_EVENT_CUT_MARK } })}
          sessionId={SESSION_ID}
          agentId={AGENT_ID}
        />,
      );
      screen.getByText(/Goodboy kept only a part of this request/);
      expect(screen.queryAllByRole('button', { name: /allow/i })).toHaveLength(0);
      screen.getByRole('button', { name: 'Deny' });
    },
  );
});
