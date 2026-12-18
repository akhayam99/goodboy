import { useDayClock } from '../../../../shared/hooks/useDayClock';
import { dayLabelOf } from '../../../../shared/utils/time/dayLabelOf';

type Props = {
  readonly at: string;
};

export const DayLine = ({ at }: Props) => {
  const now = useDayClock();
  return (
    <li data-testid="transcript-day" className="flex justify-start">
      <span className="text-meta text-muted-foreground">{dayLabelOf({ at, now })}</span>
    </li>
  );
};
