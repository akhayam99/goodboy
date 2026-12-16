import { TASK_KIND } from '../../actions/kinds/task';
import type { AppStore } from '../../../store/store';
import type { ArgSchema } from '../argSchema';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { CommandUndo } from '../commandUndo';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { taskLabelOf } from './taskLabelOf';
import { taskTargetsOf } from './taskTargetsOf';

export type TaskArgs = {
  readonly task: string;
};

type ChoiceParams<A> = {
  readonly args: A;
  readonly state: AppStore;
};

type Params<A extends TaskArgs> = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly risk?: CommandRisk;
  readonly undo: CommandUndo;
  readonly phrases: CommandPhrases;
  readonly restoredText?: string;
  readonly args: ArgSchema<A>;
  readonly choice?: (params: ChoiceParams<A>) => string | null;
};

export const taskActionCommand = <A extends TaskArgs>({
  actionId,
  verb,
  effect,
  risk,
  undo,
  phrases,
  restoredText,
  args,
  choice,
}: Params<A>): AnyVoiceCommand =>
  commandFromAction<A>({
    actions: TASK_KIND.actions,
    actionId,
    area: 'tasks',
    page: 'anywhere',
    args,
    effect,
    ...(risk === undefined ? {} : { risk }),
    undo,
    phrases,
    ...(restoredText === undefined ? {} : { restoredText }),
    ...(choice === undefined ? {} : { choice }),
    target: ({ args: given, state }) =>
      taskTargetsOf({ state }).find((candidate) => candidate.key === given.task)?.target ?? null,
    describe: ({ args: given, state }) => `${verb} ${taskLabelOf({ state, key: given.task })}`,
    touched: ({ args: given }) => [{ kind: 'task', id: given.task }],
    unchanged: 'The task did not change.',
  });
