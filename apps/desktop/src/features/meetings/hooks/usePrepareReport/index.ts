import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { formatError } from '@goodboy/ui';
import type { MeetingId, MeetingReport, MeetingTranscriptLine, ProviderId } from '@goodboy/types';
import type { PickedRoute } from '../../../../shared/components/RoutingPicker/PickedRoute';
import { useAppStore } from '../../../../store';
import { autoRoutableProviders } from '../../../providers/autoRoutableProviders';
import { REPORT_COPY } from '../../report/reportCopy';
import { REPORT_PROVIDERS } from '../../report/REPORT_PROVIDERS';
import { reportSuggestionOf, type ReportRoute } from '../../report/reportSuggestionOf';
import { reportWordsOf } from '../../report/reportWordsOf';

type Params = {
  readonly meetingId: MeetingId;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly report: MeetingReport | null;
  readonly onChange?: () => void;
};

type PrepareParams = {
  readonly hint: string;
};

type Undoable = {
  readonly previous: MeetingReport;
  readonly landed: MeetingReport;
};

type PickParams = {
  readonly route: PickedRoute | null;
};

export type PrepareReportView = Readonly<{
  effective: ReportRoute;
  suggestion: ReportRoute;
  isPinned: boolean;
  connectedProviders: ReadonlyArray<ProviderId>;
  words: number;
  hasReport: boolean;
  isBusy: boolean;
  canUndo: boolean;
  problem: string | null;
  hasWriteFailed: boolean;
  pick: (params: PickParams) => void;
  prepare: (params: PrepareParams) => Promise<boolean>;
  retry: () => Promise<boolean>;
  stop: () => Promise<void>;
  undo: () => Promise<void>;
}>;

export const usePrepareReport = ({
  meetingId,
  lines,
  report,
  onChange,
}: Params): PrepareReportView => {
  const [pinned, setPinned] = useState<ReportRoute | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [hasWriteFailed, setHasWriteFailed] = useState(false);
  const [undoable, setUndoable] = useState<Undoable | null>(null);
  const [lastHint, setLastHint] = useState('');
  const prepareMeetingReport = useAppStore((state) => state.prepareMeetingReport);
  const stopMeetingReport = useAppStore((state) => state.stopMeetingReport);
  const restoreMeetingReport = useAppStore((state) => state.restoreMeetingReport);
  const suggestion = useAppStore(useShallow((state) => reportSuggestionOf({ state })));
  const connectedProviders = useAppStore(
    useShallow((state) =>
      autoRoutableProviders({ providers: state.providers }).filter((provider) =>
        REPORT_PROVIDERS.includes(provider),
      ),
    ),
  );
  const effective = pinned ?? suggestion;

  const pick = ({ route }: PickParams): void => {
    if (route === null || route.provider === '') {
      setPinned(null);
      return;
    }
    setPinned({ provider: route.provider, model: route.model, effort: route.effort });
  };

  const prepare = async ({ hint }: PrepareParams): Promise<boolean> => {
    setProblem(null);
    setHasWriteFailed(false);
    setIsBusy(true);
    setLastHint(hint);
    try {
      const result = await prepareMeetingReport({
        meetingId,
        now: Date.now(),
        provider: effective.provider,
        model: effective.model,
        effort: effective.effort,
        hint,
      });
      if (!result.isOk) {
        setProblem(`${REPORT_COPY.failedLabel}: ${formatError(result.error)}`);
        setHasWriteFailed(true);
        return false;
      }
      if (result.value === null) {
        return false;
      }
      setUndoable(report === null ? null : { previous: report, landed: result.value });
      onChange?.();
      return true;
    } finally {
      setIsBusy(false);
    }
  };

  const retry = (): Promise<boolean> => prepare({ hint: lastHint });

  const stop = (): Promise<void> => stopMeetingReport({ meetingId });

  const undo = async (): Promise<void> => {
    if (undoable === null) {
      return;
    }
    setProblem(null);
    const result = await restoreMeetingReport({
      meetingId,
      report: undoable.previous,
      replacedAt: undoable.landed.updatedAt,
    });
    if (!result.isOk) {
      setProblem(`${REPORT_COPY.undoFailedLabel}: ${formatError(result.error)}`);
      return;
    }
    if (result.value === null) {
      setProblem(REPORT_COPY.changedElsewhereLine);
      setUndoable(null);
      return;
    }
    setUndoable(null);
    onChange?.();
  };

  return {
    effective,
    suggestion,
    isPinned: pinned !== null,
    connectedProviders,
    words: reportWordsOf({ lines }),
    hasReport: report !== null,
    isBusy,
    canUndo: undoable !== null,
    problem,
    hasWriteFailed,
    pick,
    prepare,
    retry,
    stop,
    undo,
  };
};
