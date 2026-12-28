import { plainText } from '../../../shared/utils/plainText';
import { firstSentenceOf } from '../central/done/firstSentenceOf';

type Params = {
  readonly text: string | null | undefined;
};

export const replyTextOf = ({ text }: Params): string | null => {
  const trimmed = (text ?? '').trim();
  const isStructured = trimmed.startsWith('{') || trimmed.startsWith('[');
  const words = isStructured ? (firstSentenceOf({ text: trimmed }) ?? '') : trimmed;
  const plain = plainText({ text: words });
  return plain === '' ? null : plain;
};
