import { useContext, type ReactNode } from 'react';
import { ArrowLeft, ChevronRight } from '@goodboy/ui/icons';
import { useShallow } from 'zustand/react/shallow';
import { Button, ICON_SIZE, cn } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { SessionHeadSlotsContext } from '../../sessionHeadSlotsContext';
import { CrumbLoading } from './CrumbLoading';
import { crumbFoldOf } from './crumbFoldOf';
import { SessionCrumbFold } from './SessionCrumbFold';
import { sessionCrumbsOf } from './sessionCrumbsOf';

type Props = {
  readonly session: Session;
  readonly root?: ReactNode;
  readonly current?: ReactNode;
};

type OpenParams = {
  readonly index: number;
};

const SEPARATOR_CLASS = 'shrink-0 text-faint-foreground';

const ROW_TRAIL_LENGTH = 2;

type ItemClassParams = {
  readonly index: number;
  readonly isCurrent: boolean;
  readonly isRow: boolean;
  readonly isRoot: boolean;
};

const itemClassOf = ({ index, isCurrent, isRow, isRoot }: ItemClassParams): string => {
  if (isCurrent) {
    return isRow ? 'shrink' : 'min-w-32 flex-1';
  }
  if (isRoot) {
    return 'shrink-[4]';
  }
  return index === 0 ? 'shrink-0' : 'max-w-48 shrink';
};

type CurrentParams = {
  readonly label: string | null;
};

type LabelParams = {
  readonly label: string | null;
};

const crumbLabelOf = ({ label }: LabelParams): ReactNode =>
  label === null ? <CrumbLoading /> : label;

export const SessionCrumbs = ({ session, root, current }: Props) => {
  const sessionId = session.id;
  const slots = useContext(SessionHeadSlotsContext);
  const trail = useAppStore(
    useShallow((state) =>
      sessionCrumbsOf({ state, sessionId }).map((crumb) => (crumb.isLoading ? null : crumb.label)),
    ),
  );
  const isRow = current !== undefined;
  const labels: ReadonlyArray<string | null> =
    isRow && trail.length < ROW_TRAIL_LENGTH
      ? Array.from({ length: ROW_TRAIL_LENGTH }, () => '')
      : trail;
  const open = ({ index }: OpenParams) => {
    const state = useAppStore.getState();
    const crumb = sessionCrumbsOf({ state, sessionId })[index];
    if (crumb === undefined) {
      return;
    }
    state.upTo({ to: crumb.place });
  };
  const fold = crumbFoldOf({ count: labels.length });
  const folded = fold.folded.map((index) => ({ index, label: labels[index] ?? '' }));
  const currentOf = ({ label }: CurrentParams) => {
    if (isRow) {
      return current;
    }
    return (
      <>
        {slots?.isTitleClaimed === true ? null : crumbLabelOf({ label })}
        <span
          ref={slots?.setTitle}
          data-crumb-title-slot=""
          className="flex min-w-0 items-center gap-2 empty:hidden"
        />
      </>
    );
  };
  return (
    <nav
      aria-label="Breadcrumb"
      data-session-crumbs=""
      className={cn('flex min-w-0', isRow ? 'shrink items-center' : 'h-9 flex-1')}
    >
      <ol className={cn('flex min-w-0 items-center gap-1', !isRow && 'flex-1')}>
        {fold.shown.map((index) => {
          const label = labels[index] ?? null;
          const isCurrent = index === labels.length - 1;
          const isRoot = index === 0 && root !== undefined;
          const crumb = (
            <li
              key={`${index}:${label}`}
              className={cn(
                'flex min-w-0 items-center gap-1',
                itemClassOf({ index, isCurrent, isRow, isRoot }),
              )}
            >
              {index === 0 ? null : (
                <ChevronRight size={ICON_SIZE.row} aria-hidden className={SEPARATOR_CLASS} />
              )}
              {isCurrent ? (
                <span
                  aria-current="page"
                  data-crumb-current=""
                  className={cn(
                    'flex min-w-0 items-center gap-2 truncate text-meta text-foreground',
                    index > 0 && 'px-1',
                  )}
                >
                  {currentOf({ label })}
                </span>
              ) : isRoot ? (
                root
              ) : (
                <Button
                  variant="quiet"
                  size="xs"
                  data-crumb={index}
                  data-session-back={index === 0 ? '' : undefined}
                  aria-label={index === 0 ? `Back to ${label}` : undefined}
                  className={cn('min-w-0 max-w-full', index === 0 ? 'pl-0 pr-1' : 'px-1')}
                  onClick={() => open({ index })}
                >
                  {index === 0 ? <ArrowLeft size={ICON_SIZE.row} aria-hidden /> : null}
                  <span className="min-w-0 truncate">{crumbLabelOf({ label })}</span>
                </Button>
              )}
            </li>
          );
          if (index !== 0 || folded.length === 0) {
            return crumb;
          }
          return [
            crumb,
            <li key="fold" data-crumb-fold-item="" className="flex shrink-0 items-center gap-1">
              <ChevronRight size={ICON_SIZE.row} aria-hidden className={SEPARATOR_CLASS} />
              <SessionCrumbFold crumbs={folded} onOpen={open} />
            </li>,
          ];
        })}
      </ol>
    </nav>
  );
};
