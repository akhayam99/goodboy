import { NAMES } from '../../../shared/utils/names';
import {
  CHECK_STATE,
  NOTHING_CHANGED,
  READ_FAILED,
  type ErrorRecovery,
} from '../../../store/slices/notifications/errorRecovery';
import { useEffect, useState } from 'react';
import type { Agent, MountId, SessionId } from '@goodboy/types';
import { Button, Notice } from '@goodboy/ui';
import { trustSetup } from '../../repoTrust/trustSetup';
import { actionIntentOf } from '../../actions/actionIntentOf';
import { useAppStore } from '../../../store';
import { pluralize } from '../../../shared/utils/pluralize';
import { formatDuration } from '../../../shared/utils/time/formatDuration';
import { useElapsedMs } from '../../../shared/hooks/useElapsedMs';
import {
  setupOfferKey,
  setupOfferOf,
  setupOfferValueOf,
  type SetupOffer,
} from '../newWorktreeSettings';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly worktreePath: string;
  readonly projectName: string;
  readonly branch: string;
  readonly layout?: SetupOfferLayout;
};

export type SetupOfferLayout = 'card' | 'row';

const ROW_CLASS = 'py-2';

const NO_AGENTS: ReadonlyArray<Agent> = [];

type SaveParams = {
  readonly next: SetupOffer;
  readonly title: string;
  readonly recovery: ErrorRecovery;
};

type LineParams = {
  readonly offer: SetupOffer;
};

const carriedLine = ({ offer }: LineParams): string => {
  if (offer.carried === 0 && offer.skipped === 0) {
    return '';
  }
  const copied =
    offer.carried === 0 ? 'Copied no file.' : `Copied ${pluralize(offer.carried, 'file')}.`;
  return offer.skipped === 0
    ? copied
    : `${copied} ${pluralize(offer.skipped, 'file')} left where they were.`;
};

type TextParams = {
  readonly text: string;
};

const tailLineOf = ({ text }: TextParams): string =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .at(-1) ?? '';

