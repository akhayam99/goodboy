type Params = {
  readonly area: string;
};

const AREA_NAMES: Readonly<Record<string, string>> = {
  sessions: 'Sessions',
  lead: 'Lead',
  pullRequests: 'Branches and PRs',
  reviews: 'Reviews',
  changes: 'Changes',
  storage: 'Storage',
  meetings: 'Meetings',
  terminal: 'Terminal',
  look: 'Look',
  navigation: 'Navigation',
};

export const voiceAreaNameOf = ({ area }: Params): string => {
  const known = AREA_NAMES[area];
  if (known !== undefined) {
    return known;
  }
  const words = area.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};
