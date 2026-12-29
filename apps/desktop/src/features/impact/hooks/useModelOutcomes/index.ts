import type { ModelOutcomeRow } from '@goodboy/db/model-outcomes';
import { useAppStore } from '../../../../store';
import { useImpactRead, type ImpactRead, type ImpactReadParams } from '../useImpactRead';

export const useModelOutcomes = ({
  workspaceId,
  windowId,
  isOpen,
}: ImpactReadParams): ImpactRead<ReadonlyArray<ModelOutcomeRow>> => {
  const read = useAppStore((state) => state.readModelOutcomes);
  return useImpactRead({ workspaceId, windowId, isOpen, read });
};
