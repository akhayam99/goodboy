import { cleanAnswerText } from './cleanAnswerText';
import { cutText } from '../../../shared/utils/maskSecrets/cutText';

type Params = { readonly answer: string };

const MARKER = 'Answer:';
const MAX_FINDING = 1500;

export const mailCodeFindingOf = ({ answer }: Params): string | null => {
  const at = answer.lastIndexOf(MARKER);
  const said = at === -1 ? answer : answer.slice(at + MARKER.length);
  const text = cleanAnswerText({ text: said.replaceAll('**', '') });
  return text === '' ? null : cutText({ text, max: MAX_FINDING });
};
