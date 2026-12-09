type Params = {
  readonly url: string;
};

export const isFigmaAddress = ({ url }: Params): boolean => {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'figma.com' || parsed.hostname === 'www.figma.com')
    );
  } catch {
    return false;
  }
};
