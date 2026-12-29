import type { TurnRoleInsight } from '@goodboy/db';
import type { QueryResult } from '../../../../shared/types/queryResult';
import { useAppStore } from '../../../../store';
import { useImpactRead, type ImpactReadParams } from '../useImpactRead';

export type ImpactRouting = {
  readonly insight: QueryResult<TurnRoleInsight>;
  readonly isLoading: boolean;
  readonly retry: () => void;
};

export const useImpactRouting = ({
  workspaceId,
  windowId,
  isOpen,
}: ImpactReadParams): ImpactRouting => {
  const read = useAppStore((state) => state.readTurnRoleInsight);
  const { result, isLoading, retry } = useImpactRead({ workspaceId, windowId, isOpen, read });
  return { insight: result, isLoading, retry };
};
