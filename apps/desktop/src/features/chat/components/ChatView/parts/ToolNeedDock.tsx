import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { ToolNeedPlace } from './ToolNeedPlace';

type Props = {
  readonly sessionId: SessionId;
  readonly slot: HTMLElement | null;
};

export const ToolNeedDock = ({ sessionId, slot }: Props) => {
  const hasNeed = useAppStore((state) => state.toolNeeds[sessionId] !== undefined);
  return hasNeed ? <ToolNeedPlace key={sessionId} sessionId={sessionId} slot={slot} /> : null;
};
