type Params = { readonly refs: ReadonlyArray<string> };

const MAX_REFS = 50;

export const mailDraftRefsOf = ({ refs }: Params): ReadonlyArray<string> =>
  refs.length <= MAX_REFS ? refs : [...refs.slice(0, 1), ...refs.slice(1 - MAX_REFS)];
