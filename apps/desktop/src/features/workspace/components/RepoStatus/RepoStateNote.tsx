import type { Project } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { openProjectTerminal } from '../../../terminal/openProjectTerminal';
import { RepoGitWords } from './RepoGitWords';
import type { RepoRowFacts } from './repoRowFactsOf';

type Props = {
  readonly project: Project;
  readonly facts: RepoRowFacts;
  readonly onOpened?: () => void;
};

export const RepoStateNote = ({ project, facts, onOpened }: Props) => {
  if (facts.note === null) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-col gap-1 text-meta text-muted-foreground">
      <div className="flex min-w-0 flex-wrap items-center gap-x-tight gap-y-1">
        <p role={facts.isRefused ? 'alert' : undefined} className="min-w-0 wrap-anywhere">
          {facts.note}
        </p>
        {facts.hasTerminal ? (
          <Button
            size="xs"
            variant="secondary"
            aria-label={`${NAMES.openInTerminal}: ${project.name}`}
            onClick={() => {
              openProjectTerminal({ project });
              onOpened?.();
            }}
          >
            {NAMES.openInTerminal}
          </Button>
        ) : null}
      </div>
      {facts.gitWords === null ? null : <RepoGitWords words={facts.gitWords} />}
    </div>
  );
};
