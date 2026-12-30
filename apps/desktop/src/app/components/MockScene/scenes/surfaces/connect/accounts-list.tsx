import { AccountsScene } from './AccountsScene';

export const ACCOUNTS_LIST_SCENES = {
  'accounts-list': () => <AccountsScene look="works" />,
  'accounts-repair': () => <AccountsScene look="repair" />,
  'accounts-first': () => <AccountsScene look="first" />,
  'accounts-no-workspace': () => <AccountsScene look="closed" />,
  'accounts-refused': () => <AccountsScene look="refused" />,
};
