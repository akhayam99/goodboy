import { useContext, useState } from 'react';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { Lock } from '@goodboy/ui/icons';
import { projectPathFromRemoteUrl } from '../../../utils/remoteHost';
import { GithubDoorContext } from '../../githubDoorContext';

type Props = {
  readonly remote: string;
  readonly onSignedIn: () => void;
};

export const CloneSignIn = ({ remote, onSignedIn }: Props) => {
  const door = useContext(GithubDoorContext);
  const [isOpen, setIsOpen] = useState(false);
  const repo = projectPathFromRemoteUrl(remote);

  return (
    <div className="flex min-w-0 flex-col gap-default">
      <div role="alert" className="flex min-w-0 items-center gap-tight">
        <Lock size={ICON_SIZE.control} aria-hidden className="shrink-0 text-warning" />
        <p className="min-w-0 flex-1 text-ui text-foreground">
          {repo ?? 'This repository'} is private, or it isn't there.
        </p>
        {isOpen ? null : (
          <Button size="sm" onClick={() => setIsOpen(true)}>
            Sign in to GitHub
          </Button>
        )}
      </div>
      {isOpen
        ? (door?.({
            repo,
            onDone: () => {
              setIsOpen(false);
              onSignedIn();
            },
            onClose: () => setIsOpen(false),
          }) ?? null)
        : null}
    </div>
  );
};
