import { EmptyLine, ErrorStrip, ICON_SIZE, InteractiveRow, SectionLabel } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';
import type { FileDiff } from '@goodboy/types';
import { DiffStatText } from '../../../shared/components/DiffStatText';
import { splitPath } from '../../../features/diff/lib/fileStatus';

type Props = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly onRetry: () => void;
  readonly onOpen: (path: string) => void;
};

export const PullRequestDockFiles = ({ files, isLoading, error, onRetry, onOpen }: Props) => (
  <section aria-label="Files" data-pr-dock-files="" className="flex flex-col gap-tight">
    <SectionLabel
      label="Files"
      count={isLoading || error !== null ? undefined : files.length}
      headingLevel={3}
    />
    {isLoading ? (
      <EmptyLine>Reading the files</EmptyLine>
    ) : error !== null ? (
      <ErrorStrip labels={['the files']} error={new Error(error)} onRetry={onRetry} />
    ) : files.length === 0 ? (
      <EmptyLine>No changed files.</EmptyLine>
    ) : (
      <ul className="flex flex-col">
        {files.map((file) => {
          const { dir, name } = splitPath(file.path);
          return (
            <li key={file.path}>
              <InteractiveRow
                label={`Open ${file.path}`}
                isSelected={false}
                onOpen={() => onOpen(file.path)}
                className="flex min-h-8 min-w-0 items-center gap-2 px-2 text-meta"
              >
                <span className="min-w-0 flex-1 truncate text-code">
                  <span className="text-muted-foreground">{dir}</span>
                  <span className="text-foreground">{name}</span>
                </span>
                <span className="shrink-0 text-code tabular-nums text-muted-foreground">
                  <DiffStatText diff={file} />
                </span>
                <ChevronRight
                  size={ICON_SIZE.row}
                  aria-hidden
                  className="shrink-0 text-muted-foreground"
                />
              </InteractiveRow>
            </li>
          );
        })}
      </ul>
    )}
  </section>
);
