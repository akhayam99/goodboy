import { useId, useState } from 'react';
import { SectionLabel } from '@goodboy/ui';
import { useNow } from '../../../../shared/hooks/useNow';
import { LearningRow } from '../../../../shared/components/Learnings/LearningRow';
import type { LearningList } from '../../../../shared/hooks/useLearningList';
import { CONTEXT_SECTION_LABEL } from '../../contextSections';
import { ContextExpander } from './ContextExpander';

const SHOWN = 3;

type Props = {
  readonly list: LearningList;
};

export const ExplanationsSection = ({ list }: Props) => {
  const now = useNow(60_000);
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  if (list.visible.length === 0) {
    return null;
  }
  const more = list.visible.length - SHOWN;
  return (
    <section
      aria-label={CONTEXT_SECTION_LABEL.explanations}
      data-context-section="explanations"
      className="flex min-w-0 scroll-mt-3 flex-col gap-1"
    >
      <div className="flex min-w-0 items-baseline gap-tight">
        <SectionLabel label={CONTEXT_SECTION_LABEL.explanations} headingLevel={2} />
        <span className="text-meta text-faint-foreground">{"agents don't read this"}</span>
      </div>
      <div id={listId} className="relative -left-2 flex w-[calc(100%+16px)] min-w-0 flex-col">
        {(isOpen ? list.visible : list.visible.slice(0, SHOWN)).map((item) => (
          <LearningRow
            key={item.id}
            item={item}
            placement="drawer"
            isOpen={list.openId === item.id}
            now={now}
            onToggle={() => list.toggle(item.id)}
            onDismiss={() => list.dismiss(item.id)}
            onUndo={() => list.undo(item.id)}
          />
        ))}
      </div>
      {more > 0 ? (
        <ContextExpander
          label={isOpen ? 'Show fewer' : `${more} more`}
          isOpen={isOpen}
          controlsId={listId}
          onToggle={() => setIsOpen(!isOpen)}
        />
      ) : null}
    </section>
  );
};
