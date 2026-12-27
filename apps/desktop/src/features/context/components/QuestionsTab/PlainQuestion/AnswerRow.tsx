import type { MouseEvent } from 'react';
import { SelectableRow } from '@goodboy/ui';
import { SelectionIndicator } from '../../../../../shared/components/AnswerOptionRow/SelectionIndicator';

type Props = {
  readonly answer: string;
  readonly number: number;
  readonly isRecommended: boolean;
  readonly isPicked: boolean | null;
  readonly onPress: (event: MouseEvent<HTMLElement>) => void;
};

export const AnswerRow = ({ answer, number, isRecommended, isPicked, onPress }: Props) => (
  <SelectableRow
    selected={false}
    dataAttributes={{ 'data-answer': String(number) }}
    {...(isPicked !== null && { role: 'checkbox', isChecked: isPicked, ariaLabel: answer })}
    onClickEvent={onPress}
    className="grid grid-cols-[16px_minmax(0,1fr)] items-start gap-tight px-3 py-2"
  >
    <span aria-hidden className="text-center text-meta/5 tabular-nums text-faint-foreground">
      {number}
    </span>
    <span className="flex min-w-0 items-start gap-tight">
      {isPicked === null ? null : <SelectionIndicator mode="many" selected={isPicked} />}
      <span dir="auto" className="min-w-0 text-body wrap-anywhere text-foreground">
        {answer}
        {isRecommended ? (
          <span className="text-meta whitespace-nowrap text-muted-foreground">
            {' Recommended'}
          </span>
        ) : null}
      </span>
    </span>
  </SelectableRow>
);
