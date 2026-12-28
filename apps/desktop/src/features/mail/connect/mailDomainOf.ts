type Params = { readonly address: string };

export const mailDomainOf = ({ address }: Params): string | null => {
  const trimmed = address.trim().toLowerCase();
  const [local = '', domain = '', ...rest] = trimmed.split('@');
  const labels = domain.split('.');
  const isPlain =
    rest.length === 0 &&
    local !== '' &&
    !/[\s,;:<>()[\]"\\]/.test(trimmed) &&
    labels.length > 1 &&
    labels.every((label) => label !== '');
  return isPlain ? domain : null;
};
