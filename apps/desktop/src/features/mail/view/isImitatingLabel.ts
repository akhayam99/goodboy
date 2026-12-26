import { MAIL_BAIT_WORDS } from './MAIL_BAIT_WORDS';
import { mailSkeletonOf } from './mailSkeletonOf';

type Params = {
  readonly words: ReadonlyArray<string>;
  readonly names: ReadonlyArray<string>;
};

const MAX_WORDS = 8;
const BAIT: ReadonlySet<string> = new Set(
  MAIL_BAIT_WORDS.map((word) => mailSkeletonOf({ text: word })),
);

export const isImitatingLabel = ({ words, names }: Params): boolean => {
  const folded = words
    .slice(0, MAX_WORDS)
    .map((word) => mailSkeletonOf({ text: word }))
    .filter((word) => word !== '');
  const wanted = new Set(names.map((name) => mailSkeletonOf({ text: name.replaceAll(' ', '') })));
  const whole = folded.join('');
  const core = folded.filter((word) => !BAIT.has(word)).join('');
  if (wanted.has(whole) || wanted.has(core)) {
    return true;
  }
  return [...wanted].some((name) => whole.startsWith(name) && BAIT.has(whole.slice(name.length)));
};
