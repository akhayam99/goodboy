import { asRecord } from '../asRecord';
import { lineTimeOf } from './lineTimeOf';
import { sessionLineOf } from './sessionLineOf';
import { stringField } from './stringField';
import { textBlocksOf } from './textBlocksOf';
import type { SessionLine } from './types';

type Params = {
  readonly record: Readonly<Record<string, unknown>>;
};

const TEXT_TYPES: ReadonlySet<string> = new Set(['text']);

const SKIPPED_FLAGS = [
  'isSidechain',
  'isMeta',
  'isVisibleInTranscriptOnly',
  'isApiErrorMessage',
  'isCompactSummary',
] as const;

const TOOL_WRITTEN_PREFIXES = [
  '<command-name>',
  '<command-message>',
  '<command-args>',
  '<local-command-stdout>',
  '<local-command-stderr>',
  '<local-command-caveat>',
  '<system-reminder>',
] as const;

type TextParams = {
  readonly text: string;
};

const isToolWritten = ({ text }: TextParams): boolean => {
  const start = text.trimStart();
  return TOOL_WRITTEN_PREFIXES.some((prefix) => start.startsWith(prefix));
};

export const readClaudeSessionLine = ({ record }: Params): SessionLine | null => {
  const type = stringField({ record, key: 'type' });
  if (type === 'custom-title') {
    const text = stringField({ record, key: 'customTitle' });
    return text === null ? null : sessionLineOf({ facts: { title: { rank: 3, text } } });
  }
  if (type === 'ai-title') {
    const text = stringField({ record, key: 'aiTitle' });
    return text === null ? null : sessionLineOf({ facts: { title: { rank: 2, text } } });
  }
  if (type === 'summary') {
    const text = stringField({ record, key: 'summary' });
    return text === null ? null : sessionLineOf({ facts: { title: { rank: 1, text } } });
  }
  if (type !== 'user' && type !== 'assistant') {
    return null;
  }
  const sourceSessionId = stringField({ record, key: 'sessionId' });
  const message = asRecord({ value: record['message'] });
  if (sourceSessionId === null || message === null) {
    return null;
  }
  if (SKIPPED_FLAGS.some((flag) => record[flag] === true)) {
    return sessionLineOf({ facts: { isIdentifying: true } });
  }
  const text = textBlocksOf({ content: message['content'], types: TEXT_TYPES })
    .filter((block) => type === 'assistant' || !isToolWritten({ text: block }))
    .join('\n\n');
  return sessionLineOf({
    facts: {
      isIdentifying: true,
      sourceSessionId,
      cwd: stringField({ record, key: 'cwd' }),
      gitBranch: stringField({ record, key: 'gitBranch' }),
      message:
        text.trim() === ''
          ? null
          : {
              role: type,
              text,
              at: lineTimeOf({ record }),
              lineId: stringField({ record, key: 'uuid' }),
              source: 'main',
            },
    },
  });
};
