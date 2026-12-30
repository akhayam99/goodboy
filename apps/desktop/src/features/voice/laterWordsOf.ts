type Params = {
  readonly heard: string;
  readonly kept: string;
};

export const laterWordsOf = ({ heard, kept }: Params): string => {
  if (kept === '') {
    return heard;
  }
  if (heard.startsWith(kept)) {
    return heard.slice(kept.length).trimStart();
  }
  const count = kept.split(/\s+/u).filter((word) => word !== '').length;
  return heard
    .split(/\s+/u)
    .filter((word) => word !== '')
    .slice(count)
    .join(' ');
};
