import { ICON_SIZE } from '@goodboy/ui';
import { Lock } from '@goodboy/ui/icons';

const LINE = 'No agent reads this mail';

export const MailLockLine = () => (
  <span className="flex min-w-0 items-center gap-1 text-meta text-muted-foreground">
    <Lock size={ICON_SIZE.row} aria-hidden className="shrink-0" />
    {LINE}
  </span>
);
