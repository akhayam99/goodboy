import type { DemoChapter } from '../demoChapters';

type Params = {
  readonly chapters: ReadonlyArray<DemoChapter>;
  readonly hintId: string;
};

export type StepNumber = {
  readonly number: number;
  readonly total: number;
};

export const stepNumberOf = ({ chapters, hintId }: Params): StepNumber => {
  const ids = chapters.flatMap((chapter) => chapter.hints.map((hint) => hint.id));
  return { number: ids.indexOf(hintId) + 1, total: ids.length };
};
