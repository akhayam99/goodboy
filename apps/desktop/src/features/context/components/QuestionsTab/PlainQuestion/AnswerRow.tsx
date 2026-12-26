import type { MouseEvent } from 'react';
import { SelectableRow } from '@goodboy/ui';

type Props = {
  readonly answer: string;
  readonly number: number;
  readonly isRecommended: boolean;
  readonly isDisabled: boolean;
  readonly onSend: (event: MouseEvent<HTMLElement>) => void;
};

export const AnswerRow = ({ answer, number, isRecommended, isDisabled, onSend }: Props) => (
  <SelectableRow
    selected={false}
    isDisabled={isDisabled}
    dataAttributes={{ 'data-answer': String(number) }}
    onClickEvent={onSend}
    className="grid grid-cols-[16px_minmax(0,1fr)] items-start gap-tight px-3 py-2"
  >
    <span aria-hidden className="text-center text-meta/5 tabular-nums text-faint-foreground">
      {number}
    </span>
    <span dir="auto" className="min-w-0 text-body wrap-anywhere text-foreground">
      {answer}
      {isRecommended ? (
        <span className="text-meta whitespace-nowrap text-muted-foreground">{' Recommended'}</span>
      ) : null}
    </span>
  </SelectableRow>
);
