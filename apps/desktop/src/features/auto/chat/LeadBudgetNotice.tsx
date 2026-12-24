import type { SessionId } from '@goodboy/types';
import { Button, cn, FieldError, formatUsd, tintClasses, TruncatedText } from '@goodboy/ui';
import { usePressed } from '../../../shared/hooks/usePressed';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
import { useLeadBudgetRaise } from './hooks/useLeadBudgetRaise';
import type { LeadBudgetNotice as LeadBudgetNoticeFacts } from './leadBudgetNoticeOf';

type Props = {
  readonly notice: LeadBudgetNoticeFacts;
  readonly sessionId: SessionId;
};

export const LeadBudgetNotice = ({ notice, sessionId }: Props) => {
  const { kind, treeId, capUsd, raiseToUsd, lead, rest } = notice;
  const { error, raise } = useLeadBudgetRaise({ sessionId, treeId, capUsd });
  const { pressedKey, press } = usePressed();
  const isAtLimit = kind === 'limit';
  const text = [lead, rest].filter((part) => part !== null).join(isAtLimit ? '. ' : ' ');
  const amount = formatUsd(raiseToUsd);
  return (
    <div
      data-dock-row=""
      data-lead-budget={kind}
      className="@container flex min-w-0 flex-col gap-1 text-ui"
    >
      <div className="flex min-h-7 min-w-0 items-center gap-tight">
        <span
          aria-hidden="true"
          className={cn(
            'inline-block size-1.5 shrink-0 rounded-full',
            tintClasses(isAtLimit ? 'danger' : 'warning').dot,
          )}
        />
        <span role="status" className="flex min-w-0 flex-1">
          <TruncatedText tooltip={text} className="min-w-0 text-foreground">
            {lead}
            {rest === null ? null : (
              <span className="hidden @md:inline">{isAtLimit ? `. ${rest}` : ` ${rest}`}</span>
            )}
          </TruncatedText>
        </span>
        <Button
          size="sm"
          {...actionButtonLookOf({
            verb: 'raise limit',
            variant: isAtLimit ? 'primary' : 'secondary',
          })}
          aria-label={`Raise to ${amount}`}
          isBusy={pressedKey !== null}
          onClick={() => void press({ key: 'raise', task: () => raise({ usd: raiseToUsd }) })}
        >
          <span>
            Raise<span className="hidden @md:inline"> to {amount}</span>
          </span>
        </Button>
      </div>
      <FieldError id={`lead-budget-notice-${treeId}`} error={error} />
    </div>
  );
};
