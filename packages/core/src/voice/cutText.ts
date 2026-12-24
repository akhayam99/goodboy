type Params = {
  readonly text: string;
  readonly max: number;
};

export const cutText = ({ text, max }: Params): string => {
  const flat = text.split(/\s+/).join(' ').trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
};
