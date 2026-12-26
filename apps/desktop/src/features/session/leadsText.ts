type Params = {
  readonly count: number;
};

export const leadsText = ({ count }: Params): string => (count > 1 ? `${count} Leads` : 'the Lead');
