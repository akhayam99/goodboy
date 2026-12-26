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

import { useMemo, useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
import { createDecisionDesk } from '../../../decisions/decisionDesk';
import { DecisionScope } from '../../../decisions/DecisionScope';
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

type TwoProps = {
  readonly onTurn: (turn: () => void) => void;
};

const FIRST = makeItem();
const SECOND = makeItem({
  over: { key: 'perm-tu-2', toolUseId: 'tu-2', input: { command: 'rm -rf keep' } },
});

const Two = ({ onTurn }: TwoProps) => {
  const desk = useMemo(() => createDecisionDesk(), []);
  const [openId, setOpenId] = useState('permission:tu-1');
  onTurn(() => setOpenId('permission:tu-2'));
  const list = useMemo(
    () => ({ openId, count: 2, choose: ({ id }: { readonly id: string }) => setOpenId(id) }),
    [openId],
  );
  return (
    <DecisionScope desk={desk} list={list}>
      {[FIRST, SECOND].map((item) => (
        <PermissionRequestCard
          key={item.toolUseId}
          item={item}
          sessionId={SESSION_ID}
          agentId={AGENT_ID}
          isDocked
        />
      ))}
    </DecisionScope>
  );
};

describe('a request that waited folded in the chat', () => {
  it('holds Allow for a moment from when its text is drawn, not from when it was asked', async () => {
    let turn: () => void = () => undefined;
    render(
      <Two
        onTurn={(next) => {
          turn = next;
        }}
      />,
    );
    expect(screen.queryByText('rm -rf keep')).toBeNull();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /Allow and continue/ }).hasAttribute('disabled'),
      ).toBe(false),
    );
    act(() => turn());
    screen.getByText('rm -rf keep');

    fireEvent.click(screen.getByRole('button', { name: /Allow and continue/ }));

    expect(allowAndContinueMock).not.toHaveBeenCalled();
  });
});
