import type { ReactNode } from 'react';
import { ChevronRight } from '@goodboy/ui/icons';
import { useShallow } from 'zustand/react/shallow';
import { Button, ICON_SIZE } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { CrumbLoading } from './CrumbLoading';
import { crumbFoldOf } from './crumbFoldOf';
import { SessionCrumbFold } from './SessionCrumbFold';
import { sessionCrumbsOf } from './sessionCrumbsOf';

type Props = {
  readonly session: Session;
  readonly name: ReactNode;
  readonly isPageNamed: boolean;
};

type OpenParams = {
  readonly index: number;
};

const SEPARATOR_CLASS = 'shrink-0 text-faint-foreground';

type LabelParams = {
  readonly label: string | null;
};

const crumbLabelOf = ({ label }: LabelParams): ReactNode =>
  label === null ? <CrumbLoading /> : label;

export const SessionCrumbs = ({ session, name, isPageNamed }: Props) => {
  const sessionId = session.id;
  const labels: ReadonlyArray<string | null> = useAppStore(
    useShallow((state) =>
      sessionCrumbsOf({ state, sessionId, isPageNamed }).map((crumb) =>
        crumb.isLoading ? null : crumb.label,
      ),
    ),
  );
  const open = ({ index }: OpenParams) => {
    const state = useAppStore.getState();
    const crumb = sessionCrumbsOf({ state, sessionId, isPageNamed })[index];
    if (crumb === undefined) {
      return;
    }
    state.upTo({ to: crumb.place });
  };
  const fold = crumbFoldOf({ count: labels.length });
  const folded = fold.folded.map((index) => ({ index, label: labels[index] ?? '' }));
  return (
    <nav aria-label="Breadcrumb" data-session-crumbs="" className="flex h-6 min-w-0 flex-1">
      <ol className="flex min-w-0 flex-1 items-center gap-1">
        <li key="name" className="flex min-w-0 shrink items-center">
          {name}
        </li>
        {folded.length === 0 ? null : (
          <li key="fold" data-crumb-fold-item="" className="flex shrink-0 items-center gap-1">
            <ChevronRight size={ICON_SIZE.row} aria-hidden className={SEPARATOR_CLASS} />
            <SessionCrumbFold crumbs={folded} onOpen={open} />
          </li>
        )}
        {fold.shown
          .filter((index) => index > 0)
          .map((index) => {
            const label = labels[index] ?? null;
            const isCurrent = !isPageNamed && index === labels.length - 1;
            return (
              <li
                key={`${index}:${label}`}
                className="flex min-w-0 max-w-48 shrink items-center gap-1"
              >
                <ChevronRight size={ICON_SIZE.row} aria-hidden className={SEPARATOR_CLASS} />
                {isCurrent ? (
                  <span
                    aria-current="page"
                    data-crumb-current=""
                    className="min-w-0 truncate px-1 text-meta text-foreground"
                  >
                    {crumbLabelOf({ label })}
                  </span>
                ) : (
                  <Button
                    variant="quiet"
                    size="xs"
                    data-crumb={index}
                    className="min-w-0 max-w-full px-1"
                    onClick={() => open({ index })}
                  >
                    <span className="min-w-0 truncate">{crumbLabelOf({ label })}</span>
                  </Button>
                )}
              </li>
            );
          })}
      </ol>
    </nav>
  );
};
