type Params = { readonly askKey: string };

export const lookKeyOf = ({ askKey }: Params): string => `look:${askKey}`;
