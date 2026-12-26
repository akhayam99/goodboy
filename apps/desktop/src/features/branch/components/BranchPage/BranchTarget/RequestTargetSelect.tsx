import { useCallback, useEffect, useRef, useState } from 'react';
import { Listbox } from '@goodboy/ui';
import type { RequestTargets } from '@goodboy/core/review-source';
import type { MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { isReportedError } from '../../../../../store/slices/notifications/reportedError';
import { NOTHING_CHANGED } from '../../../../../store/slices/notifications/errorRecovery';
import { usePullRequestPort } from '../../../hooks/usePullRequestPort';
import { BRANCH_PICKER_MAX_WIDTH, branchPickerOption } from '../../../../worktree/branchPicker';

export type RequestPlace = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

type Props = RequestPlace & {
  readonly prNumber: number;
  readonly target: string;
  readonly ownBranch: string;
};

type ChangeParams = {
  readonly next: string;
};

type LoadState = 'idle' | 'loading' | 'ready' | 'failed';

const NO_TARGETS: RequestTargets = { names: [], isCut: false };

const STATUS_LABEL: Readonly<Record<LoadState, string | undefined>> = {
  idle: undefined,
  loading: 'Loading branches',
  ready: undefined,
  failed: "Couldn't load branches",
};

export const RequestTargetSelect = ({ sessionId, mountId, prNumber, target, ownBranch }: Props) => {
  const changePrTarget = useAppStore((state) => state.changePrTarget);
  const reportError = useAppStore((state) => state.reportError);
  const [isOpen, setIsOpen] = useState(false);
  const [isChanging, setIsChanging] = useState(false);
  const port = usePullRequestPort({ sessionId, mountId });
  const [found, setFound] = useState<RequestTargets>(NO_TARGETS);
  const [loadState, setLoadState] = useState<LoadState>('idle');

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let isCurrent = true;
    setLoadState('loading');
    (port === null ? Promise.reject(new Error('No request')) : port.listTargets())
      .then((targets) => {
        if (isCurrent) {
          setFound(targets);
          setLoadState('ready');
        }
      })
      .catch(() => {
        if (isCurrent) {
          setLoadState('failed');
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [isOpen, port]);

  const latest = useRef({ target, isChanging });
  latest.current = { target, isChanging };
  const change = useCallback(
    async ({ next }: ChangeParams): Promise<void> => {
      if (next === latest.current.target || latest.current.isChanging) {
        return;
      }
      setIsChanging(true);
      try {
        await changePrTarget({ sessionId, mountId, prNumber, target: next });
      } catch (error) {
        if (!isReportedError(error)) {
          void reportError({
            recovery: NOTHING_CHANGED,
            title: "Couldn't change the target",
            error,
            sessionId,
          });
        }
      } finally {
        setIsChanging(false);
      }
    },
    [changePrTarget, mountId, prNumber, reportError, sessionId],
  );
  const pick = useCallback((next: string) => void change({ next }), [change]);
  const typedLabelOf = useCallback((query: string) => `Use ${query}`, []);

  const others = found.names.filter((name) => name !== ownBranch && name !== target);

  return (
    <Listbox
      ariaLabel={`Change the target, now ${target}`}
      size="sm"
      trigger="quiet"
      noun="branch"
      maxPopupWidth={BRANCH_PICKER_MAX_WIDTH}
      searchable
      searchLabel="Search branches"
      searchPlaceholder="Search branches"
      isBusy={isChanging}
      value={target}
      options={[target, ...others].map((name) => branchPickerOption({ name }))}
      create={found.isCut ? { label: typedLabelOf, onCreate: pick } : undefined}
      onChange={pick}
      onOpenChange={setIsOpen}
      status={STATUS_LABEL[loadState]}
      valueLabel={<span className="truncate">into {target}</span>}
    />
  );
};
