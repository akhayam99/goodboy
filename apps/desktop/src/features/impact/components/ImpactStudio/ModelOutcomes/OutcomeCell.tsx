import { cn } from '@goodboy/ui';
import type { OutcomeFigure } from '../../../utils/modelOutcomeFigures';

type Props = {
  readonly figure: OutcomeFigure;
};

export const OutcomeCell = ({ figure }: Props) => (
  <td className="px-2 py-2 text-right tabular-nums">
    <span className="flex flex-col items-end">
      <span className={cn(figure.isEnough ? 'text-foreground' : 'text-muted-foreground')}>
        {figure.value}
      </span>
      <span className="whitespace-nowrap text-faint-foreground">{figure.detail}</span>
    </span>
  </td>
);
