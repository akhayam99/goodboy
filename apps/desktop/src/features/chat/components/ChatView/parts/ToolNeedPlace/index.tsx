import { useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import type { SessionId } from '@goodboy/types';
import { ToolNeedCard } from '../../../../../connect/ToolNeedCard';
import { DecisionListContext } from '../../../../../decisions/decisionListContext';
import { ConversationColumn } from '../../../ConversationColumn';

type Props = {
  readonly sessionId: SessionId;
  readonly slot: HTMLElement | null;
};

export const ToolNeedPlace = ({ sessionId, slot }: Props) => {
  const isAskOpen = (useContext(DecisionListContext)?.count ?? 0) > 0;
  const [isUnderAsk] = useState(isAskOpen);
  if (isUnderAsk && slot !== null) {
    return createPortal(<ToolNeedCard sessionId={sessionId} />, slot);
  }
  return (
    <ConversationColumn className="flex flex-col gap-tight pt-2">
      <ToolNeedCard sessionId={sessionId} />
    </ConversationColumn>
  );
};
