export type SlackAct = 'reply' | 'react';

export type SlackKeyFix = 'let-it-reply' | 'let-it-react' | 'connect-again';

export type SlackFix = SlackKeyFix | 'open-in-slack';

export type SlackMendParams = {
  readonly fix: SlackKeyFix;
};

export type SlackRefusal = {
  readonly text: string;
  readonly fix: SlackFix | null;
  readonly canSendAgain: boolean;
};
