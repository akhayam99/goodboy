import { Undo2 } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { useAppStore } from '../../store';
import type { WhereYouWere as Where } from './model/whereYouWereOf';

type Props = {
  readonly where: Where;
};

export const WhereYouWere = ({ where }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  return (
    <Button
      size="sm"
      variant="quiet"
      data-home-where=""
      className="max-w-72 min-w-0"
      title={where.title}
      onClick={() => navigate({ to: where.place })}
    >
      <Undo2 size={ICON_SIZE.row} aria-hidden className="shrink-0" />
      <span className="min-w-0 truncate">{`Back to ${where.title}`}</span>
    </Button>
  );
};
