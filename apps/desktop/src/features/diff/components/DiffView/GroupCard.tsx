import { useMemo, type RefCallback } from 'react';
import { Button, Checkbox, cn, ICON_SIZE } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';
import { OwnLines } from '../../ChangedLines/OwnLines';
import type { DiffUnit } from '../../lib/diffStepsOf';
import type { ViewedState } from '../../lib/reviewedFiles';
import { FileStatusMark } from '../FileStatusMark';
import type { DiffGroups, DiffViewed } from './types';

type RefOfPath = (path: string) => RefCallback<HTMLElement>;

type Props = {
  readonly unit: DiffUnit;
  readonly isOpen: boolean;
  readonly viewedState: ViewedState | null;
  readonly onToggleViewed: DiffViewed['onToggle'] | null;
  readonly onToggleOpen: DiffGroups['onToggleOpen'];
  readonly registerRef: RefOfPath;
};

export const GroupCard = ({
  unit,
  isOpen,
  viewedState,
  onToggleViewed,
  onToggleOpen,
  registerRef,
}: Props) => {
  const { group, members } = unit;
  const lead = members[0];
  const setCard = useMemo(
    () => (lead === undefined ? null : registerRef(lead.path)),
    [lead, registerRef],
  );
  if (lead === undefined) {
    return null;
  }
  const count = members.length;
  const isSame = group.kind === 'same';
  const isViewed = viewedState === 'viewed';
  const title = isSame ? `The same edit in ${count} files` : `${count} files moved, nothing edited`;
  const toggle = (): void => onToggleOpen({ id: group.id });
  return (
    <section
      ref={setCard}
      data-file-path={lead.path}
      data-file-card=""
      data-group-card={group.id}
      aria-label={title}
      className="flex min-w-0 flex-col gap-tight"
    >
      <div
        data-slot="diff-file-header"
        className="flex h-9 min-w-0 items-center justify-between gap-tight rounded-lg bg-subtle px-1"
      >
        <Button
          size="sm"
          variant="quiet"
          aria-expanded={isOpen}
          className="min-w-0 text-foreground"
          onClick={toggle}
        >
          <ChevronRight
            size={ICON_SIZE.row}
            aria-hidden
            className={cn('shrink-0 text-muted-foreground', isOpen && 'rotate-90')}
          />
          <FileStatusMark status={lead.status} />
          <span className="min-w-0 truncate">{title}</span>
        </Button>
        {onToggleViewed === null ? null : (
          <Checkbox
            checked={isViewed}
            disabled={viewedState === 'checking'}
            onChange={() => onToggleViewed(lead, !isViewed)}
            label={`Viewed, all ${count}`}
            className="h-7 shrink-0 rounded-md pl-0.5 pr-2 text-meta text-muted-foreground hover:bg-hover hover:text-foreground"
          />
        )}
      </div>
      {isSame && !isViewed ? (
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-h-7 min-w-0 items-center justify-between gap-default text-meta text-muted-foreground">
            <span className="min-w-0 truncate">{`Shown once, in ${lead.path}`}</span>
            <Button size="xs" variant="ghost" onClick={toggle}>
              {`Show the ${count} files`}
            </Button>
          </div>
          <OwnLines file={lead} />
        </div>
      ) : null}
      {!isSame && isOpen ? (
        <ul className="flex min-w-0 flex-col gap-1 px-2 text-meta text-muted-foreground">
          {members.map((file) => (
            <li key={file.path} className="min-w-0 truncate">
              {file.oldPath ?? file.path} <span aria-label="to">→</span>{' '}
              <span className="text-foreground">{file.path}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};
