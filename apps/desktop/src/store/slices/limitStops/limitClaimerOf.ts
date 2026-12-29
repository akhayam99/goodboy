type Params = {
  readonly launchId: string | null;
  readonly label: string;
};

export const limitClaimerOf = ({ launchId, label }: Params): string => `${launchId ?? ''}/${label}`;
