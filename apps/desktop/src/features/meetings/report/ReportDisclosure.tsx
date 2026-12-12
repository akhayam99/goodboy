import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { MeetingSpeaker, MeetingTranscriptLine } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { PREPARE_REPORT_COPY } from '../copy/prepareReportCopy';
import { prepareReportDisclosureOf } from '../copy/prepareReportDisclosureOf';
import type { PrepareReportView } from '../hooks/usePrepareReport';
import { REPORT_COPY } from './reportCopy';
import { SentPayload } from './SentPayload';

type Props = {
  readonly prepare: PrepareReportView;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
};

export const ReportDisclosure = ({ prepare, lines, speakers }: Props) => {
  const [isShowing, setIsShowing] = useState(false);
  return (
    <div data-report-disclosure="" className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <p className="min-w-0 text-meta text-muted-foreground">
          {`${REPORT_COPY.nothingSentLine} ${prepareReportDisclosureOf({
            words: prepare.words,
            providerLabel: PROVIDER_LABEL[prepare.effective.provider],
          })}`}
        </p>
        <Button
          size="xs"
          variant="quiet"
          aria-expanded={isShowing}
          onClick={() => setIsShowing((isOn) => !isOn)}
        >
          {isShowing ? PREPARE_REPORT_COPY.hideSentLabel : PREPARE_REPORT_COPY.showSentLabel}
        </Button>
      </div>
      {isShowing ? <SentPayload lines={lines} speakers={speakers} /> : null}
    </div>
  );
};
