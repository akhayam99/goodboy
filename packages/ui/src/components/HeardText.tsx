import { cn } from '../cn';

type Props = {
  readonly firm: string;
  readonly unsure: string;
  readonly className?: string;
};

export const HeardText = ({ firm, unsure, className }: Props) => (
  <span data-heard-text="" className={cn('text-foreground', className)}>
    <span aria-live="polite" data-heard-firm="">
      {firm}
    </span>
    {unsure === '' ? null : (
      <span aria-hidden data-heard-unsure="" className="text-faint-foreground">
        {firm === '' ? unsure : ` ${unsure}`}
      </span>
    )}
  </span>
);
