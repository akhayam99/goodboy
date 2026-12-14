import { useState } from 'react';
import { Button, Notice, Reveal } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { START_TRANSCRIBING_COPY } from '../../../meetings/copy/startTranscribingCopy';
import type { TranscribeView } from '../callChipTranscribeTypes';
import type { ChipAction } from '../callChipTypes';
import { TRANSCRIBE_CHIP_COPY } from '../transcribeChipCopy';

type ActParams = {
  readonly action: ChipAction;
};

type Props = {
  readonly view: Extract<TranscribeView, { kind: 'notice' }>;
  readonly onAct: (params: ActParams) => void;
};

type CopyState = 'idle' | 'copied' | 'failed';

const START = actionButtonLookOf({ verb: START_TRANSCRIBING_COPY.startLabel, variant: 'primary' });
const COPY = actionButtonLookOf({
  verb: START_TRANSCRIBING_COPY.copyNoticeLabel,
  variant: 'ghost',
});
const CANCEL = actionButtonLookOf({ verb: START_TRANSCRIBING_COPY.cancelLabel, variant: 'ghost' });
const COPY_FAILED = "Couldn't copy. Select the text instead.";

export const CallChipNotice = ({ view, onAct }: Props) => {
  const [copy, setCopy] = useState<CopyState>('idle');
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const { meetingKey, noticeText } = view;

  const copyNotice = (): void => {
    navigator.clipboard
      .writeText(noticeText)
      .then(() => setCopy('copied'))
      .catch(() => setCopy('failed'));
  };

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <p className="text-meta text-muted-foreground">{START_TRANSCRIBING_COPY.line}</p>
      <p
        data-chip-notice=""
        className="select-text rounded-lg bg-subtle p-2 text-meta text-foreground"
      >
        {noticeText}
      </p>
      <div className="flex min-w-0 items-center gap-tight">
        <Button variant={COPY.variant} intent={COPY.intent} size="sm" onClick={copyNotice}>
          {copy === 'copied'
            ? TRANSCRIBE_CHIP_COPY.noticeCopiedLabel
            : START_TRANSCRIBING_COPY.copyNoticeLabel}
        </Button>
        <span className="flex-1" />
        <Button
          variant={CANCEL.variant}
          intent={CANCEL.intent}
          size="sm"
          onClick={() => onAct({ action: { kind: 'recorder', op: 'stop', meetingKey } })}
        >
          {START_TRANSCRIBING_COPY.cancelLabel}
        </Button>
        <Button
          variant={START.variant}
          intent={START.intent}
          size="sm"
          onClick={() => onAct({ action: { kind: 'recorder', op: 'start', meetingKey } })}
        >
          {START_TRANSCRIBING_COPY.startLabel}
        </Button>
      </div>
      {copy === 'failed' ? (
        <Notice tone="danger" placement="inline" role="alert" title={COPY_FAILED} />
      ) : null}
      <Button
        variant="quiet"
        size="xs"
        className="self-start"
        aria-expanded={isDetailOpen}
        onClick={() => setIsDetailOpen((isOpen) => !isOpen)}
      >
        Details
      </Button>
      <Reveal open={isDetailOpen}>
        <p className="text-meta text-faint-foreground">
          {START_TRANSCRIBING_COPY.noticeIsNotConsentLine}
        </p>
      </Reveal>
    </div>
  );
};
