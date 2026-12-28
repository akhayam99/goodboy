// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnState,
} from '@goodboy/types';
import {
  registerAutoChildTurnPort,
  type AutoChildTurnPort,
} from '../../../../features/auto/autoChildTurnPort';
import type { SendTurnInput } from '../../../slices/turn/types';
import { routeAutoChildTurn } from './routeAutoChildTurn';

type ChildState = ReturnType<Parameters<typeof routeAutoChildTurn>[0]['get']>;

type AgentRow = ChildState['sessionPhaseRuns'][SessionId][number];

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const AUTO_AGENT = brandId<AgentId>({ value: 'agent-auto' });
const CHILD_AGENT = brandId<AgentId>({ value: 'agent-scout' });
const PLAIN_PARENT = brandId<AgentId>({ value: 'agent-planner' });
const PLAIN_CHILD = brandId<AgentId>({ value: 'agent-reviewer' });

const ROWS: ReadonlyArray<AgentRow> = [
  { id: AUTO_AGENT, kind: 'auto', name: 'Auto', parentAgentId: undefined },
  { id: CHILD_AGENT, kind: 'scout', name: 'Scout', parentAgentId: AUTO_AGENT },
  { id: PLAIN_PARENT, kind: 'planner', name: 'Planner', parentAgentId: undefined },
  { id: PLAIN_CHILD, kind: 'reviewer', name: 'Reviewer', parentAgentId: PLAIN_PARENT },
];

const RUNNING: TurnState = {
  kind: 'running',
  runId: brandId<ProviderRunId>({ value: 'run-scout' }),
  startedAt: brandId<IsoDateTime>({ value: '2026-11-08T10:00:00.000Z' }),
};

type HarnessParams = {
  readonly isChildRunning?: boolean;
};

const harness = ({ isChildRunning = false }: HarnessParams = {}) => {
  const reportError = vi.fn<ChildState['reportError']>(async () => undefined);
  const appendTurnEvent = vi.fn();
  const attachMount = vi.fn<ChildState['attachMount']>(async () => undefined);
  const state: ChildState = {
    attachMount,
    sessionPhaseRuns: { [SESSION]: ROWS },
    agentTurnState: isChildRunning ? { [CHILD_AGENT]: RUNNING } : {},
    reportError,
    appendTurnEvent,
  };
  return { reportError, appendTurnEvent, attachMount, get: () => state };
};

type InputParams = {
  readonly agentId: AgentId;
  readonly origin?: SendTurnInput['origin'];
  readonly deliveryId?: string;
  readonly onStarted?: () => void;
  readonly attachments?: SendTurnInput['attachments'];
};

const SCREENSHOT = {
  id: 'attachment-ledger',
  fileName: 'ledger-core.png',
  mimeType: 'image/png',
  dataBase64: 'iVBORw0KGgo=',
};

const inputOf = ({
  agentId,
  origin,
  deliveryId,
  onStarted,
  attachments,
}: InputParams): SendTurnInput => ({
  sessionId: SESSION,
  agentId,
  content: 'Also read the notify-relay callers',
  ...(origin !== undefined && { origin }),
  ...(deliveryId !== undefined && { deliveryId }),
  ...(onStarted !== undefined && { onStarted }),
  ...(attachments !== undefined && { attachments }),
});

afterEach(() => {
  registerAutoChildTurnPort({ port: null });
});

