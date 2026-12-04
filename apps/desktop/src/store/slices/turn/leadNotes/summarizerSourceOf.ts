import { userMessagesOfDelivery } from '@goodboy/core/auto';

type Params = Readonly<{
  isLeadTurn: boolean;
  userTurnText: string;
  resolvedPrompt: string;
}>;

export type SummarizerSource = Readonly<{
  turnInput: string;
  leadSource: 'user' | 'agent';
}>;

export const summarizerSourceOf = ({
  isLeadTurn,
  userTurnText,
  resolvedPrompt,
}: Params): SummarizerSource => {
  const userMessages = isLeadTurn ? userMessagesOfDelivery({ text: userTurnText }) : null;
  return userMessages === null
    ? { turnInput: resolvedPrompt, leadSource: 'agent' }
    : { turnInput: userMessages, leadSource: 'user' };
};
