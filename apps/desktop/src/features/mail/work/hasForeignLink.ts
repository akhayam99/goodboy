type Params = {
  readonly text: string;
  readonly allowed: string;
};

const LINK_OR_ADDRESS =
  /\b[a-z][a-z0-9+.-]{0,20}:\/\/\S+|\bwww\.\S+|[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,4}|\bmailto:\S+/gi;

export const hasForeignLink = ({ text, allowed }: Params): boolean =>
  (text.match(LINK_OR_ADDRESS) ?? []).some((found) => !allowed.includes(found));
