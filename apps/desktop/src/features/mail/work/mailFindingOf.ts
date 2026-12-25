import { cleanAnswerText } from './cleanAnswerText';
import { cutText } from './cutText';

type Params = { readonly answer: string };

const MARKER = 'Answer:';
const MAX_FINDING = 600;

export const mailFindingOf = ({ answer }: Params): string | null => {
  const at = answer.lastIndexOf(MARKER);
  const said = cleanAnswerText({ text: at === -1 ? answer : answer.slice(at + MARKER.length) });
  return said === '' ? null : cutText({ text: said, max: MAX_FINDING });
};
