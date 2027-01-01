import { useCallback, useEffect, useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { PublishPlan } from '../../../../shared/lib/folderPublish/publishPlan';
import { readPublishPlan } from '../../../../shared/lib/folderPublish/readPublishPlan';
import { createLatestOnly } from '../../../../store/runtime/state-writes/latestOnly';

type Params = {
  readonly path: string;
};

type ShowParams = {
  readonly plan: PublishPlan;
};

type Read = {
  readonly plan: PublishPlan | null;
  readonly error: string | null;
  readonly isLoading: boolean;
};

export type PublishPlanModel = Read & {
  readonly isSlow: boolean;
  readonly reload: () => Promise<void>;
  readonly show: (params: ShowParams) => void;
};

const SLOW_AFTER_MS = 1000;
const PLAN_KEY = 'publish-plan';

export const usePublishPlan = ({ path }: Params): PublishPlanModel => {
  const latestRef = useRef(createLatestOnly());
  const [read, setRead] = useState<Read>({ plan: null, error: null, isLoading: true });
  const [isSlow, setIsSlow] = useState(false);

  const reload = useCallback(async (): Promise<void> => {
    const claim = latestRef.current.claim({ key: PLAN_KEY });
    setRead((current) => ({ ...current, error: null, isLoading: true }));
    try {
      const plan = await readPublishPlan({ path });
      if (claim.isCurrent()) {
        setRead({ plan, error: null, isLoading: false });
      }
    } catch (cause) {
      if (claim.isCurrent()) {
        setRead({ plan: null, error: formatError(cause), isLoading: false });
      }
    }
  }, [path]);

  useEffect(() => {
    const latest = latestRef.current;
    void reload();
    return () => latest.cancel({ key: PLAN_KEY });
  }, [reload]);

  useEffect(() => {
    setIsSlow(false);
    if (!read.isLoading) {
      return;
    }
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [read.isLoading]);

  const show = useCallback(({ plan }: ShowParams): void => {
    latestRef.current.cancel({ key: PLAN_KEY });
    setRead({ plan, error: null, isLoading: false });
  }, []);

  return { ...read, isSlow, reload, show };
};
