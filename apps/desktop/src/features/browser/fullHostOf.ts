type Params = {
  readonly url: string;
};

export const fullHostOf = ({ url }: Params): string => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};
