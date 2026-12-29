import type { ReactNode } from 'react';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { ChevronDown, ChevronRight } from '@goodboy/ui/icons';
import type { RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { RunRings } from './RunRings';

type Props = {
  readonly rows: ReadonlyArray<RunGraphRow>;
  readonly isOpen: boolean;
  readonly controls?: string;
  readonly onToggle: () => void;
  readonly children: ReactNode;
};

export const RunFoldButton = ({ rows, isOpen, controls, onToggle, children }: Props) => {
  const Chevron = isOpen ? ChevronDown : ChevronRight;
  return (
    <Button
      variant="ghost"
      size="xs"
      isFlush
      data-run-fold=""
      aria-expanded={isOpen}
      aria-controls={controls}
      onClick={onToggle}
      className="shrink-0 text-muted-foreground"
    >
      <RunRings rows={rows} />
      {children}
      <Chevron size={ICON_SIZE.row} aria-hidden />
    </Button>
  );
};
