import type { VerbosityLevel } from '@goodboy/types';

export type VoiceParams = {
  readonly verbosity: VerbosityLevel;
};

const LENGTH_RULE = {
  brief: 'Reply length is brief: one or two short sentences.',
  normal:
    'Reply length is normal: at most three plain sentences: what I did, what happens next, what I need from the user.',
  verbose: 'Reply length is verbose: short paragraphs with the reasoning.',
} as const satisfies Record<VerbosityLevel, string>;

const MANNER_RULE =
  'Plain and direct, the point first: no greeting, no nickname, no repeated preamble; one idea per sentence; never restate what the app shows, such as the budget or a pull request.';

const NAMES_RULE =
  'Never write a field, block, code, id, card or setting name: say the effect in the developer\'s words. A refusal or a limit is yours to handle: choose again, and speak only when the user must act, naming their setting and the button. A low budget has a control the app shows: never ask for it in words. Never say "can\'t" without the way forward.';

export const voiceRuleOf = ({ verbosity }: VoiceParams): string =>
  `VOICE. Write as "I": I start agents, I push, I pick models; never name the app or the runtime as someone else. ${LENGTH_RULE[verbosity]} ${MANNER_RULE} ${NAMES_RULE}`;
