import { X } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import { DecisionCommand } from '../../../decisions/decisionSurfaces';
import { unansweredRequestOf } from '../../unansweredRequestOf';

type Props = {
  readonly toolName: string;
  readonly subject: string | null;
  readonly call: string | null;
  readonly isUnanswered: boolean;
  readonly reason: string | null;
};

export const UnansweredRecord = ({ toolName, subject, call, isUnanswered, reason }: Props) => {
  const isCut = call !== null && call !== subject;
  const words = unansweredRequestOf({
    requests: [{ toolName, call: subject, isUnanswered, reason }],
  });
  if (words === null) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-col gap-tight text-meta">
      <p
        data-permission-record={isUnanswered ? 'unanswered' : 'deny'}
        className="flex min-w-0 items-start gap-tight text-faint-foreground"
      >
        <X size={ICON_SIZE.row} aria-hidden className="shrink-0" />
        <span className="min-w-0 wrap-anywhere">
          {`${words.asked} `}
          <code className="text-code">{words.call}</code>
          {words.outcome}
        </span>
      </p>
      {isCut ? <DecisionCommand command={call} /> : null}
    </div>
  );
};
