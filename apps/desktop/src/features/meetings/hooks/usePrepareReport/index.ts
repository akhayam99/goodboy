import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { getCheapModel } from '@goodboy/core/providers';
import { formatError } from '@goodboy/ui';
import type { EffortLevel, MeetingId, MeetingTranscriptLine, ProviderId } from '@goodboy/types';
import type { PickedRoute } from '../../../../shared/components/RoutingPicker/PickedRoute';
import { useAppStore } from '../../../../store';
import { selectTaskModel } from '../../../../store/runtime/models/selectTaskModel';
import { autoRoutableProviders } from '../../../providers/autoRoutableProviders';
import { REPORT_COPY } from '../../report/reportCopy';
import { REPORT_PROVIDERS } from '../../report/REPORT_PROVIDERS';
import { reportWordsOf } from '../../report/reportWordsOf';

type Params = {
  readonly meetingId: MeetingId;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
};

export type ReportRoute = Readonly<{
  provider: ProviderId;
  model: string;
  effort: EffortLevel;
}>;

type PickParams = {
  readonly route: PickedRoute | null;
};

export type PrepareReportView = Readonly<{
  effective: ReportRoute;
  suggestion: ReportRoute;
  isPinned: boolean;
  connectedProviders: ReadonlyArray<ProviderId>;
  words: number;
  isBusy: boolean;
  problem: string | null;
  pick: (params: PickParams) => void;
  prepare: () => Promise<void>;
}>;

const FALLBACK_EFFORT: EffortLevel = 'medium';

export const usePrepareReport = ({ meetingId, lines }: Params): PrepareReportView => {
  const [pinned, setPinned] = useState<ReportRoute | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const prepareMeetingReport = useAppStore((state) => state.prepareMeetingReport);
  const preferredProvider = useAppStore(
    (state) => selectTaskModel({ state, task: 'summarizer' }).providerId,
  );
  const preferredModel = useAppStore(
    (state) => selectTaskModel({ state, task: 'summarizer' }).model,
  );
  const preferredEffort = useAppStore(
    (state) => selectTaskModel({ state, task: 'summarizer' }).effort ?? FALLBACK_EFFORT,
  );
  const connectedProviders = useAppStore(
    useShallow((state) =>
      autoRoutableProviders({ providers: state.providers }).filter((provider) =>
        REPORT_PROVIDERS.includes(provider),
      ),
    ),
  );
  const suggestion: ReportRoute = REPORT_PROVIDERS.includes(preferredProvider)
    ? { provider: preferredProvider, model: preferredModel, effort: preferredEffort }
    : { provider: 'anthropic', model: getCheapModel('anthropic'), effort: FALLBACK_EFFORT };
  const effective = pinned ?? suggestion;

  const pick = ({ route }: PickParams): void => {
    if (route === null || route.provider === '') {
      setPinned(null);
      return;
    }
    setPinned({ provider: route.provider, model: route.model, effort: route.effort });
  };

  const prepare = async (): Promise<void> => {
    setProblem(null);
    setIsBusy(true);
    try {
      const result = await prepareMeetingReport({
        meetingId,
        now: Date.now(),
        provider: effective.provider,
        model: effective.model,
        effort: effective.effort,
      });
      if (!result.isOk) {
        setProblem(`${REPORT_COPY.failedLabel}: ${formatError(result.error)}`);
      }
    } finally {
      setIsBusy(false);
    }
  };

  return {
    effective,
    suggestion,
    isPinned: pinned !== null,
    connectedProviders,
    words: reportWordsOf({ lines }),
    isBusy,
    problem,
    pick,
    prepare,
  };
};
