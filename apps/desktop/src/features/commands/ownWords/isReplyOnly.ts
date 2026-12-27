import { hasPointer } from './hasPointer';
import { wordSpansOf } from './wordSpansOf';

type Params = {
  readonly text: string;
};

const FEW_WORDS = 2;
const YES = /^(?:s[iì]|yes|yeah|ok|okay|va\s+bene|sure|certo|procedi|go\s+ahead|no)(?![\p{L}])/iu;
const SEND_IT =
  /^(?:manda|invia|scrivi)(?:glie)?l[oaie](?!\p{L})|^send\s+(?:it|that|this|them)(?!\p{L})/iu;

export const isReplyOnly = ({ text }: Params): boolean => {
  const said = text.trim();
  return (
    SEND_IT.test(said) ||
    (YES.test(said) &&
      (hasPointer({ text: said }) || wordSpansOf({ text: said }).length <= FEW_WORDS))
  );
};
