import type { ReminderId } from '@goodboy/types';
import { CAPTURE_LINE_KIND } from '../../actions/kinds/captureLine';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { CommandUndo } from '../commandUndo';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { captureLineOf } from './captureLineOf';

export type CaptureLineArg = {
  readonly line: ReminderId;
};

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly risk: CommandRisk;
  readonly undo: CommandUndo;
  readonly phrases: CommandPhrases;
  readonly restoredText?: string;
  readonly unchanged: string;
};

export const captureLineCommand = ({
  actionId,
  verb,
  effect,
  risk,
  undo,
  phrases,
  restoredText,
  unchanged,
}: Params): AnyVoiceCommand =>
  commandFromAction<CaptureLineArg>({
    actions: CAPTURE_LINE_KIND.actions,
    actionId,
    area: 'capture',
    page: 'anywhere',
    args: { line: { kind: 'reminder' } },
    effect,
    risk,
    undo,
    phrases,
    target: ({ args, state }) => {
      const entry = captureLineOf({ state, entryId: args.line });
      return entry === null
        ? null
        : { kind: 'captureLine', workspaceId: entry.workspaceId, entryId: entry.id };
    },
    describe: ({ args, state }) =>
      `${verb} "${captureLineOf({ state, entryId: args.line })?.text ?? 'the line'}"`,
    touched: ({ args }) => [{ kind: 'reminder', id: args.line }],
    ...(restoredText === undefined ? {} : { restoredText }),
    unchanged,
  });
