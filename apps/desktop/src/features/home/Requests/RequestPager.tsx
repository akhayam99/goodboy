import { ChevronLeft, ChevronRight } from '@goodboy/ui/icons';
import { Button, IconButton } from '@goodboy/ui';

type StepParams = {
  readonly by: -1 | 1;
};

type Props = {
  readonly index: number;
  readonly count: number;
  readonly isListOpen: boolean;
  readonly listId: string;
  readonly onStep: (params: StepParams) => void;
  readonly onList: () => void;
};

export const RequestPager = ({ index, count, isListOpen, listId, onStep, onList }: Props) => (
  <span
    role="group"
    aria-label="Requests"
    data-home-pager=""
    className="flex shrink-0 items-center gap-1"
  >
    <IconButton
      icon={ChevronLeft}
      label="Previous request"
      size="sm"
      variant="ghost"
      aria-disabled={index <= 0}
      onClick={() => onStep({ by: -1 })}
    />
    <Button
      size="sm"
      variant="quiet"
      className="tabular-nums"
      aria-label={`${index + 1} of ${count}, show all requests`}
      aria-expanded={isListOpen}
      aria-controls={isListOpen ? listId : undefined}
      onClick={onList}
    >
      {`${index + 1} of ${count}`}
    </Button>
    <IconButton
      icon={ChevronRight}
      label="Next request"
      size="sm"
      variant="ghost"
      aria-disabled={index >= count - 1}
      onClick={() => onStep({ by: 1 })}
    />
  </span>
);
