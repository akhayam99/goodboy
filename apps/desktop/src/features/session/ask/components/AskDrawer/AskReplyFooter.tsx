import { FactCard } from '@goodboy/ui';
import type { ChatMessage } from '@goodboy/types';
import { askReplyDetail } from '../../askReplyDetail';
import { AttributionLine } from '../../../../../shared/components/AttributionLine';
import { answerAttributionOf } from '../../../../workspace-chat/answerAttributionOf';

type Props = {
  readonly message: ChatMessage;
  readonly costUsd: number | null;
};

export const AskReplyFooter = ({ message, costUsd }: Props) => {
  const attribution = answerAttributionOf({ message });
  const facts = askReplyDetail({ readCount: message.reads.length, costUsd });
  const footer = (
    <div data-testid="ask-footer" className="w-fit">
      {attribution === null ? null : (
        <AttributionLine
          provider={attribution.provider}
          label={attribution.label}
          hover={attribution.hover}
          time={attribution.time}
        />
      )}
    </div>
  );
  if (facts.length === 0) {
    return footer;
  }
  return <FactCard card={{ title: 'Answer', facts }}>{footer}</FactCard>;
};
