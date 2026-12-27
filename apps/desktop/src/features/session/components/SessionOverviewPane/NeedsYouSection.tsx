import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SectionLabel } from '@goodboy/ui';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useStagedQuestionIds } from '../../../context/questionCardSurfaces';
import { useAppStore } from '../../../../store';
import { keyOwnerOf } from '../../../../shared/keyboard/keyOwnerOf';
import type { DecisionList } from '../../../decisions/decisionListContext';
import {
  DecisionScope,
  useDecisionDesk,
  useDecisionOffscreen,
  useKeysGivenBack,
} from '../../../decisions/decisionSurfaces';
import { NAMES } from '../../../../shared/utils/names';
import { useRegionName } from '../../../../shared/hooks/useRegionName';
import type { HeldMode } from '../../../../shared/hooks/useHeldSlots/heldMode';
import type { HeldSlot } from '../../../../shared/hooks/useHeldSlots';
import type { PointerHold } from '../../../../shared/hooks/usePointerHold';
import type { ActionCardActions } from '../../central/next/useActionCardActions';
import { MoveCard } from '../MoveCard';
import { NeedsYouBrowserAsk } from './NeedsYouBrowserAsk';
import { NeedsYouLead } from './NeedsYouLead';
import { NeedsYouPermission } from './NeedsYouPermission';
import { NeedsYouUnsent } from './NeedsYouUnsent';
import { NeedsYouQuestion } from './NeedsYouQuestion';
import { focusAnswer } from './NeedsYouQuestion/focusAnswer';
import { GroupedAnswers } from './GroupedAnswers';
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

type NodeParams = {
  readonly slot: HeldSlot<NeedsYouItem>;
  readonly index: number;
};

const SCROLLER = '[data-scroll-viewport]';

const QUESTION_ID = 'question:';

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
  const scrollerRef = useRef<HTMLElement | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const staged = useStagedQuestionIds({});
  const heldAnswers = useAppStore((state) => state.heldAnswers);
  const focusTarget = useAppStore((state) => state.questionFocusTarget);
  const desk = useDecisionDesk({ scope: `overview:${sessionId}` });
  const questions = questionsOf({ slots });
  const wanted = questions.find((question) => question.id === focusTarget);
  if (wanted !== undefined && chosenId !== wanted.id) {
    setChosenId(wanted.id);
  }
  const goneIds = new Set(slots.filter(({ isGone }) => isGone).map(({ item }) => item.id));
  const waiting = questions.filter(
    ({ id }) =>
      !goneIds.has(`${QUESTION_ID}${id}`) &&
      !staged.includes(id) &&
      !heldAnswers.some((entry) => entry.questionId === id),
  );
  const openId = (waiting.find((question) => question.id === chosenId) ?? waiting[0])?.id ?? null;
  const list = useMemo(
    (): DecisionList => ({
      openId: openId === null ? null : `${QUESTION_ID}${openId}`,
      count: 1,
      choose: ({ id }) => setChosenId(id.slice(QUESTION_ID.length)),
    }),
    [openId],
  );
  const hasFrontQuestion = slots[0]?.item.kind === 'question';

  useLayoutEffect(() => {
    scrollerRef.current = rowsRef.current?.closest<HTMLElement>(SCROLLER) ?? null;
  });
  useDecisionOffscreen({ desk, scrollerRef });

  useKeysGivenBack({
    onKeyDown: ({ event }) => {
      const hasModifier = event.metaKey || event.ctrlKey || event.altKey;
      const isAsking = hasFrontQuestion && openId !== null && !event.repeat;
      if (isAsking && desk.press({ key: event.key, hasModifier })) {
        event.preventDefault();
      }
    },
  });

  useEffect(() => {
    const isCovered = keyOwnerOf({ state: useAppStore.getState() }) === 'overlay';
    if (!hasFrontQuestion || openId === null || isCovered) {
      return;
    }
    const active = document.activeElement;
    if (active !== null && active !== document.body) {
      return;
    }
    focusAnswer({ root: rowsRef.current });
  }, [hasFrontQuestion, openId]);

  useEffect(() => {
    if (chosenId !== null) {
      focusAnswer({ root: rowsRef.current });
    }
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
            isGone={isGone}
            isActed={actedIds.has(item.id)}
            onOpen={() => setChosenId(item.question.id)}
            onSent={() => markActed({ id: item.id })}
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
      case 'lead':
        return <NeedsYouLead sessionId={sessionId} wait={item.wait} isPrimary={index === 0} />;
      case 'browser':
        return <NeedsYouBrowserAsk lend={item.lend} isPrimary={index === 0} />;
      case 'unsent':
        return (
          <NeedsYouUnsent sessionId={sessionId} delivery={item.delivery} isPrimary={index === 0} />
        );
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
        className="flex min-w-0 flex-col gap-default rounded-frame bg-subtle px-inset pt-default pb-inset"
      >
        <DecisionScope desk={desk} list={list}>
          <GroupedAnswers sessionId={sessionId} shownIds={questions.map(({ id }) => id)} />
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
        </DecisionScope>
      </div>
    </section>
  );
};
