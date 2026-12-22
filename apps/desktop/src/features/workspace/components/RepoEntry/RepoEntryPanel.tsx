import { useRef, useState, type KeyboardEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Check, RefreshCw } from '@goodboy/ui/icons';
import {
  Button,
  Disclosure,
  EmptyLine,
  ICON_SIZE,
  IconButton,
  ScrollFade,
  SearchField,
} from '@goodboy/ui';
import type { BaseDivergence, Project, ProjectId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useToast } from '../../../../shared/components/Toast';
import { usePressed } from '../../../../shared/hooks/usePressed';

import { openFolder } from '../../../open/openFolder';
import { revealInFileManager } from '../../../../shared/lib/reveal';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { pullBaseSummary } from '../../pullBase/pullBaseSummary';
import { LazyProjectGitDetail } from '../ProjectGitPill/LazyProjectGitDetail';
import { RepoEntryRow } from './RepoEntryRow';
import { repoGroupsOf } from './repoGroupsOf';
import { repoNavTargetOf } from './repoNavTargetOf';
import { repoRowFactsOf, type RepoRowFacts } from './repoRowFactsOf';
import { OPEN_FAILED } from '../../../../store/slices/notifications/errorRecovery';

type Entry = {
  readonly project: Project;
  readonly report: BaseDivergence | undefined;
};

type Row = Entry & {
  readonly facts: RepoRowFacts;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly entries: ReadonlyArray<Entry>;
};

type PullParams = {
  readonly projectIds: ReadonlyArray<ProjectId>;
};

type RowParams = {
  readonly row: Row;
};

type ProjectParams = {
  readonly project: Project;
};

const PULL_ALL_KEY = 'pull-all';
const FILTER_FROM = 6;
const SHOWN_MAX = 40;

type KeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

type StatusLineParams = {
  readonly isChecking: boolean;
  readonly checkedAt: number | undefined;
};

const statusLineOf = ({ isChecking, checkedAt }: StatusLineParams): string => {
  if (isChecking) {
    return 'Checking origin…';
  }
  if (checkedAt === undefined) {
    return 'Not checked yet';
  }
  return `Checked ${formatAge({ from: checkedAt, now: Date.now() })}`;
};

