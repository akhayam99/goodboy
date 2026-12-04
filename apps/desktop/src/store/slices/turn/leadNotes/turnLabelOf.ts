type Params = Readonly<{
  entry: Readonly<{ leadSource?: 'user' | 'agent' }>;
  index: number;
}>;

export const turnLabelOf = ({ entry, index }: Params): string => {
  if (entry.leadSource === undefined) {
    return `Turn ${index + 1}:`;
  }
  return `Turn ${index + 1} (${entry.leadSource === 'user' ? 'user' : 'agent'}):`;
};
