import { ConversationColumn } from '../../ConversationColumn';

export const SessionEndedLine = () => (
  <ConversationColumn className="py-2 text-meta text-muted-foreground">
    Session ended. No more turns run here, and the branch is kept.
  </ConversationColumn>
);
