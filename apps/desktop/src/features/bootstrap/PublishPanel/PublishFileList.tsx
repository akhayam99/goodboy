import { useState } from 'react';
import { Disclosure, ScrollFade } from '@goodboy/ui';
import type { FirstCommitPlan } from '@goodboy/types';
import { NestedProjectsLine } from '../../workspace/first-commit/NestedProjectsLine';
import { PlanEntryRow } from '../../workspace/first-commit/PlanEntryRow';
import { isEntryGoing } from '../../workspace/first-commit/isEntryGoing';
import type { PublishFiles } from './publishFilesOf';

type ToggleParams = {
  readonly key: string;
};

type Props = {
  readonly plan: FirstCommitPlan;
  readonly files: PublishFiles;
  readonly included: ReadonlyArray<string>;
  readonly leftOut: ReadonlyArray<string>;
  readonly isDisabled: boolean;
  readonly isInitiallyOpen: boolean;
  readonly onToggle: (params: ToggleParams) => void;
};

export const PublishFileList = ({
  plan,
  files,
  included,
  leftOut,
  isDisabled,
  isInitiallyOpen,
  onToggle,
}: Props) => {
  const [isOpen, setIsOpen] = useState(isInitiallyOpen);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="break-words text-ui text-foreground">{files.line}</p>
      <NestedProjectsLine names={plan.nested} />
      <Disclosure
        label={isOpen ? 'Hide files' : 'Show files'}
        isOpen={isOpen}
        onToggle={() => setIsOpen((wasOpen) => !wasOpen)}
        triggerClassName="self-start text-meta text-muted-foreground"
      >
        <ScrollFade
          fadeFrom="muted"
          className="rounded-md bg-nested ring-1 ring-inset ring-border-soft"
          viewportClassName="max-h-64"
        >
          <ul aria-label="What goes online" className="flex flex-col py-1">
            {files.entries.map((entry) => (
              <PlanEntryRow
                key={`${entry.kind}:${entry.key}`}
                entry={entry}
                isGoing={isEntryGoing({ entry, included, leftOut })}
                isDisabled={isDisabled}
                onToggle={onToggle}
              />
            ))}
          </ul>
        </ScrollFade>
      </Disclosure>
    </div>
  );
};
