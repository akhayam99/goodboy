import { useId, type ReactNode } from 'react';
import { cn } from '../cn';
import { Reveal } from './Reveal';

export type CollapsibleProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
};

export const Collapsible = ({
  open,
  onOpenChange,
  trigger,
  children,
  className,
}: CollapsibleProps) => {
  const panelId = useId();
  return (
    <div
      className={cn(
        'flex flex-col rounded-md motion-safe:transition-colors motion-safe:duration-quick',
        open && 'bg-subtle',
        className,
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-ui text-foreground hover:bg-hover"
      >
        <span className="flex-1 text-left">{trigger}</span>
        <span
          aria-hidden
          className={cn(
            'text-muted-foreground motion-safe:transition-transform',
            open && 'rotate-90',
          )}
        >
          ›
        </span>
      </button>
      <Reveal open={open} id={panelId} className="px-2 pb-2">
        {children}
      </Reveal>
    </div>
  );
};
