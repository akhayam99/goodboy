type Params = {
  readonly text: string;
};

const FOLD_MAX_CHARS = 280;

const BLOCKER_CUES =
  /\b(blocked|denied|declined|refused|failed|failure|cannot|can't|could not|couldn't|unable|needs? you|please|do it yourself|you (?:need|must|should|can|will need))\b/i;

export const isFoldableLeadText = ({ text }: Params): boolean => {
  const trimmed = text.trim();
  return (
    trimmed !== '' &&
    trimmed.length <= FOLD_MAX_CHARS &&
    !trimmed.includes('?') &&
    !BLOCKER_CUES.test(trimmed)
  );
};
