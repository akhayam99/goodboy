import type { SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../store';
import type { ToolNeed } from '../../../store/slices/tool-needs/state';
import { ToolNeedRow } from './ToolNeedRow';

type Props = {
  readonly sessionId: SessionId;
};

const NONE: ReadonlyArray<ToolNeed> = EMPTY_ARRAY;

export const ToolNeedCard = ({ sessionId }: Props) => {
  const needs = useAppStore((state) => state.toolNeeds[sessionId] ?? NONE);
  return needs.map((need) => <ToolNeedRow key={need.tool} sessionId={sessionId} need={need} />);
};
