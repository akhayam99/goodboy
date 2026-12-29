import type { RawArgs } from '../../commands/rawArgs';
import { argTextOf } from '../tools/argTextOf';
import { taskCodeOf } from './taskCodeOf';
import { taskPhraseOf } from './taskPhraseOf';
import type { TaskAsk, TaskPhrase, TaskStateAsk, TaskWhose } from './types';

type Params = {
  readonly args: RawArgs;
};

const STATES: ReadonlyArray<TaskStateAsk> = ['open', 'done', 'all'];
const WHOSE: ReadonlyArray<TaskWhose> = ['mine', 'all'];

export const taskAskOf = ({ args }: Params): TaskAsk => {
  const query = argTextOf({ args, name: 'query' }) ?? '';
  const texts = [argTextOf({ args, name: 'gloss' }) ?? '', query];
  const phrases = texts
    .map((text) => taskPhraseOf({ text }))
    .filter((phrase): phrase is TaskPhrase => phrase !== null)
    .filter(
      (phrase, index, all) => all.findIndex((other) => other.joined === phrase.joined) === index,
    );
  return {
    phrases,
    code: taskCodeOf({ text: query }),
    tracker: (argTextOf({ args, name: 'tracker' }) ?? '').trim(),
    project: taskPhraseOf({ text: argTextOf({ args, name: 'project' }) ?? '' })?.stems ?? [],
    state: STATES.find((state) => state === argTextOf({ args, name: 'state' })) ?? 'open',
    whose: WHOSE.find((whose) => whose === argTextOf({ args, name: 'whose' })) ?? null,
  };
};
