import { describe, expect, it } from 'vitest';
import { brandId, type AgentId, type IsoDateTime } from '@goodboy/types';
import type { AgentQueuedTurn } from '../../../store/slices/agentQueue/types';
import { aView } from '../testing/autoViewFixtures';
import { takenTurnsOf } from './takenTurnsOf';

const SENDING: AgentQueuedTurn = {
  id: 'turn-1',
  agentId: brandId<AgentId>({ value: 'agent-auto' }),
  content: 'Add the late fees column',
  attachments: [],
  override: undefined,
  status: 'sending',
  isDirect: true,
  createdAt: brandId<IsoDateTime>({ value: '2026-12-31T09:00:00.000Z' }),
};

describe('takenTurnsOf', () => {
  it.each(['answering', 'done', 'finished'] as const)(
    'takes a prompt at the click while the Lead is %s',
    (phase) => {
      expect(takenTurnsOf({ queue: [SENDING], view: aView({ phase }) })).toEqual([SENDING]);
    },
  );

  it.each(['deciding', 'waiting', 'merging', 'blocked', 'stopped'] as const)(
    'leaves it to the tray while the Lead is %s',
    (phase) => {
      expect(takenTurnsOf({ queue: [SENDING], view: aView({ phase }) })).toEqual([]);
    },
  );

  it('never takes a message that waits or was not delivered', () => {
    const queue: ReadonlyArray<AgentQueuedTurn> = [
      { ...SENDING, id: 'turn-2', status: 'queued' },
      { ...SENDING, id: 'turn-3', status: 'queued', hold: { reason: 'The Lead is starting' } },
    ];

    expect(takenTurnsOf({ queue, view: aView({ phase: 'answering' }) })).toEqual([]);
  });

  it('takes nothing for an agent with no Lead', () => {
    expect(takenTurnsOf({ queue: [SENDING], view: null })).toEqual([]);
  });
});
