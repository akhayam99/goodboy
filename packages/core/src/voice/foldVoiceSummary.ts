import { untrustedBlock } from '../untrustedBlock';
import { turnLineOf } from './turnLineOf';
import { VOICE_SUMMARY_MAX } from './voiceSummaryMax';
import type { VoiceComplete, VoiceContextTurn, VoicePrompt } from './voiceTypes';

type Params = {
  readonly summary: string;
  readonly turns: ReadonlyArray<VoiceContextTurn>;
  readonly complete: VoiceComplete;
};

type PromptParams = {
  readonly summary: string;
  readonly turns: ReadonlyArray<VoiceContextTurn>;
};

type TextParams = {
  readonly text: string;
};

const SYSTEM = [
  'You keep a short running summary of what a developer talked about with a desktop coding app.',
  `Answer with the new summary only, plain text, at most ${VOICE_SUMMARY_MAX} characters, no list, no quotes.`,
  'Keep the names of sessions, pull requests, agents, workflows and projects the developer talked about, and what was done to them.',
  'Keep what is still open: a question that got no reply, a request that failed or was not done, a change that waits for a yes.',
  'Each turn starts with its day and hour. Keep the day and hour of what matters, so a later reader knows what is old.',
  'Drop small talk. Keep the language of the summary you were given, or English when there is none.',
].join('\n');

const foldPromptOf = ({ summary, turns }: PromptParams): VoicePrompt => {
  const lines = turns.map((turn) => turnLineOf({ turn, isNewest: false, isForSummary: true }));
  return {
    systemPrompt: SYSTEM,
    userMessage: [
      summary.trim() === ''
        ? 'Summary so far: none'
        : `Summary so far:\n${untrustedBlock({ source: 'the summary so far', text: summary.trim() })}`,
      '',
      'Turns to fold in, oldest first:',
      untrustedBlock({ source: 'the conversation', text: lines.join('\n') }),
    ].join('\n'),
  };
};

const unfence = ({ text }: TextParams): string => {
  const trimmed = text.trim();
  if (!trimmed.startsWith('`')) {
    return trimmed;
  }
  const body = trimmed.slice(trimmed.indexOf('\n') + 1);
  let end = body.length;
  while (end > 0 && body[end - 1] === '`') {
    end -= 1;
  }
  return body.slice(0, end);
};

const summaryLineOf = ({ text }: TextParams): string => {
  const flat = unfence({ text }).split(/\s+/).join(' ').trim();
  const unquoted =
    flat.length > 1 && flat.startsWith('"') && flat.endsWith('"') ? flat.slice(1, -1) : flat;
  if (unquoted.length <= VOICE_SUMMARY_MAX) {
    return unquoted;
  }
  const cut = unquoted.slice(0, VOICE_SUMMARY_MAX - 1);
  const space = cut.lastIndexOf(' ');
  return `${space > VOICE_SUMMARY_MAX / 2 ? cut.slice(0, space) : cut}…`;
};

export const foldVoiceSummary = async ({ summary, turns, complete }: Params): Promise<string> => {
  const text = summaryLineOf({
    text: await complete({ prompt: foldPromptOf({ summary, turns }) }),
  });
  if (text === '') {
    throw new Error('The model gave an empty summary.');
  }
  return text;
};
