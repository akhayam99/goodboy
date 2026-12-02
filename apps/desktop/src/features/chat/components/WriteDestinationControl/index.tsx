import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AnchoredPopover,
  Button,
  Chip,
  filterOptions,
  ICON_SIZE,
  ListboxList,
  listboxOptionId,
  useDropdown,
  useListboxKeyboard,
  FOCUS_RING,
  cn,
} from '@goodboy/ui';
import type { AgentId, MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import {
  mountDisplayName,
  writeDestinationDetail,
  writeDestinationLabel,
} from '../../../../store/slices/project-mounts/writeDestination';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useWriteDestination } from './useWriteDestination';
import { NAMES } from '../../../../shared/utils/names';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly fallback?: 'automatic';
  readonly verb?: string;
};

const REACH_LIST = new Intl.ListFormat('en', { type: 'conjunction' });

export const WriteDestinationControl = ({
  sessionId,
  agentId,
  fallback,
  verb = NAMES.startsIn,
}: Props) => {
  const { next, candidates, running, diverges, isAutomatic } = useWriteDestination({
    sessionId,
    agentId,
    fallback,
  });
  const setSessionActiveMount = useAppStore((state) => state.setSessionActiveMount);
  const reportError = useAppStore((state) => state.reportError);
  const dropdown = useDropdown({ width: 'w-96', expectedHeight: 320 });
  const [pendingMountId, setPendingMountId] = useState<MountId | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const entries = useMemo(
    () =>
      filterOptions({
        options: candidates.map((candidate) => ({
          value: candidate.mountId,
          label: mountDisplayName({
            projectName: candidate.projectName,
            mountName: candidate.mountName,
          }),
          description: `${candidate.hasGit ? candidate.branch : 'no git'} · ${candidate.worktreePath}`,
        })),
        query: '',
      }),
    [candidates],
  );
  const keyboard = useListboxKeyboard({
    items: entries.map(({ option }) => ({ label: option.label, isDisabled: false })),
    isOpen: dropdown.open,
    isTypeaheadEnabled: true,
    onOpen: () => undefined,
    onClose: dropdown.close,
    onCommit: (index) => {
      const entry = entries[index];
      if (entry !== undefined) {
        setPendingMountId(entry.option.value);
      }
    },
    onTab: () => undefined,
  });
  const { activeIndex, setActiveIndex } = keyboard;

  useEffect(() => {
    if (!dropdown.open) {
      return;
    }
    const current = entries.findIndex(({ option }) => option.value === pendingMountId);
    setActiveIndex(current === -1 ? 0 : current);
    listRef.current?.focus();
  }, [dropdown.open]);

  const nextLabel = writeDestinationLabel(next);
  const runningLabel = running === null ? null : writeDestinationLabel(running);
  const nextDetail = writeDestinationDetail(next);
  const runningDetail = running === null ? null : writeDestinationDetail(running);

  const reachNames = candidates
    .filter((candidate) => next.kind !== 'mount' || candidate.mountId !== next.mountId)
    .map((candidate) =>
      mountDisplayName({ projectName: candidate.projectName, mountName: candidate.mountName }),
    );
  const reachSentence =
    reachNames.length === 0 ? '' : ` Can also write in ${REACH_LIST.format(reachNames)}.`;

  const primaryVerb = running === null ? verb : 'Running in';
  const primaryTarget =
    running === null ? (next.kind === 'scratch' ? 'session folder' : nextLabel) : runningLabel;

  const primaryTitle =
    running === null
      ? `${verb} ${nextDetail}.${isAutomatic ? ' Picked automatically.' : ''}${reachSentence}`
      : diverges
        ? `This reply runs in ${runningDetail}. Starts in ${nextDetail}.`
        : `This reply runs in ${nextDetail}. Starts there too.${reachSentence}`;

  const Icon =
    next.kind === 'scratch'
      ? CONCEPT_ICONS.folderOpen
      : next.kind === 'root' && next.branch === null
        ? CONCEPT_ICONS.projectFolder
        : CONCEPT_ICONS.worktree;
  const hasCandidates = candidates.length > 0;

  const openPicker = () => {
    if (!hasCandidates) {
      return;
    }
    setPendingMountId(next.kind === 'mount' ? next.mountId : null);
    dropdown.toggle();
  };

  const applyPending = async () => {
    if (pendingMountId === null) {
      return;
    }
    setIsApplying(true);
    try {
      await setSessionActiveMount({ sessionId, mountId: pendingMountId });
      dropdown.close();
    } catch (error) {
      void reportError({
        recovery: CHECK_STATE,
        title: "Couldn't change where replies start",
        error,
        sessionId,
      });
    } finally {
      setIsApplying(false);
    }
  };

  const currentMountId = isAutomatic || next.kind !== 'mount' ? null : next.mountId;
  const canApply = pendingMountId !== null && pendingMountId !== currentMountId;

  const trigger = (
    <Chip
      kind="state"
      as="button"
      tone={diverges ? 'warning' : 'neutral'}
      bordered={false}
      icon={<Icon size={ICON_SIZE.row} aria-hidden />}
      label={
        <span className="flex min-w-0 items-baseline gap-1">
          <span className="shrink-0 text-muted-foreground">{primaryVerb}</span>{' '}
          <span className="min-w-0 truncate text-foreground">{primaryTarget ?? nextLabel}</span>
        </span>
      }
      title={primaryTitle}
      ariaLabel={`Where replies start. ${primaryTitle}`}
      hasPopup="dialog"
      expanded={dropdown.open}
      onClick={openPicker}
      disabled={!hasCandidates}
      className="min-w-0 max-w-full"
    />
  );

  return (
    <span className="inline-flex min-w-0 max-w-96 items-center gap-1">
      <AnchoredPopover
        dropdown={dropdown}
        role="dialog"
        ariaLabel="Choose where replies start"
        anchorClassName="flex min-w-0"
        trigger={trigger}
      >
        <div className="flex flex-col gap-3 p-3">
          <span className="text-heading text-foreground">{NAMES.startsIn}</span>

          {running !== null && diverges ? (
            <div className="flex flex-col gap-0.5 rounded-md bg-subtle px-2 py-1 text-chip">
              <span className="text-muted-foreground">This reply runs in {runningLabel}</span>
              <span className="text-muted-foreground">Starts in {nextLabel}</span>
            </div>
          ) : null}

          <div
            ref={listRef}
            tabIndex={0}
            aria-activedescendant={
              activeIndex >= 0 ? listboxOptionId({ id: listId, index: activeIndex }) : undefined
            }
            onKeyDown={keyboard.onKeyDown}
            className={cn('rounded-md outline-none', FOCUS_RING)}
          >
            <ListboxList
              id={listId}
              ariaLabel="Places a reply can start"
              entries={entries}
              activeIndex={activeIndex}
              selectedValues={pendingMountId === null ? [] : [pendingMountId]}
              onSelect={(index) => {
                const entry = entries[index];
                if (entry !== undefined) {
                  setPendingMountId(entry.option.value);
                }
              }}
              onActivate={setActiveIndex}
            />
          </div>

          <span className="text-meta text-muted-foreground">
            Every agent can write in all of them. This picks where a new reply opens its terminal,
            runs git and shows its pull request.
          </span>

          <div className="flex justify-end">
            <Button
              size="sm"
              disabled={!canApply || isApplying}
              onClick={() => void applyPending()}
            >
              {isApplying ? 'Applying…' : 'Make this the working folder'}
            </Button>
          </div>
        </div>
      </AnchoredPopover>
      {running !== null && diverges ? (
        <Chip
          tone="primary"
          kind="state"
          bordered={false}
          label={<span className="max-w-40 truncate">{`Next: ${nextLabel}`}</span>}
          title={`Starts in ${nextDetail}.`}
        />
      ) : null}
    </span>
  );
};
