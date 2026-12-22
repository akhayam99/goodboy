import { describe, expect, it } from 'vitest';
import type { LeadStopState } from '../auto/leadStopOf';
import { runStateOf, type RunFacts, type RunState } from './runStateOf';
import { sessionStateOf } from './sessionStateOf';

const FACTS: RunFacts = {
  status: 'pending',
  isLive: false,
  isAsking: false,
  isClosed: false,
  isEnded: false,
  lead: null,
};

type Case = Readonly<{
  name: string;
  facts: Partial<RunFacts>;
  state: RunState;
}>;

const lead = (stop: LeadStopState['stop'], reason: LeadStopState['reason'] = null) => ({
  stop,
  reason,
});

const RUN_STATE_CASES: ReadonlyArray<Case> = [
  { name: 'created, never started', facts: {}, state: 'queued' },
  { name: 'a live process', facts: { status: 'running', isLive: true }, state: 'running' },
  { name: 'a stored running row', facts: { status: 'running' }, state: 'running' },
  { name: 'an open ask on a live run', facts: { isLive: true, isAsking: true }, state: 'needsYou' },
  { name: 'a blocked row', facts: { status: 'blocked' }, state: 'needsYou' },
  { name: 'a failure that stands', facts: { status: 'failed' }, state: 'needsYou' },
  {
    name: 'a failure that was replaced',
    facts: { status: 'failed', isEnded: true },
    state: 'over',
  },
  { name: 'a stop you can continue', facts: { status: 'stopped' }, state: 'stopped' },
  { name: 'a stop that was replaced', facts: { status: 'stopped', isEnded: true }, state: 'over' },
  { name: 'a completed run', facts: { status: 'completed' }, state: 'over' },
  {
    name: 'a completed run with an open ask',
    facts: { status: 'completed', isAsking: true },
    state: 'needsYou',
  },
  { name: 'a run you closed', facts: { status: 'stopped', isClosed: true }, state: 'over' },
  { name: 'a Lead working', facts: { lead: lead('working') }, state: 'running' },
  { name: 'a Lead asking', facts: { lead: lead('waitsForYou', 'ask') }, state: 'needsYou' },
  { name: 'a Lead at rest', facts: { lead: lead('resting') }, state: 'over' },
  { name: 'a Lead finished', facts: { lead: lead('finished') }, state: 'over' },
  { name: 'a Lead stopped', facts: { lead: lead('stopped') }, state: 'stopped' },
  {
    name: 'a Lead stopped and replaced',
    facts: { lead: lead('stopped'), isEnded: true },
    state: 'over',
  },
  {
    name: 'a Lead failed and ended',
    facts: { lead: lead('waitsForYou', 'failed'), isEnded: true },
    state: 'over',
  },
];

describe('runStateOf', () => {
  it.each(RUN_STATE_CASES)('reads $name as $state', ({ facts, state }) => {
    expect(runStateOf({ ...FACTS, ...facts })).toBe(state);
  });
});

describe('sessionStateOf', () => {
  it('reads needs you before running before stopped before over', () => {
    expect(sessionStateOf({ runs: ['over', 'running', 'needsYou'] })).toBe('needsYou');
    expect(sessionStateOf({ runs: ['over', 'stopped', 'running'] })).toBe('running');
    expect(sessionStateOf({ runs: ['over', 'stopped'] })).toBe('stopped');
    expect(sessionStateOf({ runs: ['over', 'over'] })).toBe('over');
    expect(sessionStateOf({ runs: [] })).toBe('over');
  });
});
