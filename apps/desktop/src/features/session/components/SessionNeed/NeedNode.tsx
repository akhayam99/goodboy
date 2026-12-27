import type { SessionId } from '@goodboy/types';
import { PlainQuestion } from '../../../context/questionCardSurfaces';
import type { ActionCardActions } from '../../central/next/useActionCardActions';
import { MoveCard } from '../MoveCard';
import { NeedsYouBrowserAsk } from '../SessionOverviewPane/NeedsYouBrowserAsk';
import { NeedsYouLead } from '../SessionOverviewPane/NeedsYouLead';
import type { NeedsYouItem } from '../SessionOverviewPane/needsYouItemsOf';
import { NeedsYouPermission } from '../SessionOverviewPane/NeedsYouPermission';
import { NeedsYouUnsent } from '../SessionOverviewPane/NeedsYouUnsent';

type Props = {
  readonly sessionId: SessionId;
  readonly item: NeedsYouItem;
  readonly isGone: boolean;
  readonly actionsFor: ActionCardActions['actionsFor'];
  readonly project: string | null;
  readonly onSent: () => void;
  readonly onLeave: () => void;
};

export const NeedNode = ({
  sessionId,
  item,
  isGone,
  actionsFor,
  project,
  onSent,
  onLeave,
}: Props) => {
  switch (item.kind) {
    case 'question':
      return (
        <PlainQuestion
          sessionId={sessionId}
          question={item.question}
          isGone={isGone}
          headingLevel={2}
          onDismiss={null}
          onSent={onSent}
          onLeave={onLeave}
        />
      );
    case 'permission':
      return (
        <NeedsYouPermission
          look="open"
          sessionId={sessionId}
          agentId={item.permission.agentId}
          ask={item.permission.ask}
          isPrimary
        />
      );
    case 'move':
      return (
        <MoveCard
          look="open"
          sessionId={sessionId}
          card={item.card}
          isGone={isGone}
          actionsFor={actionsFor}
          density="needs"
          isPrimary
          project={project}
        />
      );
    case 'lead':
      return <NeedsYouLead look="open" sessionId={sessionId} wait={item.wait} isPrimary />;
    case 'browser':
      return <NeedsYouBrowserAsk look="open" lend={item.lend} isPrimary />;
    case 'unsent':
      return (
        <NeedsYouUnsent look="open" sessionId={sessionId} delivery={item.delivery} isPrimary />
      );
    default: {
      const exhaustive: never = item;
      return exhaustive;
    }
  }
};
