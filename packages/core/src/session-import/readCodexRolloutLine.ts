import { asRecord } from '../asRecord';
import { lineTimeOf } from './lineTimeOf';
import { sessionLineOf } from './sessionLineOf';
import { stringField } from './stringField';
import { textBlocksOf } from './textBlocksOf';
import type { ImportedRole, SessionLine, SessionLineMessage } from './types';

type Params = {
  readonly record: Readonly<Record<string, unknown>>;
};

const TEXT_TYPES: ReadonlySet<string> = new Set(['input_text', 'output_text']);

const INJECTED_PREFIXES = [
  '<environment_context>',
  '<user_instructions>',
  '<INSTRUCTIONS>',
  '# AGENTS.md instructions',
] as const;

type TextParams = {
  readonly text: string;
};

const isInjected = ({ text }: TextParams): boolean => {
  const start = text.trimStart();
  return INJECTED_PREFIXES.some((prefix) => start.startsWith(prefix));
};

type MessageParams = Params & {
  readonly role: ImportedRole;
  readonly text: string | null;
  readonly source: SessionLineMessage['source'];
};

const messageLineOf = ({ record, role, text, source }: MessageParams): SessionLine | null =>
  text === null || text.trim() === ''
    ? null
    : sessionLineOf({
        facts: {
          message: { role, text, at: lineTimeOf({ record }), lineId: null, source },
        },
      });

export const readCodexRolloutLine = ({ record }: Params): SessionLine | null => {
  const type = stringField({ record, key: 'type' });
  const payload = asRecord({ value: record['payload'] });
  if (payload === null) {
    return null;
  }
  if (type === 'session_meta') {
    const sourceSessionId = stringField({ record: payload, key: 'id' });
    return sourceSessionId === null
      ? null
      : sessionLineOf({
          facts: {
            isIdentifying: true,
            sourceSessionId,
            cwd: stringField({ record: payload, key: 'cwd' }),
            gitBranch: stringField({ record: asRecord({ value: payload['git'] }), key: 'branch' }),
          },
        });
  }
  const kind = stringField({ record: payload, key: 'type' });
  if (type === 'event_msg' && kind === 'user_message') {
    return messageLineOf({
      record,
      role: 'user',
      text: stringField({ record: payload, key: 'message' }),
      source: 'main',
    });
  }
  if (type === 'event_msg' && kind === 'agent_message') {
    return messageLineOf({
      record,
      role: 'assistant',
      text: stringField({ record: payload, key: 'message' }),
      source: 'fallback',
    });
  }
  if (type !== 'response_item' || kind !== 'message') {
    return null;
  }
  const role = stringField({ record: payload, key: 'role' });
  const blocks = textBlocksOf({ content: payload['content'], types: TEXT_TYPES });
  if (role === 'assistant') {
    return messageLineOf({ record, role, text: blocks.join('\n\n'), source: 'main' });
  }
  if (role === 'user') {
    const text = blocks.filter((block) => !isInjected({ text: block })).join('\n\n');
    return messageLineOf({ record, role, text, source: 'fallback' });
  }
  return null;
};
