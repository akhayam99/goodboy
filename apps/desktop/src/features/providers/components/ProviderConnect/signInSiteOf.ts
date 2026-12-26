type Params = {
  readonly url: string | null;
};

export const signInSiteOf = ({ url }: Params): string | null => {
  if (url === null) {
    return null;
  }
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
};
