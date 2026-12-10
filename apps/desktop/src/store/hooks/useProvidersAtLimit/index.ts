import { useMemo } from 'react';
import { providersAtLimit } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { useNow } from '../../../shared/hooks/useNow';
import { useAppStore } from '../../index';

export const useProvidersAtLimit = (): ReadonlyArray<ProviderId> => {
  const limits = useAppStore((state) => state.providerLimits);
  const nowMs = useNow(60_000);
  return useMemo(() => providersAtLimit({ limits: limits ?? {}, nowMs }), [limits, nowMs]);
};
