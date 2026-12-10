import type { ReactNode } from 'react';
import { ICON_SIZE } from '../../iconSize';
import { Link } from '../../icons';
import { OptionalTooltip } from '../OptionalTooltip';

type Props = {
  readonly hasCallLink: boolean;
  readonly marks: ReactNode;
};

const MARKS_CLASSES = 'flex h-4 shrink-0 items-center gap-1 @max-[60px]:hidden';
const CALL_CLASSES =
  'flex size-4 shrink-0 items-center justify-center text-muted-foreground @max-[88px]:hidden';

export const WeekGridBlockMarks = ({ hasCallLink, marks }: Props) => (
  <span data-week-block-marks="" className={MARKS_CLASSES}>
    {hasCallLink ? (
      <OptionalTooltip content="Call link" anchorClassName="shrink-0">
        <span role="img" aria-label="Call link" data-week-block-call="" className={CALL_CLASSES}>
          <Link size={ICON_SIZE.row} aria-hidden />
        </span>
      </OptionalTooltip>
    ) : null}
    {marks}
  </span>
);
