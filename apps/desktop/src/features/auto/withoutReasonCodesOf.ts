import {
  AUTO_INFRASTRUCTURE_REASONS,
  infrastructurePhraseOf,
} from '@goodboy/core/auto/infrastructure-reason';
import { REASON_CODES, delegationReasonTextOf } from './delegationReasonTextOf';

type Params = {
  readonly text: string;
};

const CODES: ReadonlyArray<string> = [
  ...new Set([...REASON_CODES, ...AUTO_INFRASTRUCTURE_REASONS]),
];

const ALTERNATION = CODES.join('|');

const BRACKETED = new RegExp(` ?[(\\[](?:${ALTERNATION})[)\\]]`, 'g');

const BARE = new RegExp(`\\b(?:${CODES.filter((code) => code.includes('_')).join('|')})\\b`, 'g');

type ReasonSentenceParams = {
  readonly code: string;
};

const reasonSentenceOf = ({ code }: ReasonSentenceParams): string => {
  const sentence =
    delegationReasonTextOf({ reason: code }) ??
    infrastructurePhraseOf({ reason: code }) ??
    code.replaceAll('_', ' ');
  const plain = sentence.endsWith('.') ? sentence.slice(0, -1) : sentence;
  return `${plain.charAt(0).toLowerCase()}${plain.slice(1)}`;
};

export const withoutReasonCodesOf = ({ text }: Params): string =>
  text.replace(BRACKETED, '').replace(BARE, (code) => reasonSentenceOf({ code }));
