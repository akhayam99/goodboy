import type { BrowserPasskeyAsk } from './types';

type Params = {
  readonly ask: Exclude<BrowserPasskeyAsk, { kind: 'choose' | 'repeated' }> | null;
};

type PasskeyLine = {
  readonly title: string;
  readonly button: 'Skip passkey' | 'Dismiss';
};

const UNSUPPORTED_LINE: PasskeyLine = {
  title: "This passkey request can't be answered here. Sign in another way on this page.",
  button: 'Dismiss',
};

const MISSING_LINE: PasskeyLine = {
  title:
    "Your iCloud passkeys can't open in this tab. Press Skip passkey, then choose another way to sign in.",
  button: 'Skip passkey',
};

const MISSED_LINE: PasskeyLine = {
  title: "Your iCloud passkeys can't open in this tab. Choose another way to sign in.",
  button: 'Dismiss',
};

const TOO_SOON_LINE: PasskeyLine = {
  title: 'This site asked for a passkey again too soon. Try again on this page.',
  button: 'Dismiss',
};

const ELSEWHERE_LINE: PasskeyLine = {
  title: 'Another tab is waiting for a passkey. Finish there, then try again here.',
  button: 'Dismiss',
};

export const passkeyLineOf = ({ ask }: Params): PasskeyLine => {
  if (ask === null) {
    return UNSUPPORTED_LINE;
  }
  switch (ask.kind) {
    case 'unsupported':
      return UNSUPPORTED_LINE;
    case 'missing':
      return ask.isWaiting ? MISSING_LINE : MISSED_LINE;
    case 'touch':
      return {
        title: `Use Touch ID or your Mac password to sign in to ${ask.site}.`,
        button: 'Skip passkey',
      };
    case 'tooSoon':
      return TOO_SOON_LINE;
    case 'elsewhere':
      return ELSEWHERE_LINE;
    default: {
      const unknownAsk: never = ask;
      return unknownAsk;
    }
  }
};
