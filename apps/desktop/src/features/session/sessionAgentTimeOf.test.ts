// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime } from '@goodboy/types';
import { sessionAgentTimeOf } from './sessionAgentTimeOf';

const at = (value: string): IsoDateTime => brandId<IsoDateTime>({ value });

const NOW = Date.parse('2026-12-25T10:00:00.000Z');

describe('sessionAgentTimeOf', () => {
  it('adds what each agent worked, a running one up to now', () => {
    const agents = [
      { startedAt: at('2026-12-25T08:00:00.000Z'), completedAt: at('2026-12-25T08:30:00.000Z') },
      { startedAt: at('2026-12-25T09:50:00.000Z') },
    ];

    expect(sessionAgentTimeOf({ agents, now: NOW })).toBe(40 * 60_000);
  });

  it('leaves out an agent that never started, a deleted one and a clock that runs backwards', () => {
    const agents = [
      {},
      { startedAt: at('2026-12-25T09:00:00.000Z'), deletedAt: at('2026-12-25T09:30:00.000Z') },
      { startedAt: at('2026-12-25T09:00:00.000Z'), completedAt: at('2026-12-25T08:00:00.000Z') },
    ];

    expect(sessionAgentTimeOf({ agents, now: NOW })).toBe(0);
  });
});
