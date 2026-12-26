import { useId, useState } from 'react';
import { cn } from '@goodboy/ui';
import { ContextCutLine } from './ContextCutLine';
import { ContextExpander } from './ContextExpander';
import { isItemLeftOut } from './isItemLeftOut';
import { SummaryCode } from './SummaryCode';

const SHOWN = 4;

type Props = {
  readonly files: ReadonlyArray<string>;
  readonly leftOut: ReadonlyArray<string>;
};

export const FilesPart = ({ files, leftOut }: Props) => {
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const cut = files.filter((item) => isItemLeftOut({ item, leftOut })).length;
  const more = files.length - SHOWN;
  return (
    <>
      <ul id={listId} aria-label="Files changed" className="flex min-w-0 flex-col">
        {(isOpen ? files : files.slice(0, SHOWN)).map((file) => (
          <li
            key={file}
            className={cn(
              'flex min-h-6 min-w-0 items-center',
              isItemLeftOut({ item: file, leftOut }) && 'text-muted-foreground',
            )}
          >
            <SummaryCode value={file} />
          </li>
        ))}
      </ul>
      {more > 0 ? (
        <ContextExpander
          label={isOpen ? 'Show fewer' : `${more} more files`}
          isOpen={isOpen}
          controlsId={listId}
          onToggle={() => setIsOpen(!isOpen)}
        />
      ) : null}
      {cut === 0 ? null : <ContextCutLine count={cut} noun="file" end="oldest" />}
    </>
  );
};
