import { toolCommandOf } from '../../../../features/chat/utils/toolCommandOf';
import { toolFilePath } from '../../../../features/chat/utils/toolFilePath';
import { toolKind } from '../../../../features/chat/utils/toolKind';
import { redactSecrets } from '../../../../shared/utils/redactSecrets';
import { displayPath } from '../../../../shared/utils/display-path';
import type { EarlierToolCall, WorkOfEvents } from './workOfEvents';

const MAX_FILES = 40;
const MAX_CALLS = 30;
const MAX_SUBJECT_CHARS = 200;

const OUTCOME_WORDS = {
  finished: 'finished',
  failed: 'returned an error',
  unrecorded: 'no result recorded',
} satisfies Record<EarlierToolCall['outcome'], string>;

type CallParams = {
  readonly call: EarlierToolCall;
  readonly workingDir: string;
};

type SectionParams = {
  readonly title: string;
  readonly lines: ReadonlyArray<string>;
  readonly max: number;
};

type Params = {
  readonly work: Pick<WorkOfEvents, 'files' | 'toolCalls'>;
  readonly workingDir: string;
};

const toolSubjectOf = ({ call, workingDir }: CallParams): string | null => {
  const command = toolCommandOf({ input: call.input });
  if (command !== null) {
    const flat = redactSecrets({ text: command }).replace(/\s+/g, ' ').trim();
    return flat.length > MAX_SUBJECT_CHARS ? `${flat.slice(0, MAX_SUBJECT_CHARS)}...` : flat;
  }
  const path = toolFilePath({ input: call.input });
  return path === null ? null : displayPath(path, workingDir);
};

const callLine = ({ call, workingDir }: CallParams): string => {
  const subject = toolSubjectOf({ call, workingDir });
  const name = subject === null ? call.toolName : `${call.toolName}: ${subject}`;
  return `${name} (${OUTCOME_WORDS[call.outcome]})`;
};

const recordSectionOf = ({ title, lines, max }: SectionParams): ReadonlyArray<string> => {
  if (lines.length === 0) {
    return [];
  }
  const leftOut = Math.max(lines.length - max, 0);
  return [
    [
      title,
      ...(leftOut > 0 ? [`[${leftOut} earlier ones left out]`] : []),
      ...lines.slice(-max).map((line) => `- ${line}`),
    ].join('\n'),
  ];
};

export const recordedWorkOf = ({ work, workingDir }: Params): ReadonlyArray<string> => {
  const isLook = ({ toolName }: EarlierToolCall): boolean =>
    ['read', 'search'].includes(toolKind({ toolName }));
  const looks = work.toolCalls.filter(isLook).length;
  return [
    ...recordSectionOf({
      title: 'Files it edited or had started to edit:',
      lines: work.files,
      max: MAX_FILES,
    }),
    ...recordSectionOf({
      title: 'Tool calls, oldest first:',
      lines: work.toolCalls
        .filter((call) => !isLook(call))
        .map((call) => callLine({ call, workingDir })),
      max: MAX_CALLS,
    }),
    ...(looks > 0 ? [`Calls that only read or searched files: ${looks}`] : []),
  ];
};
