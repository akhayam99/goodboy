import { useEffect, useRef } from 'react';
import type { QuestionRow } from '../../questionsLensModel';

type Params = {
  readonly waiting: ReadonlyArray<QuestionRow>;
};

export const useFocusFirstWaiting = ({ waiting }: Params) => {
  const hasFocusedFirst = useRef(false);
  const firstWaitingId = waiting[0]?.question.id ?? null;

  useEffect(() => {
    if (hasFocusedFirst.current) {
      return;
    }
    hasFocusedFirst.current = true;
    if (firstWaitingId === null) {
      return;
    }
    const first = [...document.querySelectorAll<HTMLElement>('[data-list-grid-row]')].find(
      (element) => element.getAttribute('data-row-key') === firstWaitingId,
    );
    if (first === undefined) {
      return;
    }
    const active = document.activeElement;
    const layer = first.closest('[data-pane-layer]');
    const isPaneTitle = active instanceof HTMLHeadingElement && layer?.contains(active) === true;
    if (active !== null && active !== document.body && !isPaneTitle) {
      return;
    }
    first.focus();
  }, [firstWaitingId]);
};
