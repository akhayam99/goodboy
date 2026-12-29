type Params = { readonly host: string };

const MAX_HOST = 36;

export const shownHostOf = ({ host }: Params): string =>
  host.length <= MAX_HOST ? host : `\u2026${host.slice(1 - MAX_HOST)}`;
