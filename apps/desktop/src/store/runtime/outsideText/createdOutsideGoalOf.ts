import { framedTextOf } from './framedTextOf';
import { mergeOutsideTexts } from './mergeOutsideTexts';
import { taskSourceOf } from './taskSourceOf';
import type { OutsideGoal, OutsideText } from './types';

type Params = {
  readonly goal: string;
  readonly title: string;
  readonly tasks: ReadonlyArray<{ readonly identifier: string; readonly title: string }>;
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
      ? [{ source: taskSourceOf({ identifier: firstTask.identifier }), text: `${goal}\n${title}` }]
      : [];
  const texts = mergeOutsideTexts({
    texts: [
      ...(outsideTexts ?? []),
      ...assumed,
      ...tasks.map((task) => ({
        source: taskSourceOf({ identifier: task.identifier }),
        text: task.title,
      })),
    ],
  });
  const { own } = framedTextOf({ text: goal, texts });
  return texts.length === 0 && own === goal.trim() ? null : { own, texts };
};
