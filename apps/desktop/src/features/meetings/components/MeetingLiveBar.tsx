import { Button, StatusDot } from '@goodboy/ui';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
import { UnknownLinkConfirm } from '../../calendar/UnknownLinkConfirm';
import { useMeetingBar } from '../hooks/useMeetingBar';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';

type Props = {
  readonly detail: MeetingPageDetail;
};

export const MeetingLiveBar = ({ detail }: Props) => {
  const { state } = detail;
  const bar = useMeetingBar({ meeting: state.meeting, minutes: state.transcriptMinutes });
  const { view } = bar;

  if (view.moment === 'saved') {
    return null;
  }

  return (
    <div
      data-meeting-bar={view.moment}
      role="group"
      aria-label="Transcript"
      className="flex min-w-0 flex-col gap-tight"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        {view.dot === null ? null : (
          <StatusDot tone={view.dot} size="sm" pulsing={view.isPulsing} />
        )}
        <span role="status" className="text-ui tabular-nums text-foreground">
          {view.text}
        </span>
        {view.hint === null ? null : (
          <span className="min-w-0 text-meta text-muted-foreground">{view.hint}</span>
        )}
        <span className="flex-1" />
        {view.actions.map((action) => {
          const look = actionButtonLookOf({ verb: action.label, variant: action.variant });
          return (
            <Button
              key={action.key}
              variant={look.variant}
              intent={look.intent}
              size="sm"
              disabled={action.isDisabled || bar.isBusy}
              onClick={() => bar.run({ key: action.key })}
            >
              {action.label}
            </Button>
          );
        })}
      </div>
      {bar.isLinkAsked && bar.link !== null ? (
        <UnknownLinkConfirm
          link={bar.link}
          onConfirm={bar.confirmLink}
          onCancel={bar.dismissLink}
        />
      ) : null}
    </div>
  );
};
