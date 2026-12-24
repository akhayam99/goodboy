import { useEffect } from 'react';
import { appScrollIntoView } from '@goodboy/ui';
import type { AgentId } from '@goodboy/types';
import { RELEASE_FOLLOW_EVENT } from '../../../../chat/components/ChatView/useScrollPin';
import { leadCard } from '../../leadCard';

const GIVE_UP_MS = 2000;

type Params = {
  readonly agentId: AgentId;
  readonly isLead: boolean;
};

export const useLeadCardReturn = ({ agentId, isLead }: Params): void => {
  useEffect(() => {
    const card = isLead ? leadCard.read({}) : null;
    if (card === null) {
      return;
    }
    const reveal = (): boolean => {
      const row = document.querySelector(`[data-agent-card="${CSS.escape(card)}"]`);
      if (row === null) {
        return false;
      }
      row.dispatchEvent(new Event(RELEASE_FOLLOW_EVENT, { bubbles: true }));
      appScrollIntoView({ element: row, block: 'center' });
      leadCard.forget({});
      return true;
    };
    if (reveal()) {
      return;
    }
    const observer = new MutationObserver(() => {
      if (reveal()) {
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const giveUp = setTimeout(() => observer.disconnect(), GIVE_UP_MS);
    return () => {
      clearTimeout(giveUp);
      observer.disconnect();
    };
  }, [agentId, isLead]);
};
