import type { SlackAct, SlackRefusal } from './slackRefusalTypes';

type Params = {
  readonly act: SlackAct;
};

export const slackNoRightOf = ({ act }: Params): SlackRefusal =>
  act === 'react'
    ? { text: "This key can't add reactions", fix: 'let-it-react', canSendAgain: false }
    : { text: "This key can't send messages", fix: 'let-it-reply', canSendAgain: false };
