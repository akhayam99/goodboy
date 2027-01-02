import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { redactSecrets } from '../../../../shared/utils/redactSecrets';
import type { EarlierWork } from './earlierWorkOf';
import { recordedWorkOf } from './recordedWorkOf';

const MAX_TEXT_CHARS = 1_500;

type TextParams = {
  readonly text: string;
};

type Params = {
  readonly work: EarlierWork;
  readonly workingDir: string;
  readonly isTextReplayed: boolean;
};

const textTail = ({ text }: TextParams): string =>
  text.length > MAX_TEXT_CHARS
    ? `[${text.length - MAX_TEXT_CHARS} earlier characters left out]\n${text.slice(-MAX_TEXT_CHARS)}`
    : text;

export const earlierWorkNotice = ({ work, workingDir, isTextReplayed }: Params): string => {
  const recorded = [
    ...recordedWorkOf({ work, workingDir }),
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
