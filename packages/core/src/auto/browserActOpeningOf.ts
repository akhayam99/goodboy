type Params = {
  readonly tabId: string;
  readonly site: string;
};

export const browserActOpeningOf = ({ tabId, site }: Params): string =>
  `**Browser** The person lets you click and type in tab ${tabId} on ${site}.`;
