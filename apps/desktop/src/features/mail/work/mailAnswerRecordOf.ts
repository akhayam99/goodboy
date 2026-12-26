import { isRecord } from '@goodboy/types/helpers';

type Params = { readonly answer: string };

const MAX_ANSWER = 20_000;

export const mailAnswerRecordOf = ({ answer }: Params): Record<string, unknown> | null => {
  const text = answer.slice(0, MAX_ANSWER);
  const open = text.indexOf('{');
  const close = text.lastIndexOf('}');
  if (open === -1 || close <= open) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(text.slice(open, close + 1));
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
};
