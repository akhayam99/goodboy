import { Button, CommandPreview, FieldError } from '@goodboy/ui';
import type { ConnectStep } from '../../connectStep';
import type { GithubPhase } from '../../githubPhase';
import { OpenPageButton } from '../../TokenConnect/OpenPageButton';

type Params = {
  readonly phase: Extract<GithubPhase, { kind: 'noTool' }>;
  readonly errorId: string;
  readonly onInstall: () => void;
  readonly onOpenPage: () => void;
  readonly onLook: () => void;
};

export const toolStepOf = ({
  phase,
  errorId,
  onInstall,
  onOpenPage,
  onLook,
}: Params): ConnectStep => {
  if (phase.isInstalling) {
    return { id: 'get', status: 'working', title: 'Installing the GitHub CLI' };
  }
  const hasHomebrew = phase.way === 'homebrew';
  return {
    id: 'get',
    status: phase.error === null ? 'current' : 'broken',
    title: 'Install the GitHub CLI',
    help: 'GitHub is reached through it.',
    body: (
      <div className="flex min-w-0 flex-col gap-tight">
        {hasHomebrew ? <CommandPreview command="brew install gh" /> : null}
        <FieldError id={errorId} error={phase.error} />
        <div className="flex min-w-0 flex-wrap items-center gap-tight">
          {hasHomebrew ? (
            <Button size="sm" onClick={onInstall}>
              Install
            </Button>
          ) : (
            <OpenPageButton label="Open cli.github.com" onOpen={onOpenPage} />
          )}
          <Button size="sm" variant="quiet" onClick={onLook}>
            Check again
          </Button>
        </div>
      </div>
    ),
  };
};
