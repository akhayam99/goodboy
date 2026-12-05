import { parseAutoLevel, type AutoLevel } from '@goodboy/core/auto';
import { isRecord } from '@goodboy/types/helpers';

export type LevelNotice = Readonly<{
  level: AutoLevel;
  isFourOffered: boolean;
  lines: ReadonlyArray<string>;
}>;

const STRICTER_LINES: Readonly<Record<string, string>> = {
  approvePlan: 'Approving the plan now asks.',
  startReaders: 'Starting agents that read now asks.',
  startWriters: 'Starting agents that write now asks or waits for the plan.',
  push: 'Pushing its own branch now asks.',
  dependencies: 'Dependencies now ask.',
  protectedFiles: 'Protected files now ask.',
  addProject: 'Adding a project now asks.',
  closeWork: 'Closing the work is yours again.',
  toolMode: 'Agent tools ask more often.',
};

type Params = {
  readonly raw: string | null;
};

const parsedOf = ({ raw }: Params): unknown => {
  try {
    return JSON.parse(raw ?? 'null');
  } catch {
    return null;
  }
};

export const levelNoticeOf = ({ raw }: Params): LevelNotice | null => {
  const parsed = parsedOf({ raw });
  if (!isRecord(parsed)) {
    return null;
  }
  const level = parseAutoLevel({ value: parsed['level'] });
  if (level === null) {
    return null;
  }
  const stricter: ReadonlyArray<unknown> = Array.isArray(parsed['stricter'])
    ? parsed['stricter']
    : [];
  const lines = stricter.flatMap((key) => {
    const line = typeof key === 'string' ? STRICTER_LINES[key] : undefined;
    return line === undefined ? [] : [line];
  });
  return { level, isFourOffered: parsed['isFourOffered'] === true, lines };
};
