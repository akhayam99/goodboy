import { PREAMBLE_SLOT_TOTAL_BUDGET, type NoteVoices, type SlotKey } from '@goodboy/core/context';
import type { LeadDeliveryPart } from '@goodboy/core/auto';
import { cutAtWord } from '@goodboy/core/cutAtWord';
import { requestLinesOf } from '@goodboy/core/requestLinesOf';
import { DECISION_FIRST_RULE } from '@goodboy/core/decisionFirstRule';
import type { ContextSlot, SessionContextItem, TurnEvent } from '@goodboy/types';
import type { FigmaFrameAccess } from '../../../features/session/figmaLink/figmaFrameAccess';
import { figmaFramePromptLine } from '../../../features/session/figmaLink/figmaFramePromptLine';
import { estimateTokens } from '../../../shared/utils/estimate-tokens';
import { closeOpenFence } from './priorTurns/closeOpenFence';
import { startsWithFence } from './priorTurns/startsWithFence';
import { sharedContextOf } from './sharedContext/sharedContextOf';

const CONTEXT_MARKER_HINT =
  '## context handoff protocol (parsed into the shared context above, seen by every agent, never repeat what is already there)\n' +
  'Decisions above carry a number (`D7`). `<<ctx-decision>>durable decision<</ctx-decision>>` adds one; `<<ctx-decision replaces="D3">>the newer decision<</ctx-decision>>` replaces D3; `<<ctx-decision withdraw="D5">>why it no longer holds<</ctx-decision>>` withdraws D5. A decision you do not name stays. `<<ctx-resolved>>original question text, quoted closely<</ctx-resolved>>` once an open question above is answered, one per question.\n' +
  '`<<ctx-question suggestions="a | b | c" recommended="a" select="one">>question<</ctx-question>>` (the opening tag ends with exactly two angle brackets, `>>`, and the block closes with `<</ctx-question>>`) when the user must answer first: self-contained, what and why in one sentence; `suggestions` = 2 to 4 pipe-separated options when bounded; `recommended` always set, verbatim from suggestions when present; `select="one"` (default, radio) when exactly one option applies, `select="many"` (checkbox) when the user can combine several. A free-text answer stays available in both modes. Add `blocking="true"` only when the answer changes WHAT the output says and cannot be settled from the available material, for example when the goal has two readings that produce different results, two sources contradict each other, or something is needed that only a person has. A preference with a defensible default is never blocking: answer it yourself and record the assumption.\n' +
  DECISION_FIRST_RULE;

type PreamblePartsParams = Readonly<{
  sharedSlots: ReadonlyArray<ContextSlot>;
  slotFilter?: ReadonlyArray<SlotKey>;
  voices?: NoteVoices;
  contextItems?: ReadonlyArray<SessionContextItem>;
  isLead?: boolean;
  figmaFrameUrl?: string | null;
  figmaAccess?: FigmaFrameAccess;
}>;

export const contextPreambleParts = ({
  sharedSlots,
  slotFilter,
  voices,
  contextItems = [],
  isLead = false,
  figmaFrameUrl = null,
  figmaAccess = { kind: 'tools' },
}: PreamblePartsParams): ReadonlyArray<LeadDeliveryPart> => {
  const shared = sharedContextOf({
    slots: sharedSlots,
    slotFilter,
    isLead,
    ...(voices !== undefined && { voices }),
  });
  const roleNotes =
    contextItems.length > 0
      ? [
          '## notes for your role',
          ...contextItems.map((item) => `- ${item.title}: ${item.text}`),
        ].join('\n')
      : '';
  const figma = {
    name: 'figma',
    text:
      figmaFrameUrl === null
        ? ''
        : figmaFramePromptLine({ url: figmaFrameUrl, access: figmaAccess, isLead }),
  };
  if (import.meta.env.DEV && !isLead && shared.text.length > PREAMBLE_SLOT_TOTAL_BUDGET * 0.8) {
    console.debug('[context-preamble] serialized slot budget usage', {
      totalChars: shared.text.length,
      slotChars: Object.fromEntries(shared.parts.map((part) => [part.key, part.text.length])),
    });
  }
  return [
    { name: 'shared', text: shared.text },
    figma,
    { name: 'notes', text: roleNotes },
    { name: 'markers', text: CONTEXT_MARKER_HINT },
  ];
};

