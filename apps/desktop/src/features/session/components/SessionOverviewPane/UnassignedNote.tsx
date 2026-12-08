import { useId, useState } from 'react';
import type { DiffComment, MountId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';

export type NoteTarget = {
  readonly mountId: MountId;
  readonly branch: string;
  readonly mountName: string;
};

type Props = {
  readonly note: DiffComment;
  readonly targets: ReadonlyArray<NoteTarget>;
  readonly onMove: (mountId: MountId) => void;
  readonly onDiscard: () => void;
};

const lineOf = ({
  filePath,
  line,
}: {
  readonly filePath: string;
  readonly line: number | undefined;
}): string => (line === undefined ? filePath : `${filePath}:${line}`);

export const UnassignedNote = ({ note, targets, onMove, onDiscard }: Props) => {
  const [isChoosing, setIsChoosing] = useState(false);
  const chooserId = useId();
  const [only] = targets;

  return (
    <li className="flex min-w-0 flex-col gap-tight rounded-lg border border-border-soft bg-elevated p-default">
      <div className="flex min-w-0 items-start gap-default">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate font-mono text-meta text-muted-foreground">
            {lineOf({ filePath: note.filePath, line: note.anchor?.lineNumber })}
          </span>
          <p className="whitespace-pre-wrap break-words text-body text-foreground">{note.body}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {targets.length === 1 && only !== undefined && (
            <Button size="sm" variant="ghost" onClick={() => onMove(only.mountId)}>
              Move to {only.branch}
            </Button>
          )}
          {targets.length > 1 && (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={isChoosing}
              aria-controls={chooserId}
              onClick={() => setIsChoosing((current) => !current)}
            >
              Move to
            </Button>
          )}
          <Button
            size="sm"
            {...actionButtonLookOf({ verb: 'discard', variant: 'ghost' })}
            onClick={onDiscard}
          >
            Discard
          </Button>
        </div>
      </div>
      {isChoosing && (
        <div
          id={chooserId}
          role="group"
          aria-label="Move to a branch"
          className="flex min-w-0 flex-wrap items-center gap-1"
        >
          {targets.map((target) => (
            <Button
              key={target.mountId}
              size="sm"
              variant="secondary"
              title={target.mountName}
              onClick={() => {
                setIsChoosing(false);
                onMove(target.mountId);
              }}
            >
              {target.branch}
              <span className="text-faint-foreground">{target.mountName}</span>
            </Button>
          ))}
        </div>
      )}
    </li>
  );
};
