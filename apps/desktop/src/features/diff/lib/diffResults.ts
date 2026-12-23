import { countNoun } from '../../../shared/utils/countNoun';
import { fixesReadyText } from '../../resolve/fixRunReadyCopy';
import type { DiffThread } from '../components/DiffView/types';

export type DiffResults = {
  readonly threads: ReadonlyArray<DiffThread>;
  readonly label: string;
};

type Params = {
  readonly threads: ReadonlyArray<DiffThread>;
  readonly paths: ReadonlyArray<string>;
  readonly isWholeDiff: boolean;
};

type OrderParams = {
  readonly thread: DiffThread;
  readonly order: ReadonlyMap<string, number>;
};

const fileOrderOf = ({ thread, order }: OrderParams): number => order.get(thread.filePath) ?? -1;

const anchorLineOf = ({ thread }: Pick<OrderParams, 'thread'>): number =>
  thread.anchor?.lineNumber ?? 0;

export const diffResultsOf = ({ threads, paths, isWholeDiff }: Params): DiffResults => {
  const order = new Map(paths.map((path, index) => [path, index] as const));
  const waiting = threads
    .filter(
      (thread) =>
        !thread.isResolved &&
        (thread.waiting ?? null) !== null &&
        (isWholeDiff || order.has(thread.filePath)),
    )
    .sort((left, right) => {
      const byFile = fileOrderOf({ thread: left, order }) - fileOrderOf({ thread: right, order });
      return byFile === 0
        ? anchorLineOf({ thread: left }) - anchorLineOf({ thread: right })
        : byFile;
    });
  const fixes = waiting.filter((thread) => thread.waiting === 'fix').length;
  const answers = waiting.length - fixes;
  const label = [
    ...(fixes === 0 ? [] : [fixesReadyText({ count: fixes })]),
    ...(answers === 0 ? [] : [countNoun({ count: answers, one: 'answer', many: 'answers' })]),
  ].join(', ');
  return { threads: waiting, label };
};
