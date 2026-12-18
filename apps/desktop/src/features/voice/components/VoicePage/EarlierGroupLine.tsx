import { useDayClock } from '../../../../shared/hooks/useDayClock';
import { dayLabelOf } from '../../../../shared/utils/time/dayLabelOf';
import { NAMES } from '../../../../shared/utils/names';

type Props = {
  readonly at: string;
  readonly isBefore: boolean;
};

export const EarlierGroupLine = ({ at, isBefore }: Props) => {
  const now = useDayClock();
  return (
    <li data-testid="earlier-group" className="pt-2 text-meta text-muted-foreground">
      {isBefore ? NAMES.beforeGoodboy : dayLabelOf({ at, now })}
    </li>
  );
};
