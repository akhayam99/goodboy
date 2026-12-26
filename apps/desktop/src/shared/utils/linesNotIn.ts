type Params = {
  readonly text: string;
  readonly held: string;
};

export const linesNotIn = ({ text, held }: Params): string => {
  const known = new Set(
    held
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== ''),
  );
  const lines = text.trim().split('\n');
  const kept = lines.filter((line) => !known.has(line.trim()));
  if (kept.length === lines.length) {
    return text.trim();
  }
  return kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};
