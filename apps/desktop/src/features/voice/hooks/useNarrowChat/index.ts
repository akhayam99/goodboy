import { useEffect } from 'react';
import { cardKeyOf } from '../../cardKeyOf';
import type { CardState } from '../useCardState';
import { openAssistantChat } from '../../openAssistantChat';

const NEEDS_CHAT: ReadonlySet<string> = new Set([
  'question',
  'confirm',
  'done',
  'answer',
  'failed',
  'unheard',
  'notice',
]);

export const useNarrowChat = ({ wanted, place, isPaneOpen }: CardState): void => {
  const key = cardKeyOf({ view: wanted });
  const isNarrow = place === null;
  const isNeeded = NEEDS_CHAT.has(wanted.kind);
  useEffect(() => {
    if (isNarrow && isNeeded && !isPaneOpen) {
      openAssistantChat({ isWide: false });
    }
  }, [key, isNarrow, isNeeded, isPaneOpen]);
};
