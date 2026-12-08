import { Button, ICON_SIZE } from '@goodboy/ui';
import { Plus } from '@goodboy/ui/icons';
import { NAMES } from '../../shared/utils/names';
import { requestNewSession } from '../session/requestNewSession';

export const StartFirstSession = () => (
  <section
    aria-label="Start your first session"
    className="flex min-w-0 items-center justify-between gap-default rounded-lg bg-subtle p-default"
  >
    <span className="min-w-0 truncate text-ui text-foreground">Start your first session</span>
    <Button size="sm" onClick={requestNewSession}>
      <Plus size={ICON_SIZE.row} aria-hidden />
      {NAMES.start}
    </Button>
  </section>
);
