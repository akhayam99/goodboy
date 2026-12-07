type Params = {
  readonly text: string;
};

const FOLD_MAX_CHARS = 280;

export const isFoldableLeadText = ({ text }: Params): boolean => {
  const trimmed = text.trim();
  return trimmed !== '' && trimmed.length <= FOLD_MAX_CHARS && !trimmed.includes('?');
};
