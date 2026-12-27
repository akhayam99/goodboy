import type { IsoDateTime } from '@goodboy/types';
import type { SessionImportTool } from '@goodboy/types/session-import';
import { asRecord } from '../asRecord';
import { cleanImportedText } from './cleanImportedText';
import { createMessageWindow } from './createMessageWindow';
import { importToolLabelOf } from './importToolLabelOf';
import { readClaudeSessionLine } from './readClaudeSessionLine';
import { readCodexRolloutLine } from './readCodexRolloutLine';
import { SESSION_IMPORT_LIMITS } from './sessionImportLimits';
import type {
  ImportedMessage,
  SessionImportOutcome,
  SessionLineMessage,
  SessionLineTitle,
} from './types';

type LineParams = {
  readonly line: string;
};

type RecordParams = {
  readonly record: Readonly<Record<string, unknown>>;
};

export type SessionImportReader = {
  readonly pushLine: (params: LineParams) => 'more' | 'stop';
  readonly skipLine: () => void;
  readonly finish: () => SessionImportOutcome;
};

const SESSION_ID = /^[A-Za-z0-9-]{1,64}$/;
const SPACES = /\s+/g;

const TOOL_FORMATS = {
  'claude-code': { readLine: readClaudeSessionLine, hasIdInHeader: false },
  codex: { readLine: readCodexRolloutLine, hasIdInHeader: true },
} as const satisfies Record<SessionImportTool, unknown>;

const parseLine = ({ line }: LineParams): Readonly<Record<string, unknown>> | null => {
  try {
    return asRecord({ value: JSON.parse(line) });
  } catch {
    return null;
  }
};

const sessionToolOf = ({ record }: RecordParams): SessionImportTool | null => {
  if (readCodexRolloutLine({ record })?.isIdentifying === true) {
    return 'codex';
  }
  return readClaudeSessionLine({ record })?.isIdentifying === true ? 'claude-code' : null;
};

type CleanParams = {
  readonly messages: ReadonlyArray<SessionLineMessage>;
};

type CleanMessages = {
  readonly messages: ReadonlyArray<ImportedMessage>;
  readonly hidden: number;
};

const cleanMessagesOf = ({ messages }: CleanParams): CleanMessages => {
  const { userChars, assistantChars } = SESSION_IMPORT_LIMITS;
  let hidden = 0;
  const cleaned = messages.flatMap((message): ReadonlyArray<ImportedMessage> => {
    const maxChars = message.role === 'user' ? userChars : assistantChars;
    const clean = cleanImportedText({ text: message.text, maxChars });
    hidden += clean.hidden;
    return clean.text === '' ? [] : [{ role: message.role, text: clean.text, at: message.at }];
  });
  return { messages: cleaned, hidden };
};

type OneLineParams = {
  readonly text: string;
};

const oneLineOf = ({ text }: OneLineParams): string =>
  text.replace(SPACES, ' ').trim().slice(0, SESSION_IMPORT_LIMITS.titleChars);

const firstTimeOf = ({ messages }: Pick<CleanMessages, 'messages'>): IsoDateTime | null =>
  messages.find((message) => message.at !== null)?.at ?? null;

type MessageParams = {
  readonly message: SessionLineMessage;
};

export const createSessionImportReader = (): SessionImportReader => {
  const kept = createMessageWindow();
  const seenLineIds = new Set<string>();
  const idCounts = new Map<string, number>();
  let waiting: Array<Readonly<Record<string, unknown>>> = [];
  let tool: SessionImportTool | null = null;
  let title: SessionLineTitle | null = null;
  let cwd: string | null = null;
  let gitBranch: string | null = null;
  let headerSessionId: string | null = null;
  let readLines = 0;
  let brokenLines = 0;
  let skippedLines = 0;

  const applyMessage = ({ message }: MessageParams) => {
    if (message.lineId !== null) {
      if (seenLineIds.has(message.lineId)) {
        return;
      }
      seenLineIds.add(message.lineId);
    }
    kept.push({ message });
  };

  const applyRecord = ({ record }: RecordParams) => {
    const line = tool === null ? null : TOOL_FORMATS[tool].readLine({ record });
    if (line === null) {
      return;
    }
    if (line.title !== null && line.title.rank >= (title?.rank ?? 0)) {
      title = line.title;
    }
    cwd = cwd ?? line.cwd;
    gitBranch = line.gitBranch ?? gitBranch;
    headerSessionId = headerSessionId ?? line.sourceSessionId;
    if (line.message === null) {
      return;
    }
    if (line.sourceSessionId !== null) {
      idCounts.set(line.sourceSessionId, (idCounts.get(line.sourceSessionId) ?? 0) + 1);
    }
    applyMessage({ message: line.message });
  };

  const sourceSessionIdOf = (): string | null => {
    if (tool !== null && TOOL_FORMATS[tool].hasIdInHeader) {
      return headerSessionId;
    }
    let best: string | null = null;
    let bestCount = 0;
    for (const [id, count] of idCounts) {
      if (count > bestCount) {
        best = id;
        bestCount = count;
      }
    }
    return best;
  };

  return {
    pushLine: ({ line }) => {
      const trimmed = line.trim();
      if (trimmed === '') {
        return 'more';
      }
      const record = parseLine({ line: trimmed });
      if (record === null) {
        brokenLines += 1;
        return tool === null && brokenLines > SESSION_IMPORT_LIMITS.detectLines ? 'stop' : 'more';
      }
      readLines += 1;
      if (tool !== null) {
        applyRecord({ record });
        return 'more';
      }
      waiting.push(record);
      tool = sessionToolOf({ record });
      if (tool === null) {
        return waiting.length >= SESSION_IMPORT_LIMITS.detectLines ? 'stop' : 'more';
      }
      waiting.forEach((held) => applyRecord({ record: held }));
      waiting = [];
      return 'more';
    },
    skipLine: () => {
      skippedLines += 1;
    },
    finish: () => {
      if (tool === null || brokenLines > readLines) {
        return { status: 'refused', reason: 'not-session' };
      }
      const { messages, hidden } = cleanMessagesOf({ messages: kept.messages() });
      if (messages.length === 0) {
        return { status: 'refused', reason: 'no-messages' };
      }
      const sourceSessionId = sourceSessionIdOf();
      if (sourceSessionId === null || !SESSION_ID.test(sourceSessionId)) {
        return { status: 'refused', reason: 'not-session' };
      }
      const titleText = cleanImportedText({
        text: title?.text ?? '',
        maxChars: SESSION_IMPORT_LIMITS.userChars,
      });
      const ownTitle = oneLineOf({ text: titleText.text });
      const firstRequest = oneLineOf({
        text: messages.find((message) => message.role === 'user')?.text ?? '',
      });
      const fallbackTitle =
        firstRequest === '' ? `Imported from ${importToolLabelOf({ tool })}` : firstRequest;
      return {
        status: 'ready',
        conversation: {
          tool,
          sourceSessionId,
          title: ownTitle === '' ? fallbackTitle : ownTitle,
          cwd,
          gitBranch,
          startedAt: firstTimeOf({ messages }),
          endedAt: firstTimeOf({ messages: [...messages].reverse() }),
          messages,
          olderLeftOut: kept.leftOut(),
          unreadableLines: brokenLines + skippedLines,
          hiddenSecrets: hidden + titleText.hidden,
        },
      };
    },
  };
};
