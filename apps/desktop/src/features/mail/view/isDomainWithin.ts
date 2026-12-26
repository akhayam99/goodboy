type Params = {
  readonly domain: string;
  readonly parent: string;
};

export const isDomainWithin = ({ domain, parent }: Params): boolean =>
  domain === parent || domain.endsWith(`.${parent}`);