export const WorktreeSetupOffer = ({
  sessionId,
  mountId,
  worktreePath,
  projectName,
  branch,
  layout = 'card',
}: Props) => {
  const isRow = layout === 'row';
  const key = setupOfferKey({ mountId });
  const scriptId = `setup:${mountId}`;
  const raw = useAppStore((state) => state.settings[key]);
  const record = useAppStore((state) => state.scriptRuns[sessionId]?.[scriptId]);
  const hasAgentWorked = useAppStore((state) =>
    (state.sessionPhaseRuns[sessionId] ?? NO_AGENTS).some(
      (agent) => agent.mountId === mountId && agent.startedAt != null,
    ),
  );
  const loadSetting = useAppStore((state) => state.loadSetting);
  const saveSetting = useAppStore((state) => state.saveSetting);
  const runDiscoveredScript = useAppStore((state) => state.runDiscoveredScript);
  const cancelScript = useAppStore((state) => state.cancelScript);
  const reportError = useAppStore((state) => state.reportError);
  const offer = setupOfferOf({ raw });
  const [isRunning, setIsRunning] = useState(false);
  const isPending = record?.status === 'pending';
  const elapsedMs = useElapsedMs({
    isRunning: isPending,
    startedAt: record === undefined ? null : new Date(record.startedAt).toISOString(),
  });

  useEffect(() => {
    void loadSetting(key).catch((error: unknown) =>
      reportError({
        recovery: READ_FAILED,
        title: "Couldn't read the setup offer",
        error,
        sessionId,
      }),
    );
  }, [key, loadSetting, reportError, sessionId]);

  useEffect(() => {
    const stored = setupOfferOf({ raw });
    if (
      !hasAgentWorked ||
      stored === null ||
      stored.state !== 'offered' ||
      stored.isHeld === true
    ) {
      return;
    }
    saveSetting(key, setupOfferValueOf({ offer: { ...stored, state: 'done' } })).catch(
      (error: unknown) =>
        reportError({
          recovery: NOTHING_CHANGED,
          title: "Couldn't save the setup offer",
          error,
          sessionId,
        }),
    );
  }, [hasAgentWorked, key, raw, reportError, saveSetting, sessionId]);

  if (offer === null || offer.state === 'dismissed') {
    return null;
  }

  const save = ({ next, title: failureTitle, recovery }: SaveParams) =>
    saveSetting(key, setupOfferValueOf({ offer: next })).catch((error: unknown) =>
      reportError({ recovery, title: failureTitle, error, sessionId }),
    );
  const dismiss = () =>
    void save({
      next: { ...offer, state: 'dismissed' },
      title: "Couldn't save the setup offer",
      recovery: NOTHING_CHANGED,
    });
  const command = offer.command;
  const run = async () => {
    if (command === null) {
      return;
    }
    setIsRunning(true);
    void trustSetup({ path: worktreePath }).catch((error: unknown) =>
      reportError({
        recovery: NOTHING_CHANGED,
        title: "Couldn't remember this project's setup",
        error,
        sessionId,
      }),
    );
    try {
      const result = await runDiscoveredScript({
        sessionId,
        scriptId,
        name: 'Setup',
        command,
        cwd: worktreePath,
        mountId,
      });
      if (result.exitCode === 0) {
        await save({
          next: { ...offer, state: 'done' },
          title: "Setup ran, but its completion wasn't saved",
          recovery: CHECK_STATE,
        });
      }
    } finally {
      setIsRunning(false);
    }
  };
  const title = `Worktree ${projectName}/${branch} is ready.`;

  if (record?.status === 'pending' && command !== null) {
    const seconds = elapsedMs === null ? null : formatDuration({ durationMs: elapsedMs });
    return (
      <Notice
        tone="info"
        placement="inline"
        role="status"
        title={
          <>
            {`Running ${command}…`}
            {seconds === null ? null : <span aria-hidden>{` ${seconds}`}</span>}
          </>
        }
        className={isRow ? ROW_CLASS : undefined}
        actions={
          <Button
            variant="ghost"
            size="xs"
            intent={actionIntentOf({ verb: 'Stop' })}
            onClick={() =>
              void cancelScript(sessionId, scriptId).catch((error: unknown) =>
                reportError({
                  recovery: CHECK_STATE,
                  title: "Couldn't stop the setup",
                  error,
                  sessionId,
                }),
              )
            }
          >
            Stop
          </Button>
        }
      />
    );
  }
  if (offer.state === 'done') {
    return null;
  }
  if (record?.status === 'error' && command !== null) {
    const reason = tailLineOf({ text: record.result?.stderr ?? record.output ?? '' });
    return (
      <Notice
        tone="danger"
        placement="inline"
        role="alert"
        title={`Setup failed: ${command}`}
        body={reason === '' ? undefined : reason}
        className={isRow ? ROW_CLASS : undefined}
        actions={
          <>
            <Button variant="secondary" size="xs" isBusy={isRunning} onClick={() => void run()}>
              Retry
            </Button>
            <Button variant="ghost" size="xs" onClick={dismiss}>
              {NAMES.notNow}
            </Button>
          </>
        }
      />
    );
  }
  if (hasAgentWorked && offer.isHeld !== true) {
    return null;
  }
  const carried = carriedLine({ offer });
  const wait = offer.isHeld === true ? 'waits for you' : 'proposed';
  const proposed = command === null ? '' : `Setup ${wait}: ${command}.`;
  const detail = [carried, proposed].filter((part) => part !== '').join(' ');
  return (
    <Notice
      tone="info"
      placement="inline"
      role="status"
      title={isRow ? [title, detail].filter((part) => part !== '').join(' ') : title}
      body={isRow ? undefined : detail}
      className={isRow ? ROW_CLASS : undefined}
      actions={
        <>
          {command === null ? null : (
            <Button variant="primary" size="xs" isBusy={isRunning} onClick={() => void run()}>
              Run
            </Button>
          )}
          <Button variant="ghost" size="xs" onClick={dismiss}>
            {command === null ? 'Dismiss' : NAMES.notNow}
          </Button>
        </>
      }
    />
  );
};
