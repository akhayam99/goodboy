type Params = { readonly address: string };

const MAX_DOMAIN = 253;

export const mailDomainOf = ({ address }: Params): string => {
  const at = address.lastIndexOf('@');
  if (at === -1) {
    return '';
  }
  return address
    .slice(at + 1, at + 1 + MAX_DOMAIN)
    .trim()
    .toLowerCase();
};
