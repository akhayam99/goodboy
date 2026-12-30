import { useEffect, useRef, useState } from 'react';
import { Button, FormActions, formatError, ICON_SIZE, inlineMarkdownText, Kbd } from '@goodboy/ui';
import { TriangleAlert, ArrowRight } from '@goodboy/ui/icons';
import type {
  ProjectId,
  SessionExternalTaskProvider,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { taskSourceOf } from '../../../../store/runtime/outsideText/taskSourceOf';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { useFollowToast } from '../../../../shared/hooks/useFollowToast';
import { issueBriefKey } from '../../../../store/slices/issue-briefs/issueBriefKey';
import { selectIssueBrief } from '../../../../store/slices/issue-briefs/selectIssueBrief';
import type { IssueBriefSource } from '../../../../store/slices/issue-briefs/types';
import { briefGoalText } from '../../shared/briefGoalText';
import { seededTitleOf } from '../../shared/seededTitleOf';
import { LaunchedNotice } from './LaunchedNotice';
import { BriefStrip } from './BriefStrip';
import { LaunchMountRow } from './LaunchMountRow';
import type { LaunchMount } from '../../../inbox/launchMountFor';

import { AgentComposer } from '../../../../shared/components/AgentComposer';
import { useAgentFiles } from '../../../../shared/hooks/useAgentFiles';
import { toAttachmentInputs } from '../../../attachments/pendingAttachment';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';

type ExternalTask = {
  readonly provider: SessionExternalTaskProvider;
  readonly externalId: string;
  readonly identifier: string;
  readonly url: string;
  readonly title: string;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly linkedSessionId: SessionId | null;
  readonly goalSeed: string;
  readonly seedTitle?: string | null;
  readonly externalTask: ExternalTask;
  readonly startLabel: string;
  readonly briefSource: IssueBriefSource | null;
  readonly onClose: () => void;
  readonly focusRequest?: number;
  readonly mount?: LaunchMount | null;
};

export const LaunchSessionPanel = ({
  workspaceId,
  linkedSessionId,
  goalSeed,
  seedTitle = null,
  externalTask,
  startLabel,
  briefSource,
  onClose,
  focusRequest = 0,
  mount = null,
}: Props) => {
  const createSession = useAppStore((state) => state.createSession);
  const requestIssueBrief = useAppStore((state) => state.requestIssueBrief);
  const briefKey = briefSource === null ? null : issueBriefKey({ sources: [briefSource] });
  const brief = useAppStore((state) => selectIssueBrief({ state, key: briefKey }));
  const followSession = useFollowToast();
  const [isShowingBrief, setIsShowingBrief] = useState(true);
  const readyBrief = brief?.status === 'ready' && briefSource !== null ? brief : null;
  const briefGoal =
    readyBrief === null || briefSource === null
      ? null
      : briefGoalText({ brief: readyBrief.brief, source: briefSource });
  const seed = isShowingBrief && briefGoal !== null ? briefGoal : goalSeed;
  const briefTitle = isShowingBrief && readyBrief !== null ? readyBrief.brief.title : null;
  const [goal, setGoal] = useState(seed);
  const [isBusy, setBusy] = useState(false);
  const files = useAgentFiles({ attach: 'files', note: 'Files go with the goal' });
  const [error, setError] = useState<string | null>(null);
  const mountSeed = mount?.selectedId ?? null;
  const [projectId, setProjectId] = useState<ProjectId | null>(mountSeed);
  const [isProjectPicked, setIsProjectPicked] = useState(false);
  const goalSeedRef = useRef(seed);
  const outsideRef = useRef<ReadonlySet<string>>(new Set());
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (focusRequest === 0) {
      return;
    }
    const goalField = sectionRef.current?.querySelector('textarea') ?? null;
    goalField?.focus();
  }, [focusRequest]);

  useEffect(() => {
    if (!isProjectPicked) {
      setProjectId(mountSeed);
    }
  }, [isProjectPicked, mountSeed]);

  useEffect(() => {
    const previousSeed = goalSeedRef.current;
    goalSeedRef.current = seed;
    setGoal((current) => (current === previousSeed ? seed : current));
  }, [seed]);

  useEffect(() => {
    outsideRef.current = new Set([
      ...outsideRef.current,
      goalSeed,
      briefGoal ?? '',
      briefTitle ?? '',
    ]);
  }, [goalSeed, briefGoal, briefTitle]);

  const briefSourceRef = useRef(briefSource);
  briefSourceRef.current = briefSource;
  const briefSignature = briefSource === null ? null : `${briefSource.title}\n${briefSource.body}`;

  useEffect(() => {
    const source = briefSourceRef.current;
    if (source === null || linkedSessionId !== null) {
      return;
    }
    void requestIssueBrief({ sources: [source], workspaceId, sessionId: null });
  }, [briefKey, briefSignature, linkedSessionId, requestIssueBrief, workspaceId]);

  const toggleBrief = () => {
    const next = !isShowingBrief;
    const nextSeed = next && briefGoal !== null ? briefGoal : goalSeed;
    goalSeedRef.current = nextSeed;
    setIsShowingBrief(next);
    setGoal(nextSeed);
  };

  const retryBrief = () => {
    if (briefSource === null) {
      return;
    }
    void requestIssueBrief({ sources: [briefSource], workspaceId, sessionId: null, isRetry: true });
  };

  const canLaunch = goal.trim() !== '' && !isBusy;

  const launch = async () => {
    setError(null);
    setBusy(true);
    const title =
      briefTitle ??
      seededTitleOf({
        goal,
        seeds: [goalSeed, ...outsideRef.current],
        seedTitle,
      });
    try {
      const { session } = await createSession({
        workspaceId,
        goal,
        ...(files.attachments.length > 0 && {
          attachmentInputs: await toAttachmentInputs(files.attachments),
        }),
        ...(title !== null && { title }),
        ...(mount !== null && projectId !== null && { projectId, projectReason: mount.reason }),
        externalTasks: [externalTask],
        outsideTexts: [
          ...new Set([goalSeed, briefGoal ?? '', briefTitle ?? '', ...outsideRef.current]),
        ]
          .filter((text) => text !== '')
          .map((text) => ({
            source: taskSourceOf({ identifier: externalTask.identifier }),
            text,
          })),
      });
      followSession({
        title: 'Session started',
        message: inlineMarkdownText({ text: session.goal }),
        target: { place: sessionPlace({ sessionId: session.id }) },
        startKey: session.id,
      });
      onClose();
    } catch (launchError) {
      setError(formatError(launchError));
    } finally {
      setBusy(false);
    }
  };

  if (linkedSessionId != null) {
    return <LaunchedNotice sessionId={linkedSessionId} isLinkedToIssue onOpened={onClose} />;
  }

  return (
    <section
      ref={sectionRef}
      aria-label={startLabel}
      className="flex flex-col gap-1 rounded-md border border-border-soft bg-subtle p-2"
    >
      {briefSource !== null && brief !== null && brief.status !== 'unavailable' && (
        <BriefStrip
          source={briefSource}
          entry={brief}
          isShowingBrief={isShowingBrief}
          onToggle={toggleBrief}
          onRetry={retryBrief}
        />
      )}
      {briefTitle !== null && (
        <p className="px-2 text-meta font-semibold text-foreground">{briefTitle}</p>
      )}
      {mount !== null && (
        <LaunchMountRow
          mount={mount}
          selectedId={projectId}
          disabled={isBusy}
          onChange={(next) => {
            setIsProjectPicked(true);
            setProjectId(next);
          }}
        />
      )}
      <AgentComposer
        kind="document"
        text={goal}
        onTextChange={setGoal}
        attach="files"
        files={files}
        onSubmit={() => void launch()}
        isSubmitBlocked={!canLaunch}
        minRows={2}
        maxRows={10}
        isDisabled={isBusy}
        label="Session goal"
        placeholder="What should this session do?"
        className="bg-background"
        textClassName="leading-relaxed"
      />

      {error != null ? (
        <span role="alert" className="flex items-start gap-1 px-2 text-meta text-danger">
          <TriangleAlert size={ICON_SIZE.row} aria-hidden className="mt-0.5 shrink-0" />
          {error}
        </span>
      ) : null}

      <FormActions
        className="px-1"
        leading={
          brief?.status === 'loading' || readyBrief !== null ? (
            <p className="min-w-0 truncate px-1 text-meta text-faint-foreground">
              Edited text is never replaced by the brief.
            </p>
          ) : null
        }
      >
        <Button
          size="sm"
          onClick={() => void launch()}
          isBusy={isBusy}
          busyLabel={NAMES.starting}
          disabled={goal.trim() === ''}
          className="shrink-0"
        >
          {startLabel}
          {!isBusy ? (
            <Kbd look="inline" isOnTone aria-hidden>
              {shortcutGlyphs('composer.submit')}
            </Kbd>
          ) : null}
          {!isBusy ? <ArrowRight size={ICON_SIZE.row} aria-hidden /> : null}
        </Button>
      </FormActions>
    </section>
  );
};
