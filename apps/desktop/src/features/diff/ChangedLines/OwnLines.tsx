import { useMemo, useState } from 'react';
import { Button, cn } from '@goodboy/ui';
import type { FileDiff } from '@goodboy/types';
import { CodeText } from '../components/DiffView/CodeText';
import { useDiffTokens } from '../hooks/useDiffTokens';
import { changedLinesOf } from '../lib/changedLinesOf';
import { LINE_PREFIX } from '../lib/fileStatus';
import { GUTTER_FILL, LINE_FILL, SIGN_TEXT } from '../lib/lineTone';
import { wordMarksOf } from '../lib/wordMarksOf';

type Props = {
  readonly file: FileDiff;
};

const FIRST_LINES = 12;
const COLUMNS = 'grid-cols-[36px_20px_minmax(0,1fr)]';

export const OwnLines = ({ file }: Props) => {
  const [isWhole, setIsWhole] = useState(false);
  const blocks = useMemo(() => changedLinesOf({ file }), [file]);
  const marks = useMemo(() => wordMarksOf({ file }), [file]);
  const tokens = useDiffTokens({ path: file.path, hunks: file.hunks, enabled: !file.binary });
  const total = blocks.flat().length;
  const isCut = !isWhole && total > FIRST_LINES;
  const shown = new Set(isCut ? blocks.flat().slice(0, FIRST_LINES) : blocks.flat());
  if (total === 0) {
    return null;
  }
  return (
    <div
      role="group"
      aria-label={`The change in ${file.path}`}
      data-changed-lines=""
      className="flex min-w-0 flex-col gap-1 overflow-hidden rounded-md bg-background ring-1 ring-border-soft"
    >
      {blocks
        .map((block) => block.filter((entry) => shown.has(entry)))
        .filter((block) => block.length > 0)
        .map((block) => (
          <div key={`${block[0]?.line.kind}:${block[0]?.number}`} className="flex min-w-0 flex-col">
            {block.map(({ line, number }) => (
              <code
                key={`${line.kind}:${number ?? ''}`}
                data-line-kind={line.kind}
                className={cn('grid min-h-5 items-center text-meta', COLUMNS, LINE_FILL[line.kind])}
              >
                <span
                  aria-hidden
                  className={cn(
                    'flex h-full select-none items-center justify-end pr-2 tabular-nums text-faint-foreground',
                    GUTTER_FILL[line.kind],
                  )}
                >
                  {number}
                </span>
                <span aria-hidden className={cn('select-none text-center', SIGN_TEXT[line.kind])}>
                  {LINE_PREFIX[line.kind]}
                </span>
                <span className="min-w-0 whitespace-pre-wrap pr-3 text-foreground [overflow-wrap:anywhere] [tab-size:4]">
                  <CodeText
                    line={line}
                    tokens={tokens}
                    mark={marks.get(line) ?? null}
                    isOfChange={false}
                  />
                </span>
              </code>
            ))}
          </div>
        ))}
      {isCut ? (
        <Button size="sm" variant="quiet" onClick={() => setIsWhole(true)}>
          Show all {total} lines
        </Button>
      ) : null}
    </div>
  );
};
