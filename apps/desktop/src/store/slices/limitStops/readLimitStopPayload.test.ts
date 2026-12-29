// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import {
  brandId,
  type AgentId,
  type AutoDelegationId,
  type AutoTreeId,
  type MountId,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { readLimitStopPayload } from './readLimitStopPayload';
import type { LimitStop } from './state';
import { writeLimitStopPayload } from './writeLimitStopPayload';

const SESSION = brandId<SessionId>({ value: 'session-ledger' });
const AGENT = brandId<AgentId>({ value: 'agent-implementer' });

const STOP: LimitStop = {
  runId: brandId<ProviderRunId>({ value: 'run-stopped' }),
  agentId: AGENT,
  sessionId: SESSION,
  provider: 'anthropic',
  resetAtMs: 1,
  isScheduled: false,
  autoChild: {
    delegationId: brandId<AutoDelegationId>({ value: 'delegation-1' }),
    treeId: brandId<AutoTreeId>({ value: 'tree-1' }),
  },
  input: {
    sessionId: SESSION,
    agentId: AGENT,
    content: 'finish the export',
    confinedRole: 'scout',
    origin: 'workflow',
    ownText: 'then open a pull request',
    override: {
      providerId: 'anthropic',
      explicit: true,
      selection: { key: 'sonnet-5.5', effort: 'high', toggles: { thinking: true } },
    },
    mountTarget: {
      mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
      mountRevision: 4,
      worktreePath: 'worktrees/ledger-core',
    },
    retry: {
      attempt: 0,
      provider: 'anthropic',
      model: 'sonnet-5.5',
      isSessionLost: true,
      attachmentRefs: [
        {
          id: 'attachment-1',
          kind: 'image',
          fileName: 'totals.png',
          mimeType: 'image/png',
          relPath: 'attachments/totals.png',
        },
      ],
    },
  },
};

describe('the stored request of a limit stop', () => {
  let warn: MockInstance<typeof console.warn>;

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  it('reads back everything the turn needs', () => {
    expect(readLimitStopPayload({ payload: writeLimitStopPayload({ stop: STOP }) })).toEqual({
      input: STOP.input,
      autoChild: STOP.autoChild,
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it('remembers that none of the words were written by the person', () => {
    const stop: LimitStop = { ...STOP, input: { ...STOP.input, ownText: '' } };

    expect(readLimitStopPayload({ payload: writeLimitStopPayload({ stop }) })?.input.ownText).toBe(
      '',
    );
  });

  it.each([
    ['is not JSON', 'not json'],
    ['has another version', '{"v":2,"input":{},"autoChild":null}'],
    ['lost its request', '{"v":1,"autoChild":null}'],
    [
      'names a provider that is gone',
      '{"v":1,"input":{"sessionId":"s","agentId":"a","content":"go","retry":{"provider":"gone","model":"m"}},"autoChild":null}',
    ],
  ])('is refused when it %s', (_reason, payload) => {
    expect(readLimitStopPayload({ payload })).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
  });
});
