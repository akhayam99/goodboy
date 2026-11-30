type Params = {
  readonly text: string;
  readonly max?: number;
  readonly tail?: number;
};

export const oneLine = ({ text, max, tail }: Params): string => {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (max === undefined || flat.length <= max) {
    return flat;
  }
  if (tail === undefined) {
    return `${flat.slice(0, max)}...`;
  }
  return `${flat.slice(0, max - tail)} ... ${flat.slice(-tail)}`;
};
