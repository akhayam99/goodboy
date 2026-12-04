type Params = Readonly<{
  entries: ReadonlyArray<Readonly<{ leadSource?: 'user' | 'agent' }>>;
}>;

export const mergedLeadSourceOf = ({ entries }: Params): { leadSource?: 'user' | 'agent' } => {
  if (entries.every((entry) => entry.leadSource === undefined)) {
    return {};
  }
  return { leadSource: entries.some((entry) => entry.leadSource === 'user') ? 'user' : 'agent' };
};
