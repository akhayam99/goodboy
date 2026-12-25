type Params = { readonly address: string };

const HOSTS: ReadonlyMap<string, string> = new Map([
  ['gmail.com', 'imap.gmail.com'],
  ['googlemail.com', 'imap.gmail.com'],
  ['icloud.com', 'imap.mail.me.com'],
  ['me.com', 'imap.mail.me.com'],
  ['mac.com', 'imap.mail.me.com'],
]);

export const mailHostOf = ({ address }: Params): string =>
  HOSTS.get(
    address
      .slice(address.lastIndexOf('@') + 1)
      .trim()
      .toLowerCase(),
  ) ?? '';
