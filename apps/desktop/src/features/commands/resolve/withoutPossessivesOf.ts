type Params = {
  readonly spoken: string;
};

const POSSESSIVES: ReadonlySet<string> = new Set([
  'its',
  'his',
  'her',
  'their',
  'sua',
  'suo',
  'sue',
  'suoi',
  'loro',
]);

export const withoutPossessivesOf = ({ spoken }: Params): string => {
  const words = spoken.split(' ').filter((word) => word !== '');
  const kept = words.filter((word) => !POSSESSIVES.has(word.toLowerCase()));
  return kept.length === 0 || kept.length === words.length ? spoken : kept.join(' ');
};
