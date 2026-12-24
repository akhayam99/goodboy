import { useEffect, useRef } from 'react';
import { ICON_SIZE, SectionLabel, tintClasses } from '@goodboy/ui';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../shared/utils/names';
import { useRegionName } from '../../../../shared/hooks/useRegionName';
import type { HeldSlot } from '../../../../shared/hooks/useHeldSlots';
import type { PointerHold } from '../../../../shared/hooks/usePointerHold';
import type { ActionCardModel } from '../../central/next/actionCardsOf';
import type { ActionCardActions } from '../../central/next/useActionCardActions';
import { MoveCard } from '../MoveCard';
import type { BrowserLend } from '../../../../store/slices/browser-lend/types';
import { NeedsYouBrowserAsk } from './NeedsYouBrowserAsk';
import { NeedsYouPermission } from './NeedsYouPermission';
import { NeedsYouQuestion } from './NeedsYouQuestion';
import type { SessionPermissionAsk } from './useSessionPermissionAsk';

type Props = {
  readonly sessionId: SessionId;
  readonly slots: ReadonlyArray<HeldSlot<ActionCardModel>>;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly permission: SessionPermissionAsk | null;
  readonly browserAsk: BrowserLend | null;
  readonly actionsFor: ActionCardActions['actionsFor'];
  readonly kickerById: ReadonlyMap<string, string>;
  readonly isMovePrimary: boolean;
  readonly hold: PointerHold;
};

const FIRST_QUESTION_CARD = '[data-needs-you-question] [data-question-card]';

export const NeedsYouSection = ({
  sessionId,
  slots,
  questions,
  permission,
  browserAsk,
  actionsFor,
  kickerById,
  isMovePrimary,
  hold,
}: Props) => {
  const regionName = useRegionName({ name: NAMES.needsYou });
  const move = slots[0]?.item;
  const rowsRef = useRef<HTMLDivElement>(null);
  const hasFrontQuestion = move === undefined && questions.length > 0;

  useEffect(() => {
    if (!hasFrontQuestion) {
      return;
    }
    const active = document.activeElement;
    if (active !== null && active !== document.body) {
      return;
    }
    rowsRef.current
      ?.querySelector<HTMLElement>(FIRST_QUESTION_CARD)
      ?.focus({ preventScroll: true });
  }, [hasFrontQuestion]);

  if (move === undefined && questions.length === 0 && permission === null && browserAsk === null) {
    return null;
  }
  return (
    <section
      aria-label={regionName}
      data-overview-section="needs-you"
      {...hold.handlers}
      className="flex min-w-0 flex-col gap-tight"
    >
      <span className="flex h-7 min-w-0 items-center gap-tight">
        <CONCEPT_ICONS.needsYou
          size={ICON_SIZE.row}
          aria-hidden
          className={tintClasses(CONCEPT_TONE.needsYou).icon}
        />
        <SectionLabel label={NAMES.needsYou} headingLevel={2} />
      </span>
      <div
        ref={rowsRef}
        data-needs-you-rows=""
        className="flex min-w-0 flex-col gap-tight rounded-lg bg-subtle p-default"
      >
        {slots.map(({ item: card, isGone }, index) => (
          <MoveCard
            key={card.id}
            sessionId={sessionId}
            card={card}
            isGone={isGone}
            actionsFor={actionsFor}
            density="needs"
            isPrimary={isMovePrimary && index === 0}
            project={kickerById.get(card.id) ?? null}
          />
        ))}
        {questions.map((question) => (
          <NeedsYouQuestion key={question.id} sessionId={sessionId} question={question} />
        ))}
        {permission === null ? null : (
          <NeedsYouPermission
            key={`${permission.agentId}:${permission.ask.runId}:${permission.ask.toolUseId}`}
            sessionId={sessionId}
            agentId={permission.agentId}
            ask={permission.ask}
            isPrimary={move === undefined && questions.length === 0}
          />
        )}
        {browserAsk === null ? null : (
          <NeedsYouBrowserAsk
            lend={browserAsk}
            isPrimary={move === undefined && questions.length === 0 && permission === null}
          />
        )}
      </div>
    </section>
  );
};
