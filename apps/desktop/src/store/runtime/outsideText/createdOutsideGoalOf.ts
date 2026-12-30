import type { SessionExternalTask } from '@goodboy/types';
import { framedTextOf } from './framedTextOf';
import { linkedTaskSourceOf } from './linkedTaskSourceOf';
import { mergeOutsideTexts } from './mergeOutsideTexts';
import type { OutsideGoal, OutsideText } from './types';

type Params = {
  readonly goal: string;
  readonly title: string;
  readonly tasks: ReadonlyArray<Pick<SessionExternalTask, 'provider' | 'identifier' | 'title'>>;
  readonly outsideTexts: ReadonlyArray<OutsideText> | undefined;
};

export const createdOutsideGoalOf = ({
  goal,
  title,
  tasks,
  outsideTexts,
}: Params): OutsideGoal | null => {
  const [firstTask] = tasks;
  const assumed =
    outsideTexts === undefined && firstTask !== undefined
      ? [{ source: linkedTaskSourceOf({ task: firstTask }), text: `${goal}\n${title}` }]
      : [];
  const texts = mergeOutsideTexts({
    texts: [
      ...(outsideTexts ?? []),
      ...assumed,
      ...tasks.map((task) => ({
        source: linkedTaskSourceOf({ task }),
        text: task.title,
      })),
    ],
  });
  const { own } = framedTextOf({ text: goal, texts });
  return texts.length === 0 && own === goal.trim() ? null : { own, texts };
};
