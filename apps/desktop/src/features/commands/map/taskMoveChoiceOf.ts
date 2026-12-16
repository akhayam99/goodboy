import { bindTarget } from '../../actions/registry';
import type { AppStore } from '../../../store/store';
import { foldOf } from '../fastLane/foldOf';
import { taskTargetsOf } from './taskTargetsOf';

type MoveArgs = {
  readonly task: string;
  readonly to: string;
};

type Params = {
  readonly args: MoveArgs;
  readonly state: AppStore;
};

const SESSION_WORDS: ReadonlyArray<string> = ['session', 'sessione', 'sesion', 'sitzung'];

export const taskMoveChoiceOf = ({ args, state }: Params): string | null => {
  const spoken = foldOf({ text: args.to });
  if (spoken === '') {
    return null;
  }
  const target = taskTargetsOf({ state }).find((candidate) => candidate.key === args.task)?.target;
  const choices =
    target === undefined
      ? []
      : (bindTarget({ state, target })
          ?.resolve()
          .find((action) => action.id === 'task.moveTo')?.choices ?? []);
  if (SESSION_WORDS.some((word) => spoken.includes(word))) {
    return choices.find((choice) => choice.id === 'session')?.id ?? null;
  }
  const matches = choices.filter(
    (choice) => choice.id !== 'session' && foldOf({ text: choice.id }).includes(spoken),
  );
  const [only] = matches;
  return matches.length === 1 && only !== undefined ? only.id : null;
};
