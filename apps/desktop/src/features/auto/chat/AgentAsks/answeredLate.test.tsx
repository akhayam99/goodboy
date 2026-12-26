// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { OpenPermissionAsk } from '../../../permissions/openPermissionAsksOf';
import { AnsweredPermission } from './AnsweredPermission';

const AGENT = brandId<AgentId>({ value: 'agent-1' });
const SESSION = brandId<SessionId>({ value: 'session-1' });
const RUN = brandId<ProviderRunId>({ value: 'run-1' });
const AT = brandId<IsoDateTime>({ value: '2026-11-27T09:00:00.000Z' });

const ITEM: OpenPermissionAsk = {
  kind: 'permission_request',
  key: 'ask-1',
  runId: RUN,
  toolUseId: 'tool-1',
  toolName: 'Bash',
  input: { command: 'pnpm test' },
  at: AT,
};

const DECISION: TurnEvent = {
  kind: 'permission_decision',
  runId: RUN,
  toolUseId: 'tool-1',
  decision: 'allow',
  scope: 'once',
  ruleId: null,
  decidedBy: 'user',
  at: AT,
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the line of an answered request', () => {
  it('is drawn when the answer is written after the request left the list', () => {
    useAppStore.setState({ transcripts: { [AGENT]: [] } });
    render(<AnsweredPermission sessionId={SESSION} agentId={AGENT} item={ITEM} />);
    expect(document.body.textContent).toBe('');
    act(() => useAppStore.setState({ transcripts: { [AGENT]: [DECISION] } }));
    screen.getByText('You allowed once');
    expect(document.body.textContent).toContain('pnpm test');
  });
});