const PRIOR_TURNS_HEADER = '## prior turns (this conversation, most recent last)';

export const PRIOR_TURNS_BUDGET_TOKENS = 8000;

const PINNED_REQUEST_SHARE = 0.25;
const CHARS_PER_TOKEN = 4;
const MARKER_ROOM_CHARS = 60;
const MIN_KEPT_CHARS = 40;
const LEFT_OUT_REQUESTS_SHARE = 0.125;
const LEFT_OUT_HEAD_CHARS = 400;
const LEFT_OUT_NEWEST_CHARS = 400;
const LEFT_OUT_OLDER_CHARS = 120;

type PriorTurnLabel = 'user' | 'assistant' | 'workflow handoff (carried forward)';

type PriorTurnLine = {
  readonly label: PriorTurnLabel;
  readonly text: string;
};

type PriorTurnsParams = {
  readonly transcripts: ReadonlyArray<TurnEvent>;
  readonly maxTokens: number;
};

type LineParams = {
  readonly line: PriorTurnLine;
};

type TranscriptParams = {
  readonly transcripts: ReadonlyArray<TurnEvent>;
};

type ShortenParams = {
  readonly line: PriorTurnLine;
  readonly maxTokens: number;
};

export type PriorTurns = {
  readonly text: string;
  readonly carried: number;
  readonly leftOut: number;
  readonly isShortened: boolean;
};

const NO_PRIOR_TURNS: PriorTurns = { text: '', carried: 0, leftOut: 0, isShortened: false };

const formatLine = ({ line }: LineParams): string =>
  `${line.label}:${startsWithFence({ text: line.text }) ? '\n' : ' '}${line.text}`;

const shorten = ({ line, maxTokens }: ShortenParams): string | null => {
  const roomChars = maxTokens * CHARS_PER_TOKEN - line.label.length - 2 - MARKER_ROOM_CHARS;
  if (roomChars < MIN_KEPT_CHARS) {
    return null;
  }
  const cut = cutAtWord({ text: line.text, max: roomChars });
  return `${line.label}:\n${closeOpenFence({ text: cut })}\n[shortened: ${line.text.length - cut.length} characters left out]`;
};

const groupPriorTurns = ({ transcripts }: TranscriptParams): ReadonlyArray<PriorTurnLine> => {
  const grouped: PriorTurnLine[] = [];
  let pendingAssistant = '';
  const flushAssistant = (): void => {
    if (pendingAssistant.length > 0) {
      grouped.push({ label: 'assistant', text: pendingAssistant });
      pendingAssistant = '';
    }
  };
  for (const ev of transcripts) {
    if (ev.kind === 'user_text') {
      flushAssistant();
      grouped.push({ label: 'user', text: ev.text });
      continue;
    }
    if (ev.kind === 'assistant_text') {
      pendingAssistant += ev.delta;
      continue;
    }
    if (ev.kind === 'step_transition') {
      flushAssistant();
      grouped.push({
        label: 'workflow handoff (carried forward)',
        text: ev.carryForwardContext,
      });
    }
  }
  flushAssistant();
  return grouped
    .map((line) => ({ label: line.label, text: line.text.trim() }))
    .filter((line) => line.text.length > 0);
};

type NewestParams = {
  readonly lines: ReadonlyArray<PriorTurnLine>;
  readonly oldestWalked: number;
  readonly budget: number;
};

type NewestTurns = {
  readonly kept: ReadonlyArray<string>;
  readonly isCut: boolean;
};

