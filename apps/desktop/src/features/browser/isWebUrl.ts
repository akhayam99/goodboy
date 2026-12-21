type Params = {
  readonly url: string;
};

export const isWebUrl = ({ url }: Params): boolean =>
  url.startsWith('http://') || url.startsWith('https://');
