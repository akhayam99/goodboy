import { isRecord } from '@goodboy/types/helpers';
import type { AutoJobName } from './jobs';

export type HandoverRecord = Readonly<{
  id: string;
  job: AutoJobName;
  area: string | null;
  brief: string;
}>;

type ExpandParams = {
  readonly reply: string;
  readonly handovers: ReadonlyArray<HandoverRecord>;
};

const OPEN = '<<auto>>';
const CLOSE = '<</auto>>';
const FILLED_KEYS = ['job', 'role', 'task', 'brief', 'children'] as const;

type PresentParams = {
  readonly value: unknown;
};

const isPresent = ({ value }: PresentParams): boolean => value !== undefined && value !== null;

export const expandHandoverText = ({ reply, handovers }: ExpandParams): string => {
  const start = reply.lastIndexOf(OPEN);
  const end = reply.indexOf(CLOSE, start + OPEN.length);
  if (start < 0 || end < 0) {
    return reply;
  }
  const body = reply.slice(start + OPEN.length, end);
  let fields: unknown;
  try {
    fields = JSON.parse(body);
  } catch {
    return reply;
  }
  if (!isRecord(fields) || typeof fields['handover'] !== 'string') {
    return reply;
  }
  const id = fields['handover'].trim();
  const record = handovers.find((candidate) => candidate.id === id);
  if (record === undefined) {
    return reply;
  }
  const rest = Object.fromEntries(Object.entries(fields).filter(([key]) => key !== 'handover'));
  const filled = {
    ...(FILLED_KEYS.some((key) => isPresent({ value: fields[key] }))
      ? {}
      : { job: record.job, brief: record.brief }),
    ...(isPresent({ value: fields['area'] }) || record.area === null ? {} : { area: record.area }),
    ...rest,
  };
  return `${reply.slice(0, start + OPEN.length)}${JSON.stringify(filled)}${reply.slice(end)}`;
};