const newestTurnsOf = ({ lines, oldestWalked, budget }: NewestParams): NewestTurns => {
  const kept: string[] = [];
  let left = budget;
  for (let index = lines.length - 1; index >= oldestWalked; index -= 1) {
    const line = lines[index]!;
    const formatted = formatLine({ line });
    const cost = estimateTokens(formatted);
    if (cost <= left) {
      left -= cost;
      kept.unshift(formatted);
      continue;
    }
    const cut = index === lines.length - 1 ? shorten({ line, maxTokens: left }) : null;
    return cut === null ? { kept, isCut: false } : { kept: [cut], isCut: true };
  }
  return { kept, isCut: false };
};

type LeftOutParams = {
  readonly lines: ReadonlyArray<PriorTurnLine>;
  readonly maxTokens: number;
};

const leftOutRequestsOf = ({ lines, maxTokens }: LeftOutParams): ReadonlyArray<string> => {
  const total = Math.max(0, maxTokens * CHARS_PER_TOKEN - LEFT_OUT_HEAD_CHARS);
  const requests = requestLinesOf({
    requests: lines.filter((line) => line.label === 'user').map((line) => line.text),
    newestChars: Math.min(LEFT_OUT_NEWEST_CHARS, total),
    olderChars: LEFT_OUT_OLDER_CHARS,
    total,
  });
  return requests.lines.length === 0
    ? []
    : [
        'What the user asked in them, oldest first:',
        ...(requests.leftOut === 0 ? [] : [`[${requests.leftOut} older requests left out]`]),
        ...requests.lines.map((line) => `- ${line}`),
      ];
};

export const buildPriorTurnsBlock = ({ transcripts, maxTokens }: PriorTurnsParams): PriorTurns => {
  const lines = groupPriorTurns({ transcripts });
  if (lines.length === 0) {
    return NO_PRIOR_TURNS;
  }

  const firstUser = lines.findIndex((line) => line.label === 'user');
  const pinnedLine = firstUser >= 0 && firstUser < lines.length - 1 ? lines[firstUser]! : null;
  const pinnedWhole = pinnedLine === null ? null : formatLine({ line: pinnedLine });
  const pinnedShare = Math.floor(maxTokens * PINNED_REQUEST_SHARE);
  const pinned =
    pinnedLine === null || pinnedWhole === null
      ? null
      : estimateTokens(pinnedWhole) <= pinnedShare
        ? pinnedWhole
        : shorten({ line: pinnedLine, maxTokens: pinnedShare });
  const isPinnedShortened = pinned !== null && pinned !== pinnedWhole;

  const oldestWalked = pinned === null ? 0 : firstUser + 1;
  const turnsRoom = maxTokens - (pinned === null ? 0 : estimateTokens(pinned));
  const requestsRoom = Math.floor(maxTokens * LEFT_OUT_REQUESTS_SHARE);
  const whole = newestTurnsOf({ lines, oldestWalked, budget: turnsRoom });
  const isAllKept = whole.kept.length === lines.length - oldestWalked;
  const { kept, isCut } = isAllKept
    ? whole
    : newestTurnsOf({ lines, oldestWalked, budget: turnsRoom - requestsRoom });
  const isShortened = isPinnedShortened || isCut;
  const carried = kept.length + (pinned === null ? 0 : 1);
  if (carried === 0) {
    return { ...NO_PRIOR_TURNS, leftOut: lines.length };
  }
  const leftOut = lines.length - carried;
  const gap =
    leftOut > 0
      ? [
          [
            `[${leftOut} older turns left out]`,
            ...leftOutRequestsOf({
              lines: lines.slice(oldestWalked, lines.length - kept.length),
              maxTokens: requestsRoom,
            }),
          ].join('\n'),
        ]
      : [];
  const parts = [...(pinned === null ? [] : [pinned]), ...gap, ...kept];
  return {
    text: `${PRIOR_TURNS_HEADER}\n${parts.join('\n\n')}`,
    carried,
    leftOut,
    isShortened,
  };
};
