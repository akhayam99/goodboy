import type { Project } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { openProjectTerminal } from '../../../terminal/openProjectTerminal';
import type { RepoRowFacts } from './repoRowFactsOf';

type Props = {
  readonly project: Project;
  readonly facts: RepoRowFacts;
};

export const RepoStateNote = ({ project, facts }: Props) => {
  if (facts.note === null) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-tight gap-y-1 text-meta text-muted-foreground">
      <p role={facts.isRefused ? 'alert' : undefined} className="min-w-0 wrap-anywhere">
        {facts.note}
      </p>
      {facts.hasTerminal ? (
        <Button
          size="xs"
          variant="secondary"
          aria-label={`${NAMES.openInTerminal}: ${project.name}`}
          onClick={() => openProjectTerminal({ project })}
        >
          {NAMES.openInTerminal}
        </Button>
      ) : null}
    </div>
  );
};
