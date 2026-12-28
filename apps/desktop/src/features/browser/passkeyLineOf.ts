import type { BrowserPasskeyAsk } from './types';

type Params = {
  readonly ask: Extract<BrowserPasskeyAsk, { kind: 'missing' | 'elsewhere' }> | null;
};

type PasskeyLine = {
  readonly title: string;
  readonly button: 'Skip passkey' | 'Dismiss';
};

export const passkeyLineOf = ({ ask }: Params): PasskeyLine => {
  if (ask === null) {
    return {
      title: "This passkey request can't be answered here. Sign in another way on this page.",
      button: 'Dismiss',
    };
  }
  if (ask.kind === 'elsewhere') {
    return {
      title: 'Another tab is waiting for a passkey. Finish there, then try again here.',
      button: 'Dismiss',
    };
  }
  if (!ask.isWaiting) {
    return {
      title: "Your iCloud passkeys can't open in this tab. Choose another way to sign in.",
      button: 'Dismiss',
    };
  }
  return {
    title:
      "Your iCloud passkeys can't open in this tab. Press Skip passkey, then choose another way to sign in.",
    button: 'Skip passkey',
  };
};
