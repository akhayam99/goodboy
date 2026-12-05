import { useState } from 'react';
import { Button, FieldError, ScrollFade } from '@goodboy/ui';
import type { MeetingSpeaker, MeetingTranscriptLine } from '@goodboy/types';
import { usePendingAction } from '../../../shared/hooks/usePendingAction';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { PREPARE_REPORT_COPY } from '../copy/prepareReportCopy';
import { prepareReportDisclosureOf } from '../copy/prepareReportDisclosureOf';
import { speakerNamesOf } from '../transcriptOf';
import { REPORT_COPY } from './reportCopy';
import { reportPayloadOf } from './reportPayloadOf';
import type { PrepareReportView } from '../hooks/usePrepareReport';

type Props = {
  readonly report: PrepareReportView;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
};

export const PrepareReportNote = ({ report, lines, speakers }: Props) => {
  const [isShowing, setIsShowing] = useState(false);
  const { pendingKeys, run } = usePendingAction();
  return (
    <div data-prepare-report="" className="flex min-w-0 flex-col gap-2">
      <p className="text-meta text-muted-foreground">
        {prepareReportDisclosureOf({
          words: report.words,
          providerLabel: PROVIDER_LABEL[report.effective.provider],
        })}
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
      <FieldError id="prepare-report-problem" error={report.problem} />
      {report.problem === null || report.isBusy ? null : (
        <Button
          size="xs"
          variant="secondary"
          className="self-start"
          disabled={pendingKeys.has('retry')}
          onClick={() =>
            void run({
              key: 'retry',
              failureTitle: "Couldn't retry the report",
              task: report.retry,
            })
          }
        >
          {PREPARE_REPORT_COPY.retryLabel}
        </Button>
      )}
    </div>
  );
};
