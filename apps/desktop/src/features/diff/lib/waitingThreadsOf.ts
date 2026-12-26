import type { DiffThread } from '../components/DiffView/types';
import { isWaitingThread } from './isWaitingThread';

type Params = {
  readonly threads: ReadonlyArray<DiffThread>;
  readonly paths: ReadonlyArray<string>;
  readonly isWholeDiff: boolean;
};

type ThreadParams = {
  readonly thread: DiffThread;
};

const anchorLineOf = ({ thread }: ThreadParams): number => thread.anchor?.lineNumber ?? 0;

export const waitingThreadsOf = ({
  threads,
  paths,
  isWholeDiff,
}: Params): ReadonlyArray<DiffThread> => {
  const order = new Map(paths.map((path, index) => [path, index] as const));
  const placeOf = ({ thread }: ThreadParams): number => order.get(thread.filePath) ?? paths.length;
  return threads
    .filter((thread) => isWaitingThread({ thread }) && (isWholeDiff || order.has(thread.filePath)))
    .sort((left, right) => {
      const byFile = placeOf({ thread: left }) - placeOf({ thread: right });
      return byFile === 0
        ? anchorLineOf({ thread: left }) - anchorLineOf({ thread: right })
        : byFile;
    });
};
