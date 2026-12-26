import { InteractiveRow } from '@goodboy/ui';
import type { FileDiff } from '@goodboy/types';
import { countNoun } from '../../../shared/utils/countNoun';
import { splitPath } from '../lib/fileStatus';
import { OwnLines } from './OwnLines';

type FileParams = {
  readonly file: FileDiff;
};

type Props = {
  readonly path: string;
  readonly files: ReadonlyArray<FileDiff>;
  readonly onOpenFile: (params: FileParams) => void;
};

export const ChangedLines = ({ path, files, onOpenFile }: Props) => {
  const own = files.find((file) => file.path === path) ?? null;
  const others = files.filter((file) => file !== own);
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {own === null ? null : <OwnLines file={own} />}
      {others.length === 0 ? null : (
        <div className="flex min-w-0 flex-col">
          <p className="text-meta text-faint-foreground">
            {own === null
              ? `Changes ${countNoun({ count: others.length, one: 'other file' })}`
              : `Also changes ${countNoun({ count: others.length, one: 'file' })}`}
          </p>
          {others.map((file) => (
            <InteractiveRow
              key={file.path}
              label={`Open the change in ${file.path}`}
              isSelected={false}
              onOpen={() => onOpenFile({ file })}
              className="flex min-h-7 min-w-0 items-center gap-tight px-1 text-meta"
            >
              <span className="min-w-0 flex-1 truncate">
                <span className="text-faint-foreground">{splitPath(file.path).dir}</span>
                {splitPath(file.path).name}
              </span>
              <span className="shrink-0 tabular-nums">
                <span className="text-success">+{file.additions}</span>{' '}
                <span className="text-danger">−{file.deletions}</span>
              </span>
            </InteractiveRow>
          ))}
        </div>
      )}
    </div>
  );
};
