import { renderDecisionsSlot } from '@goodboy/core/context';
import type { SessionDecision } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { SESSION_ID } from '../../activityRunSeed';

const TEXTS: ReadonlyArray<string> = [
  'The event id of the processor is the key, not the payload: Northwind sends the same event again with a new payload at every retry, so a hash of the body never matches',
  'The retry state lives in payments-api and notify-relay only reads it. A second store would need its own migration, its own backfill and a job that nobody at Harborline watches',
  'The first backfill is read only and writes a list of what it would change, so finance can compare it with the last month before anything moves',
  'The check for a known event runs in the same transaction as the credit. Outside of it two workers can read the table together and both credit the invoice',
  'An event that comes back answers 200 with an empty body, also when nothing was written, so the processor stops sending it again',
  'The ids of old deliveries stay for 90 days, the longest time in which Northwind may send an event again, and then a nightly job removes them',
];

const COUNT = 36;

export const seedFullRoom = (): void =>
  useAppStore.setState((state) => {
    const [first] = state.sessionDecisions[SESSION_ID] ?? [];
    if (first === undefined) {
      return {};
    }
    const ledger = Array.from({ length: COUNT }, (_, index): SessionDecision => ({
      ...first,
      id: `mock-full-room-${index + 1}`,
      number: index + 1,
      text: TEXTS[index % TEXTS.length] ?? '',
      status: 'active',
      why: null,
      replacedBy: null,
      previousText: null,
      rewordedAt: null,
    }));
    return {
      sessionDecisions: { [SESSION_ID]: ledger },
      sessionSlots: {
        ...state.sessionSlots,
        [SESSION_ID]: (state.sessionSlots[SESSION_ID] ?? []).map((slot) =>
          slot.key === 'decisions' ? { ...slot, value: renderDecisionsSlot({ ledger }) } : slot,
        ),
      },
    };
  });
