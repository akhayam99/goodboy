type Params = { readonly name: string };

const MAX_NAME = 120;
const BREAKS = /[^\p{L}\p{M}\p{N}\p{Cf}$|]+/u;

export const mailNameWordsOf = ({ name }: Params): ReadonlyArray<string> =>
  name
    .slice(0, MAX_NAME)
    .split(BREAKS)
    .filter((word) => word !== '');
