import type { ReactNode } from 'react';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { ChevronDown, ChevronRight } from '@goodboy/ui/icons';

type Props = {
  readonly isOpen: boolean;
  readonly controls?: string;
  readonly onToggle: () => void;
  readonly children: ReactNode;
};

export const RunFoldButton = ({ isOpen, controls, onToggle, children }: Props) => {
  const Chevron = isOpen ? ChevronDown : ChevronRight;
  return (
    <Button
      variant="ghost"
      size="xs"
      data-run-fold=""
      aria-expanded={isOpen}
      aria-controls={controls}
      onClick={onToggle}
      className="shrink-0 px-0 text-muted-foreground"
    >
      {children}
      <Chevron size={ICON_SIZE.row} aria-hidden />
    </Button>
  );
};
