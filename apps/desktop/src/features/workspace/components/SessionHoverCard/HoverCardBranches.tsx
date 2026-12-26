import { Folder, GitBranch } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import type { SessionProjectMount } from '@goodboy/types';

const MAX_SHOWN = 4;

type Props = {
  readonly mounts: ReadonlyArray<Pick<SessionProjectMount, 'mountId' | 'mountName' | 'branch'>>;
};

export const HoverCardBranches = ({ mounts }: Props) => {
  if (mounts.length === 0) {
    return null;
  }
  const shown = mounts.slice(0, MAX_SHOWN);
  const hidden = mounts.length - shown.length;
  return (
    <ul data-slot="hover-card-branches" className="flex flex-col gap-tight">
      {shown.map(({ mountId, mountName, branch }) => {
        const Icon = branch === '' ? Folder : GitBranch;
        return (
          <li key={mountId} className="flex min-w-0 items-start gap-tight">
            <span className="flex h-5 shrink-0 items-center text-faint-foreground">
              <Icon size={ICON_SIZE.row} aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
              {branch === '' ? null : (
                <span className="break-all text-code text-foreground">{branch}</span>
              )}
              <span className="break-words text-meta text-muted-foreground">{mountName}</span>
            </span>
          </li>
        );
      })}
      {hidden > 0 ? <li className="text-meta text-faint-foreground">{`+${hidden} more`}</li> : null}
    </ul>
  );
};
