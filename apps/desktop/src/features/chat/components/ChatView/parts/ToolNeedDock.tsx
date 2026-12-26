import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { ToolNeedCard } from '../../../../connect/ToolNeedCard';
import { ConversationColumn } from '../../ConversationColumn';

type Props = {
  readonly sessionId: SessionId;
};

export const ToolNeedDock = ({ sessionId }: Props) => {
  const hasNeed = useAppStore((state) => state.toolNeeds[sessionId] !== undefined);
  return hasNeed ? (
    <ConversationColumn className="flex flex-col gap-tight pt-2">
      <ToolNeedCard sessionId={sessionId} />
    </ConversationColumn>
  ) : null;
};
