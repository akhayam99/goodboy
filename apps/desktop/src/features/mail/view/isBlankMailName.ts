type Params = { readonly name: string };

export const isBlankMailName = ({ name }: Params): boolean =>
  name.trim() === '' || name.includes('@');
