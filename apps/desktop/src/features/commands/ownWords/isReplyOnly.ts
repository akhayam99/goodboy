import { wordSpansOf } from './wordSpansOf';

type Params = {
  readonly text: string;
};

const REPLY_WORDS: ReadonlySet<string> = new Set([
  'si',
  'yes',
  'yeah',
  'yep',
  'ok',
  'okay',
  'va',
  'bene',
  'sure',
  'certo',
  'perfetto',
  'perfect',
  'great',
  'procedi',
  'vai',
  'avanti',
  'dai',
  'go',
  'ahead',
  'do',
  'it',
  'that',
  'this',
  'fallo',
  'pure',
  'please',
  'grazie',
  'thanks',
  'send',
  'mandalo',
  'mandala',
  'mandaglielo',
  'invialo',
  'scriviglielo',
]);

const TO_WHOM = /(?:\s+(?:al|to\s+the)\s+(?:suo\s+)?lead)(?=[\s,.!]|$)/giu;

export const isReplyOnly = ({ text }: Params): boolean => {
  const words = wordSpansOf({ text: text.replace(TO_WHOM, ' ') });
  return words.length > 0 && words.every(({ word }) => REPLY_WORDS.has(word));
};
