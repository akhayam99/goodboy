import type { ReminderId } from '@goodboy/types';
import { REMINDER_KIND } from '../../actions/kinds/reminder';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandUndo } from '../commandUndo';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';

type ReminderArgs = {
  readonly reminder: ReminderId;
};

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly undo: CommandUndo;
  readonly phrases: CommandPhrases;
  readonly restoredText?: string;
  readonly choice?: string;
};

export const reminderActionCommand = ({
  actionId,
  verb,
  effect,
  undo,
  phrases,
  restoredText,
  choice,
}: Params): AnyVoiceCommand =>
  commandFromAction<ReminderArgs>({
    actions: REMINDER_KIND.actions,
    actionId,
    area: 'calendar',
    page: 'anywhere',
    args: { reminder: { kind: 'reminder' } },
    effect,
    undo,
    phrases,
    ...(restoredText === undefined ? {} : { restoredText }),
    ...(choice === undefined ? {} : { choice: () => choice }),
    target: ({ args, state }) => {
      const entry = state.captureEntries.find((candidate) => candidate.id === args.reminder);
      return entry === undefined
        ? null
        : { kind: 'reminder', workspaceId: entry.workspaceId, reminderId: entry.id };
    },
    describe: ({ args, state }) => {
      const text = state.captureEntries.find((candidate) => candidate.id === args.reminder)?.text;
      return text === undefined ? `${verb} the reminder` : `${verb} the reminder "${text}"`;
    },
    touched: ({ args }) => [{ kind: 'reminder', id: args.reminder }],
    unchanged: 'The reminder did not change.',
  });
