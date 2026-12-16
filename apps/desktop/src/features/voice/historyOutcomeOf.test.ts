import { describe, expect, it } from 'vitest';
import type { VoiceHistoryStep } from '@goodboy/types';
import { COMMAND_DONE_VERBS } from '../commands/commandDoneVerbs';
import { COMMAND_MAP } from '../commands/map/commandMap';
import { historyOutcomeOf } from './historyOutcomeOf';

type StepParams = Partial<VoiceHistoryStep> & {
  readonly index: number;
  readonly commandId: string;
};

const stepOf = ({ index, commandId, ...rest }: StepParams): VoiceHistoryStep => ({
  index,
  commandId,
  text: commandId,
  status: 'done',
  reason: null,
  touched: [{ kind: 'session', id: 'payments-api' }],
  inverse: null,
  ...rest,
});

const ARCHIVE_UNDONE = stepOf({
  index: 1,
  commandId: 'session.archive',
  status: 'undone',
  restoredText: 'Session restored',
});
const MERGE_DONE = stepOf({ index: 0, commandId: 'pullRequest.merge', keptNoun: 'merge' });

describe('historyOutcomeOf', () => {
  it('says what cannot be undone once a plan is done', () => {
    const steps = [
      MERGE_DONE,
      stepOf({
        index: 1,
        commandId: 'session.archive',
        inverse: { commandId: 'session.restore', args: {} },
      }),
    ];
    expect(historyOutcomeOf({ status: 'done', steps })).toBe(
      '2 steps done · Merge cannot be undone',
    );
  });

  it('says what came back first, then what stays', () => {
    expect(historyOutcomeOf({ status: 'undone', steps: [MERGE_DONE, ARCHIVE_UNDONE] })).toBe(
      'Session restored · The merge stays',
    );
  });

  it('names only what came back when nothing lasting stays', () => {
    const opened = stepOf({
      index: 0,
      commandId: 'place.open',
      touched: [{ kind: 'place', id: 'calendar' }],
    });
    const theme = stepOf({
      index: 1,
      commandId: 'theme.set',
      status: 'undone',
      restoredText: 'Theme restored',
    });
    expect(historyOutcomeOf({ status: 'undone', steps: [opened, theme] })).toBe('Theme restored');
  });

  it('reads the permission noun of an allow, never the id', () => {
    const allow = stepOf({ index: 1, commandId: 'lead.allow', keptNoun: 'permission' });
    expect(historyOutcomeOf({ status: 'undone', steps: [allow, ARCHIVE_UNDONE] })).toBe(
      'Session restored · The permission stays',
    );
  });

  it('drops the clause when a command carries no words', () => {
    const bare = stepOf({ index: 0, commandId: 'session.open', status: 'undone' });
    const kept = stepOf({ index: 1, commandId: 'terminal.run' });
    expect(historyOutcomeOf({ status: 'undone', steps: [bare, kept] })).toBe('Undone');
    const lasting = stepOf({ index: 0, commandId: 'terminal.run' });
    const undoable = stepOf({
      index: 1,
      commandId: 'session.archive',
      inverse: { commandId: 'session.restore', args: {} },
    });
    expect(historyOutcomeOf({ status: 'done', steps: [lasting, undoable] })).toBe('2 steps done');
  });

  it('says what happened in the past tense for one done step', () => {
    const step = stepOf({
      index: 0,
      commandId: 'lead.allow',
      text: 'Allow pnpm test in ledger-core',
    });
    expect(historyOutcomeOf({ status: 'done', steps: [step] })).toBe(
      'Allowed pnpm test in ledger-core',
    );
  });

  it('names the first step and counts the rest', () => {
    const open = stepOf({ index: 0, commandId: 'place.open', text: 'Open Calendar' });
    const theme = stepOf({ index: 1, commandId: 'theme.set', text: 'Switch to the dark theme' });
    expect(historyOutcomeOf({ status: 'done', steps: [open, theme] })).toBe(
      'Opened Calendar and 1 more',
    );
  });

  it('keeps one past verb for every command of the map', () => {
    expect(Object.keys(COMMAND_DONE_VERBS).sort()).toEqual(
      COMMAND_MAP.map((command) => command.id).sort(),
    );
  });
});