describe('a message typed to a child Auto started', () => {
  it('becomes a continue of its delegation and keeps the words in the chat', async () => {
    const port = vi.fn<AutoChildTurnPort>(async () => ({ kind: 'continued' }));
    registerAutoChildTurnPort({ port });
    const { get, appendTurnEvent } = harness();
    const onStarted = vi.fn();

    const result = await routeAutoChildTurn({
      get,
      input: inputOf({ agentId: CHILD_AGENT, onStarted }),
    });

    expect(result).toEqual({ blockedOverBudget: false });
    expect(port).toHaveBeenCalledWith({
      agentId: CHILD_AGENT,
      sessionId: SESSION,
      text: 'Also read the notify-relay callers',
      from: 'user',
      hasFiles: false,
      isBusy: false,
      deliveryId: null,
      permissionOnceAllows: [],
      isPermissionAnswer: false,
    });
    expect(onStarted).toHaveBeenCalledOnce();
    expect(appendTurnEvent).toHaveBeenCalledWith(
      CHILD_AGENT,
      SESSION,
      expect.objectContaining({
        kind: 'operator_text',
        text: 'Also read the notify-relay callers',
      }),
    );
  });

  it('forwards the grants of a permission answer so the retried child can use them', async () => {
    const port = vi.fn<AutoChildTurnPort>(async () => ({ kind: 'continued' }));
    registerAutoChildTurnPort({ port });
    const { get } = harness();

    await routeAutoChildTurn({
      get,
      input: {
        ...inputOf({ agentId: CHILD_AGENT }),
        rowOrigin: 'permission',
        permissionOnceAllows: ['Bash(pnpm install)'],
      },
    });

    expect(port).toHaveBeenCalledWith(
      expect.objectContaining({
        permissionOnceAllows: ['Bash(pnpm install)'],
        isPermissionAnswer: true,
      }),
    );
  });

  it("reads a queued Auto message as Auto's, and shows no echo of the person", async () => {
    const port = vi.fn<AutoChildTurnPort>(async () => ({ kind: 'continued' }));
    registerAutoChildTurnPort({ port });
    const { get, appendTurnEvent } = harness();

    await routeAutoChildTurn({
      get,
      input: inputOf({
        agentId: CHILD_AGENT,
        origin: 'operator',
        deliveryId: 'queue:auto-message:delegation-scout:id-1',
      }),
    });

    expect(port).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'auto-message',
        deliveryId: 'queue:auto-message:delegation-scout:id-1',
      }),
    );
    expect(appendTurnEvent).not.toHaveBeenCalled();
  });

  it('drops a late Auto message once its tree is gone, never running it as the person', async () => {
    const port = vi.fn<AutoChildTurnPort>(async () => ({ kind: 'plain' }));
    registerAutoChildTurnPort({ port });
    const { get, appendTurnEvent } = harness();
    const onStarted = vi.fn();

    const result = await routeAutoChildTurn({
      get,
      input: inputOf({
        agentId: CHILD_AGENT,
        origin: 'operator',
        deliveryId: 'queue:auto-message:delegation-scout:id-1',
        onStarted,
      }),
    });

    expect(result).toEqual({ blockedOverBudget: false, isAlreadySent: true });
    expect(port).toHaveBeenCalledWith(expect.objectContaining({ from: 'auto-message' }));
    expect(onStarted).not.toHaveBeenCalled();
    expect(appendTurnEvent).not.toHaveBeenCalled();
  });

  it('keeps the plain turn for a child outside a live tree', async () => {
    registerAutoChildTurnPort({ port: async () => ({ kind: 'plain' }) });
    const { get } = harness();

    expect(await routeAutoChildTurn({ get, input: inputOf({ agentId: CHILD_AGENT }) })).toBeNull();
  });

  it('lets files through as a plain turn when the tree has finished', async () => {
    const port = vi.fn<AutoChildTurnPort>(async () => ({ kind: 'plain' }));
    registerAutoChildTurnPort({ port });
    const { get, reportError } = harness();

    expect(
      await routeAutoChildTurn({
        get,
        input: inputOf({ agentId: CHILD_AGENT, attachments: [SCREENSHOT] }),
      }),
    ).toBeNull();
    expect(port).toHaveBeenCalledWith(expect.objectContaining({ hasFiles: true }));
    expect(reportError).not.toHaveBeenCalled();
  });

  it('shows the files refusal Auto gives for a child of a live tree', async () => {
    registerAutoChildTurnPort({
      port: async () => ({ kind: 'refused', message: 'not files yet' }),
    });
    const { get } = harness();

    await expect(
      routeAutoChildTurn({
        get,
        input: inputOf({ agentId: CHILD_AGENT, attachments: [SCREENSHOT] }),
      }),
    ).rejects.toThrow('not files yet');
  });

  it('never injects a message into a running child turn, and asks the queue to hold it', async () => {
    const port = vi.fn<AutoChildTurnPort>(async () => ({ kind: 'working' }));
    registerAutoChildTurnPort({ port });
    const { get, reportError, appendTurnEvent } = harness({ isChildRunning: true });

    const result = await routeAutoChildTurn({ get, input: inputOf({ agentId: CHILD_AGENT }) });

    expect(result).toEqual({ blockedOverBudget: false, isChildBusy: true });
    expect(port).toHaveBeenCalledWith(expect.objectContaining({ isBusy: true }));
    expect(reportError).not.toHaveBeenCalled();
    expect(appendTurnEvent).not.toHaveBeenCalled();
  });

  it('holds a message for the queue when the child is idle but its last step is not settled', async () => {
    registerAutoChildTurnPort({ port: async () => ({ kind: 'working' }) });
    const { get, reportError } = harness();

    const result = await routeAutoChildTurn({ get, input: inputOf({ agentId: CHILD_AGENT }) });

    expect(result).toEqual({ blockedOverBudget: false, isChildBusy: true });
    expect(reportError).not.toHaveBeenCalled();
  });

  it('delivers a permission answer after the child turn ends, with no refusal', async () => {
    const port = vi
      .fn<AutoChildTurnPort>()
      .mockResolvedValueOnce({ kind: 'working' })
      .mockResolvedValueOnce({ kind: 'continued' });
    registerAutoChildTurnPort({ port });
    const { get, reportError } = harness({ isChildRunning: true });
    const onStarted = vi.fn();

    const result = await routeAutoChildTurn({
      get,
      input: { ...inputOf({ agentId: CHILD_AGENT, onStarted }), rowOrigin: 'permission' },
    });

    expect(result).toEqual({ blockedOverBudget: false });
    expect(port).toHaveBeenCalledTimes(2);
    expect(port).toHaveBeenLastCalledWith(expect.objectContaining({ isPermissionAnswer: true }));
    expect(onStarted).toHaveBeenCalledOnce();
    expect(reportError).not.toHaveBeenCalled();
  });

  it('lets the main window wait for the settle when this window has no turn to wait on', async () => {
    const asked: Array<boolean> = [];
    registerAutoChildTurnPort({
      port: async ({ isBusy }) => {
        asked.push(isBusy);
        return isBusy ? { kind: 'working' } : { kind: 'continued' };
      },
    });
    const { get, reportError } = harness({ isChildRunning: true });

    const result = await routeAutoChildTurn({
      get,
      input: { ...inputOf({ agentId: CHILD_AGENT }), rowOrigin: 'permission' },
    });

    expect(result).toEqual({ blockedOverBudget: false });
    expect(asked).toEqual([true, false]);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('keeps a permission answer that still cannot land as one error you can retry', async () => {
    registerAutoChildTurnPort({ port: async () => ({ kind: 'working' }) });
    const { get, reportError } = harness({ isChildRunning: true });

    await expect(
      routeAutoChildTurn({
        get,
        input: { ...inputOf({ agentId: CHILD_AGENT }), rowOrigin: 'permission' },
      }),
    ).rejects.toThrow('still finishing its turn');

    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Your answer did not reach Scout' }),
    );
  });

  it('keeps the plain path for a running child once its tree is over', async () => {
    registerAutoChildTurnPort({ port: async () => ({ kind: 'plain' }) });
    const { get, reportError } = harness({ isChildRunning: true });

    expect(await routeAutoChildTurn({ get, input: inputOf({ agentId: CHILD_AGENT }) })).toBeNull();
    expect(reportError).not.toHaveBeenCalled();
  });

  it('shows the refusal Auto gives and sends nothing', async () => {
    registerAutoChildTurnPort({
      port: async () => ({ kind: 'refused', message: 'that agent came back too many times' }),
    });
    const { get } = harness();

    await expect(
      routeAutoChildTurn({ get, input: inputOf({ agentId: CHILD_AGENT }) }),
    ).rejects.toThrow('that agent came back too many times');
  });

  it('offers to restore the folder when it was removed and could not come back', async () => {
    registerAutoChildTurnPort({
      port: async () => ({
        kind: 'refused',
        message: 'The ledger-core folder was removed and could not be brought back',
        restore: { mountId: 'mount-ledger', mountName: 'ledger-core' },
      }),
    });
    const { get, reportError, attachMount } = harness();

    await expect(
      routeAutoChildTurn({ get, input: inputOf({ agentId: CHILD_AGENT }) }),
    ).rejects.toThrow('ledger-core folder was removed');

    const report = reportError.mock.calls[0]?.[0];
    expect(report?.retryLabel).toBe('Restore ledger-core');
    expect(report?.stays).toContain('Your message is kept');
    expect(attachMount).not.toHaveBeenCalled();

    expect(await report?.retry?.()).toBe(true);
    expect(attachMount).toHaveBeenCalledWith({ sessionId: SESSION, mountId: 'mount-ledger' });
  });

  it('keeps the restore offered and says why when the folder still cannot come back', async () => {
    registerAutoChildTurnPort({
      port: async () => ({
        kind: 'refused',
        message: 'The ledger-core folder was removed',
        restore: { mountId: 'mount-ledger', mountName: 'ledger-core' },
      }),
    });
    const { get, reportError, attachMount } = harness();
    attachMount.mockRejectedValueOnce(
      new Error('branch no longer exists: nw/fix-settlement-replay'),
    );

    await expect(
      routeAutoChildTurn({ get, input: inputOf({ agentId: CHILD_AGENT }) }),
    ).rejects.toThrow();
    const report = reportError.mock.calls[0]?.[0];

    expect(await report?.retry?.()).toBe(false);
    expect(reportError).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'The ledger-core folder is still missing' }),
    );
  });

  it('lets a no to a closed request pass in silence, and still says that a yes came too late', async () => {
    for (const code of ['superseded', 'tree_over']) {
      registerAutoChildTurnPort({
        port: async () => ({ kind: 'refused', code, message: 'this request is closed' }),
      });
      const { get, reportError } = harness();
      const answer = {
        ...inputOf({ agentId: CHILD_AGENT }),
        rowOrigin: 'permission' as const,
      };

      expect(
        await routeAutoChildTurn({ get, input: { ...answer, isPermissionNo: true } }),
      ).toMatchObject({ isAlreadySent: true });
      expect(reportError).not.toHaveBeenCalled();

      await expect(routeAutoChildTurn({ get, input: answer })).rejects.toThrow('closed');
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'That request is already closed' }),
      );
    }
  });

  it('says why a no did not arrive when the request is still open', async () => {
    registerAutoChildTurnPort({
      port: async () => ({ kind: 'refused', code: 'return_limit', message: 'too many times' }),
    });
    const { get, reportError } = harness();

    await expect(
      routeAutoChildTurn({
        get,
        input: {
          ...inputOf({ agentId: CHILD_AGENT }),
          rowOrigin: 'permission',
          isPermissionNo: true,
        },
      }),
    ).rejects.toThrow('too many times');
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('leaves Auto itself, a child of a plain agent and a delegation turn alone', async () => {
    const port = vi.fn<AutoChildTurnPort>(async () => ({ kind: 'continued' }));
    registerAutoChildTurnPort({ port });
    const { get } = harness();

    expect(await routeAutoChildTurn({ get, input: inputOf({ agentId: AUTO_AGENT }) })).toBeNull();
    expect(await routeAutoChildTurn({ get, input: inputOf({ agentId: PLAIN_CHILD }) })).toBeNull();
    expect(
      await routeAutoChildTurn({
        get,
        input: inputOf({ agentId: CHILD_AGENT, origin: 'delegation' }),
      }),
    ).toBeNull();
    expect(port).not.toHaveBeenCalled();
  });
});
