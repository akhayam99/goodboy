import { FieldError } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import { useLeadReplyLength } from '../../hooks/useLeadReplyLength';
import { VerbositySelect } from '../VerbositySelect';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
};

export const LeadReplyLength = ({ session, agent }: Props) => {
  const replyLength = useLeadReplyLength({ session, agent });
  return (
    <div data-lead-setting="reply-length" className="flex flex-col gap-1">
      <span className="text-meta text-muted-foreground">{NAMES.replyLength}</span>
      <VerbositySelect
        value={replyLength.level}
        disabled={replyLength.isPending}
        onChange={(level) => void replyLength.pick({ level })}
      />
      <FieldError id={`lead-reply-length-${agent.id}`} error={replyLength.error} />
    </div>
  );
};
