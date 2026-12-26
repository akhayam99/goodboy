import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SectionLabel } from '@goodboy/ui';
import type { OpenQuestion, OpenQuestionId, SessionId } from '@goodboy/types';
import { useOpenQuestions } from '../../../context/components/QuestionsTab/useOpenQuestions';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { useRegionName } from '../../../../shared/hooks/useRegionName';
import type { HeldMode } from '../../../../shared/hooks/useHeldSlots/heldMode';
import type { HeldSlot } from '../../../../shared/hooks/useHeldSlots';
import type { PointerHold } from '../../../../shared/hooks/usePointerHold';
import type { ActionCardActions } from '../../central/next/useActionCardActions';
import { MoveCard } from '../MoveCard';
import { NeedsYouBrowserAsk } from './NeedsYouBrowserAsk';
import { NeedsYouPermission } from './NeedsYouPermission';
import { NeedsYouQuestion } from './NeedsYouQuestion';
import type { NeedsYouItem } from './needsYouItemsOf';
import { useActedSlots } from './useActedSlots';

type Props = {
  readonly sessionId: SessionId;
  readonly slots: ReadonlyArray<HeldSlot<NeedsYouItem>>;
  readonly mode: HeldMode;
  readonly actionsFor: ActionCardActions['actionsFor'];
  readonly kickerById: ReadonlyMap<string, string>;
  readonly noteById: ReadonlyMap<string, string>;
  readonly isMovePrimary: boolean;
  readonly hold: PointerHold;
};

type Chosen = Readonly<{
  id: OpenQuestionId;
  isStaged: boolean;
}>;

type NodeParams = {
  readonly slot: HeldSlot<NeedsYouItem>;
  readonly index: number;
};

const FIRST_QUESTION_CARD = '[data-needs-you-question] [data-question-card]';

const questionsOf = ({ slots }: Pick<Props, 'slots'>): ReadonlyArray<OpenQuestion> =>
  slots.flatMap(({ item }) => (item.kind === 'question' ? [item.question] : []));

export const NeedsYouSection = ({
  sessionId,
  slots: heldSlots,
  mode,
  actionsFor,
  kickerById,
  noteById,
  isMovePrimary,
  hold,
}: Props) => {
  const regionName = useRegionName({ name: NAMES.needsYou });
  const { slots, actedIds, markActed } = useActedSlots({ slots: heldSlots, mode });
  const rowsRef = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const staged = useOpenQuestions((state) => state.staged);
  const focusTarget = useAppStore((state) => state.questionFocusTarget);
  const questions = questionsOf({ slots });
  const wanted = questions.find((question) => question.id === focusTarget);
  if (wanted !== undefined && chosen?.id !== wanted.id) {
    setChosen({ id: wanted.id, isStaged: staged.includes(wanted.id) });
  }
  const chosenId =
    chosen !== null && staged.includes(chosen.id) === chosen.isStaged ? chosen.id : null;
  const openId =
    questions.find((question) => question.id === chosenId)?.id ??
    questions.find((question) => !staged.includes(question.id))?.id ??
    null;
  const hasFrontQuestion = slots[0]?.item.kind === 'question';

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

  useEffect(() => {
    if (chosenId === null) {
      return;
    }
    rowsRef.current
      ?.querySelector<HTMLElement>(`[data-needs-you-question="${chosenId}"] [data-question-card]`)
      ?.focus({ preventScroll: true });
  }, [chosenId]);

  if (slots.length === 0) {
    return null;
  }

  const nodeOf = ({ slot: { item, isGone }, index }: NodeParams): ReactNode => {
    switch (item.kind) {
      case 'move':
        return (
          <MoveCard
            sessionId={sessionId}
            card={item.card}
            isGone={isGone}
            actionsFor={actionsFor}
            density="needs"
            isPrimary={isMovePrimary && index === 0}
            project={kickerById.get(item.id) ?? null}
          />
        );
      case 'question':
        return (
          <NeedsYouQuestion
            sessionId={sessionId}
            question={item.question}
            note={noteById.get(item.question.id) ?? ''}
            isOpen={item.question.id === openId}
            isStaged={staged.includes(item.question.id)}
            isGone={isGone}
            isActed={actedIds.has(item.id)}
            onOpen={() =>
              setChosen({
                id: item.question.id,
                isStaged: staged.includes(item.question.id),
              })
            }
          />
        );
      case 'permission':
        return (
          <NeedsYouPermission
            sessionId={sessionId}
            agentId={item.permission.agentId}
            ask={item.permission.ask}
            isPrimary={index === 0}
          />
        );
      case 'browser':
        return <NeedsYouBrowserAsk lend={item.lend} isPrimary={index === 0} />;
      default: {
        const exhaustive: never = item;
        return exhaustive;
      }
    }
  };

  return (
    <section
      aria-label={regionName}
      data-overview-section="needs-you"
      {...hold.handlers}
      className="flex min-w-0 flex-col gap-tight"
    >
      <span className="flex h-7 min-w-0 items-center">
        <SectionLabel label={NAMES.needsYou} headingLevel={2} />
      </span>
      <div
        ref={rowsRef}
        data-needs-you-rows=""
        className="flex min-w-0 flex-col gap-default rounded-lg bg-subtle p-default"
      >
        {slots.map((slot, index) => (
          <div
            key={slot.item.id}
            data-needs-you-item={slot.item.kind}
            inert={slot.isGone && slot.item.kind !== 'move'}
            onClickCapture={() => markActed({ id: slot.item.id })}
            className="min-w-0"
          >
            {nodeOf({ slot, index })}
          </div>
        ))}
      </div>
    </section>
  );
};
