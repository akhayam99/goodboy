import { isKeyboardFocus, type Tone } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import { WaitingCard } from '../../../../shared/components/BoardCard/WaitingCard';
import { CardFactsLine } from './CardFactsLine';
import { useCardFacts } from './useCardFacts';
import { useCardHover, type CardHover } from './StageBoardCard/useCardHover';
import { useCardPaneDrag } from './StageBoardCard/useCardPaneDrag';

type Props = {
  readonly sessionId: SessionId;
  readonly title: string;
  readonly projects: string;
  readonly reason: string;
  readonly words: string;
  readonly tone: Tone;
  readonly isAboutChecks: boolean;
  readonly onOpen: () => void;
  readonly onHoverEnter?: ((target: CardHover) => void) | undefined;
  readonly onHoverLeave?: (() => void) | undefined;
};

export const NeedsYouCard = ({
  sessionId,
  title,
  projects,
  reason,
  words,
  tone,
  isAboutChecks,
  onOpen,
  onHoverEnter,
  onHoverLeave,
}: Props) => {
  const { enterCard, leaveCard } = useCardHover({ sessionId, onHoverEnter, onHoverLeave });
  const facts = useCardFacts({ sessionId, isShown: true, isFailureSaid: isAboutChecks });
  const startDrag = useCardPaneDrag({ id: sessionId, title, isArchived: false });
  return (
    <ObjectMenuTrigger target={{ kind: 'session', sessionId }} anchorKey={`needs-you:${sessionId}`}>
      {(menu) => (
        <div
          data-board-card={sessionId}
          onPointerDown={startDrag}
          onMouseEnter={({ currentTarget }) => enterCard({ anchor: currentTarget })}
          onMouseLeave={leaveCard}
          onFocus={({ target, currentTarget }) => {
            if (isKeyboardFocus({ target })) {
              enterCard({ anchor: currentTarget });
            }
          }}
          onBlur={leaveCard}
          className="flex shrink-0"
        >
          <WaitingCard
            label={`Open ${title}, ${reason}`}
            onOpen={onOpen}
            menu={menu}
            dataAttributes={{ 'data-needs-you-card': sessionId }}
            title={title}
            projects={projects}
            words={words}
            tone={tone}
            facts={<CardFactsLine facts={facts} />}
          />
        </div>
      )}
    </ObjectMenuTrigger>
  );
};
