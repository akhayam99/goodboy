import { useState } from 'react';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { Plus, X } from '@goodboy/ui/icons';
import type { CodeChoice } from '../codeChoice';
import type { CodeFolders } from '../useCodeFolders';

type Props = {
  readonly choice: CodeChoice;
  readonly code: CodeFolders;
  readonly isBusy: boolean;
};

export const LeaveOutRepositories = ({ choice, code, isBusy }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  if (!isOpen) {
    return (
      <div className="flex">
        <Button size="xs" variant="quiet" isFlush disabled={isBusy} onClick={() => setIsOpen(true)}>
          Skip some of its repositories
        </Button>
      </div>
    );
  }
  return (
    <div
      role="group"
      aria-label={`Repositories of ${choice.name}`}
      className="flex min-w-0 flex-wrap items-center gap-1"
    >
      <span className="text-meta text-faint-foreground">{`${choice.name} takes`}</span>
      {choice.repositories.map((repository) => {
        const isLeftOut = code.leftOut.has(repository.path);
        return (
          <Button
            key={repository.path}
            size="xs"
            variant={isLeftOut ? 'quiet' : 'secondary'}
            disabled={isBusy}
            aria-label={isLeftOut ? `Take ${repository.name}` : `Skip ${repository.name}`}
            onClick={() => code.toggle({ path: repository.path })}
          >
            <span className={isLeftOut ? 'line-through' : undefined}>{repository.name}</span>
            {isLeftOut ? (
              <Plus size={ICON_SIZE.mark} aria-hidden />
            ) : (
              <X size={ICON_SIZE.mark} aria-hidden />
            )}
          </Button>
        );
      })}
    </div>
  );
};
