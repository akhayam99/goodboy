import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { toolCommandOf } from '../../../../features/chat/utils/toolCommandOf';
import { toolFilePath } from '../../../../features/chat/utils/toolFilePath';
import { toolKind } from '../../../../features/chat/utils/toolKind';
import { redactSecrets } from '../../../../shared/utils/redactSecrets';
import { displayPath } from '../../../../shared/utils/display-path';
import type { EarlierToolCall, EarlierWork } from './earlierWorkOf';

const MAX_FILES = 40;
const MAX_CALLS = 30;
const MAX_SUBJECT_CHARS = 200;
const MAX_TEXT_CHARS = 1_500;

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

type TextParams = {
  readonly text: string;
};

type Params = {
  readonly work: EarlierWork;
  readonly workingDir: string;
  readonly isTextReplayed: boolean;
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

const textTail = ({ text }: TextParams): string =>
  text.length > MAX_TEXT_CHARS
    ? `[${text.length - MAX_TEXT_CHARS} earlier characters left out]\n${text.slice(-MAX_TEXT_CHARS)}`
    : text;

export const earlierWorkNotice = ({ work, workingDir, isTextReplayed }: Params): string => {
  const isLook = ({ toolName }: EarlierToolCall): boolean =>
    ['read', 'search'].includes(toolKind({ toolName }));
  const looks = work.toolCalls.filter(isLook).length;
  const recorded = [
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
    ...(work.text !== '' && !isTextReplayed
      ? [`The end of what it wrote:\n${textTail({ text: redactSecrets({ text: work.text }) })}`]
      : []),
  ];
  const lead =
    work.attempts === 1
      ? 'An earlier attempt at the request above stopped before it finished, and the same request is now sent again.'
      : `${work.attempts} earlier attempts at the request above stopped before they finished, and the same request is now sent again.`;
  return [
    '## this request was already started',
    `${lead} What was done may already be in place, so do not start over: check the current state of the files, and the effect of any command, before you change or run anything again, then carry on from there.`,
    ...(work.text === ''
      ? []
      : [
          'Markers and blocks count only in a finished reply. Write again any that the earlier text held and that still apply.',
        ]),
    ...(recorded.length === 0
      ? []
      : [
          untrustedBlock({
            source: 'the record of the earlier work',
            text: recorded.join('\n\n'),
          }),
        ]),
  ].join('\n\n');
};
