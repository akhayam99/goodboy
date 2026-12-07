import { SquareArrowOutUpRight } from '@goodboy/ui/icons';
import { Button, CopyButton, ICON_SIZE, Notice } from '@goodboy/ui';

import { installCommandOf } from './installCommandOf';

type Props = {
  readonly isChecking: boolean;
  readonly onCheckAgain: () => void;
};

const INSTALL_URL = 'https://cli.github.com';

export const GhInstallHelp = ({ isChecking, onCheckAgain }: Props) => {
  const installCommand = installCommandOf();
  return (
    <Notice
      tone="warning"
      placement="inline"
      title="GitHub's command line tool isn't installed"
      body="Install it, then check again. Or use an existing repository."
      actions={
        <Button variant="secondary" size="sm" disabled={isChecking} onClick={onCheckAgain}>
          Check again
        </Button>
      }
    >
      {installCommand !== null ? (
        <div className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-border-soft bg-background py-1 pl-3 pr-1">
          <code className="min-w-0 truncate text-code text-foreground">{installCommand}</code>
          <CopyButton value={installCommand} />
        </div>
      ) : (
        <a
          href={INSTALL_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-meta text-foreground underline underline-offset-2"
        >
          Install gh <SquareArrowOutUpRight size={ICON_SIZE.row} aria-hidden />
        </a>
      )}
    </Notice>
  );
};
