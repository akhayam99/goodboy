import { useState } from 'react';
import { Button, FieldError, formatError, ScrollFade } from '@goodboy/ui';
import type { MeetingId, MeetingSpeaker, MeetingTranscriptLine } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { PREPARE_REPORT_COPY } from '../copy/prepareReportCopy';
import { prepareReportDisclosureOf } from '../copy/prepareReportDisclosureOf';
import { speakerNamesOf } from '../transcriptOf';
import { REPORT_COPY } from './reportCopy';
import { reportPayloadOf } from './reportPayloadOf';
import { reportWordsOf } from './reportWordsOf';

type Props = {
  readonly meetingId: MeetingId;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
};

const PROVIDER_LABEL = 'Claude';

export const PrepareReportBlock = ({ meetingId, lines, speakers }: Props) => {
  const [isBusy, setIsBusy] = useState(false);
  const [isShowing, setIsShowing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const prepareMeetingReport = useAppStore((state) => state.prepareMeetingReport);
  const words = reportWordsOf({ lines });

  const prepare = async (): Promise<void> => {
    setProblem(null);
    setIsBusy(true);
    try {
      const result = await prepareMeetingReport({ meetingId, now: Date.now() });
      if (!result.isOk) {
        setProblem(`${REPORT_COPY.failedLabel}: ${formatError(result.error)}`);
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div data-prepare-report="" className="flex min-w-0 flex-col gap-2">
      <Button
        size="sm"
        className="self-start"
        isBusy={isBusy}
        busyLabel={PREPARE_REPORT_COPY.busyLabel}
        disabled={words === 0}
        onClick={() => void prepare()}
      >
        {PREPARE_REPORT_COPY.label}
      </Button>
      <p className="text-meta text-muted-foreground">
        {prepareReportDisclosureOf({ words, providerLabel: PROVIDER_LABEL })}
      </p>
      <Button
        size="xs"
        variant="quiet"
        className="self-start"
        onClick={() => setIsShowing((isOn) => !isOn)}
      >
        {isShowing ? PREPARE_REPORT_COPY.hideSentLabel : PREPARE_REPORT_COPY.showSentLabel}
      </Button>
      {isShowing ? (
        <ScrollFade className="max-h-64" viewportClassName="min-w-0">
          <pre
            aria-label={REPORT_COPY.sentLabel}
            className="min-w-0 whitespace-pre-wrap text-meta text-foreground"
          >
            {reportPayloadOf({ lines, names: speakerNamesOf({ speakers }) })}
          </pre>
        </ScrollFade>
      ) : null}
      <FieldError id="prepare-report-problem" error={problem} />
    </div>
  );
};