export const RepoEntryPanel = ({ workspaceId, entries }: Props) => {
  const [openProjectId, setOpenProjectId] = useState<ProjectId | null>(null);
  const [isQuietOpen, setIsQuietOpen] = useState(false);
  const [query, setQuery] = useState('');
  const sectionRef = useRef<HTMLElement>(null);
  const isChecking = useAppStore((state) => state.repoCheckInFlight[workspaceId] === true);
  const checkedAt = useAppStore((state) => state.repoCheckedAt[workspaceId]);
  const pulls = useAppStore(
    useShallow((state) => entries.map((entry) => state.repoPull[entry.project.id])),
  );
  const openStatus = useAppStore((state) =>
    openProjectId === null ? null : (state.projectGitStatus[openProjectId] ?? null),
  );
  const checkRepoDivergence = useAppStore((state) => state.checkRepoDivergence);
  const pullRepoBases = useAppStore((state) => state.pullRepoBases);
  const reportError = useAppStore((state) => state.reportError);
  const { showToast } = useToast();
  const pressed = usePressed();
  const rows: ReadonlyArray<Row> = entries.map((entry, index) => ({
    ...entry,
    facts: repoRowFactsOf({ report: entry.report, pull: pulls[index] }),
  }));
  const hasFilter = entries.length > FILTER_FROM;
  const needle = hasFilter ? query.trim().toLowerCase() : '';
  const isFiltering = needle !== '';
  const matches = isFiltering
    ? rows.filter((row) => row.project.name.toLowerCase().includes(needle))
    : rows;
  const groups = repoGroupsOf({ entries: matches });
  const listed = isFiltering ? [...groups.attention, ...groups.quiet] : groups.attention;
  const shown = listed.slice(0, SHOWN_MAX);
  const pullable = rows.filter((row) => row.facts.isPullable);
  const isPullingAll = pressed.pressedKey === PULL_ALL_KEY;

  const recheck = (): void => {
    void checkRepoDivergence({ workspaceId, maxAgeMs: 0 });
  };

  const pull = async ({ projectIds }: PullParams): Promise<void> => {
    const outcomes = await pullRepoBases({ workspaceId, projectIds });
    if (outcomes.length === 0) {
      return;
    }
    const summary = pullBaseSummary({ outcomes });
    showToast({
      kind: summary.kind,
      title: summary.title,
      message: summary.lines.join('\n'),
      dedupeKey: 'pull-base',
    });
  };

  const reveal = async ({ project }: ProjectParams): Promise<void> => {
    try {
      await revealInFileManager({ path: project.rootPath });
    } catch (error) {
      void reportError({
        recovery: OPEN_FAILED,
        title: `Couldn't show ${project.name} in Finder`,
        error,
        workspaceId,
      });
    }
  };

  const openEditor = async ({ project }: ProjectParams): Promise<void> => {
    await openFolder({ path: project.rootPath });
  };

  const onKeyDown = ({ event }: KeyParams): void => {
    const container = sectionRef.current;
    if (container === null || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) {
      return;
    }
    const target = repoNavTargetOf({
      container,
      active: document.activeElement,
      step: event.key === 'ArrowDown' ? 1 : -1,
    });
    if (target === null) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    target.focus();
  };

  const rowOf = ({ row }: RowParams) => (
    <RepoEntryRow
      key={row.project.id}
      project={row.project}
      base={row.report?.base ?? row.project.baseBranch ?? null}
      facts={row.facts}
      isOpen={openProjectId === row.project.id}
      isChecking={isChecking}
      detail={
        <LazyProjectGitDetail
          project={row.project}
          status={openProjectId === row.project.id ? openStatus : null}
        />
      }
      onToggle={() =>
        setOpenProjectId((current) => (current === row.project.id ? null : row.project.id))
      }
      onPull={() => void pull({ projectIds: [row.project.id] })}
      onRetry={recheck}
      onReveal={() => void reveal({ project: row.project })}
      onOpenEditor={() => void openEditor({ project: row.project })}
    />
  );

  return (
    <section
      ref={sectionRef}
      aria-label="Projects"
      data-repo-section=""
      className="flex flex-col gap-tight p-2"
      onKeyDown={(event) => onKeyDown({ event })}
    >
      <div data-repo-header="" className="flex h-7 shrink-0 items-center gap-tight px-1">
        <span className="shrink-0 text-meta text-foreground">Projects</span>
        <span className="min-w-0 flex-1 truncate text-meta text-muted-foreground">
          {statusLineOf({ isChecking, checkedAt })}
        </span>
        {pullable.length >= 2 || isPullingAll ? (
          <Button
            size="xs"
            variant="primary"
            isBusy={isPullingAll}
            busyLabel="Pulling"
            onClick={() =>
              void pressed.press({
                key: PULL_ALL_KEY,
                task: () => pull({ projectIds: pullable.map((row) => row.project.id) }),
              })
            }
          >
            Pull all
          </Button>
        ) : null}
        <IconButton
          variant="ghost"
          icon={RefreshCw}
          iconSize={ICON_SIZE.row}
          label="Check now"
          tooltip="Check now"
          size="xs"
          busy={isChecking}
          onClick={recheck}
          className="shrink-0"
        />
      </div>
      {hasFilter ? (
        <div data-repo-filter="" className="flex">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Filter projects"
            ariaLabel="Filter projects"
          />
        </div>
      ) : null}
      <ScrollFade className="max-h-60" viewportClassName="flex flex-col gap-tight">
        {shown.map((row) => rowOf({ row }))}
        {listed.length > shown.length ? (
          <span className="px-2 text-meta text-muted-foreground">
            {`${listed.length - shown.length} more. Filter the list to find one.`}
          </span>
        ) : null}
        {isFiltering && listed.length === 0 ? <EmptyLine>No project matches</EmptyLine> : null}
        {isFiltering || groups.quietLine === null ? null : (
          <Disclosure
            testId="repo-quiet"
            isOpen={isQuietOpen}
            onToggle={() => setIsQuietOpen((isOpen) => !isOpen)}
            triggerClassName="h-7 text-meta text-muted-foreground"
            label={
              <span className="flex min-w-0 items-center gap-tight">
                <Check size={ICON_SIZE.mark} aria-hidden className="shrink-0" />
                <span className="truncate">{groups.quietLine}</span>
              </span>
            }
          >
            {groups.quiet.slice(0, SHOWN_MAX).map((row) => rowOf({ row }))}
          </Disclosure>
        )}
      </ScrollFade>
    </section>
  );
};
