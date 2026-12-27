import type { ModelOutcomes } from '@goodboy/db/model-outcomes';
import { useAppStore } from '../../../../store';
import { useImpactRead, type ImpactRead, type ImpactReadParams } from '../useImpactRead';

export const useModelOutcomes = ({
  workspaceId,
  windowId,
  isOpen,
}: ImpactReadParams): ImpactRead<ModelOutcomes> => {
  const read = useAppStore((state) => state.readModelOutcomes);
  return useImpactRead({ workspaceId, windowId, isOpen, read });
};
