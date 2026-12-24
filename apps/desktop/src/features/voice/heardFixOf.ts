import { editDistanceOf } from '../commands/resolve/editDistanceOf';
import { wordsOf } from '../commands/resolve/wordsOf';

type Params = {
  readonly raw: string;
  readonly heard: string | undefined;
};

const HEARD_FIX_LIMITS = {
  changedShare: 0.3,
  changedFloor: 2,
  addedWords: 1,
} as const;

export const heardFixOf = ({ raw, heard }: Params): string | null => {
  const fixed = (heard ?? '').trim();
  if (fixed === '' || fixed === raw.trim()) {
    return null;
  }
  const before = wordsOf({ text: raw });
  const after = wordsOf({ text: fixed });
  if (after.length === 0 || after.length > before.length + HEARD_FIX_LIMITS.addedWords) {
    return null;
  }
  const from = before.join(' ');
  const allowed = Math.max(
    HEARD_FIX_LIMITS.changedFloor,
    Math.floor(from.length * HEARD_FIX_LIMITS.changedShare),
  );
  return editDistanceOf({ a: from, b: after.join(' '), max: allowed }) > allowed ? null : fixed;
};
