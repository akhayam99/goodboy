import type { BrowserAsk } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { Button, FormActions, StatusDot, TruncatedText } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { AUTO_STATE_TONE } from '../autoStateTone';
import { ACT_NOTE, RESTARTED } from '../browserStartWords';
import type { NextAction } from '../nextActionOf';
import { useBrowserStart } from '../hooks/useBrowserStart';

type Props = {
  readonly sessionId: SessionId;
  readonly action: NextAction;
  readonly ask: BrowserAsk;
  readonly isSecondary: boolean;
};

export const AutoBrowserStart = ({ sessionId, action, ask, isSecondary }: Props) => {
  const model = useBrowserStart({ sessionId, delegationId: action.delegationId, ask });
  return (
    <section
      aria-label="Next step"
      data-next-action={action.delegationId}
      className="flex min-w-0 flex-col gap-tight text-meta"
    >
      <div className="flex min-w-0 items-center gap-tight">
        <StatusDot tone={AUTO_STATE_TONE.waitingOnYou} size="sm" />
        <span className="shrink-0 text-meta text-muted-foreground">
          {ask.isRestarted ? RESTARTED : 'Next step'}
        </span>
        <TruncatedText className="min-w-0 truncate text-ui text-foreground" tooltip={action.title}>
          {action.title}
        </TruncatedText>
      </div>
      <p className="text-muted-foreground">{ACT_NOTE}</p>
      {model.status === null ? null : (
        <p role="status" className="min-w-0 text-foreground wrap-anywhere">
          {model.status}
        </p>
      )}
      <FormActions
        error={model.error}
        leading={
          <Button
            variant="quiet"
            size="sm"
            isBusy={model.isDeclining}
            onClick={() => void model.decline()}
          >
            {NAMES.decline}
          </Button>
        }
      >
        {model.label === null ? null : (
          <Button
            variant={isSecondary ? 'secondary' : 'primary'}
            size="sm"
            className="h-auto min-h-7 min-w-0 py-1 whitespace-normal wrap-anywhere"
            isBusy={model.isStarting}
            busyLabel="Opening"
            onClick={model.start}
          >
            {model.label}
          </Button>
        )}
      </FormActions>
    </section>
  );
};
