import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Button,
  DrawerFrame,
  FormActions,
  formatError,
  Input,
  Kbd,
  SegmentedTabs,
  Skeleton,
} from '@goodboy/ui';
import {
  isChatProvider,
  type ChatMessage,
  type ChatMessageId,
  type ChatSummary,
  type ProviderId,
  type SessionId,
} from '@goodboy/types';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';
import { AgentComposer } from '../../../../shared/components/AgentComposer';
import { useAgentFiles } from '../../../../shared/hooks/useAgentFiles';
import { toAttachmentInputs } from '../../../attachments/pendingAttachment';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { useAppStore } from '../../../../store';
import type { ChatHandoff } from '../../chatHandoff';
import { startWorkFromChat } from '../../startWorkFromChat';
import { openStartRun } from '../../../session/startRun/openStartRun';
import {
  parseWorkDrafter,
  serializeWorkDrafter,
  workDrafterSettingKey,
  type WorkDrafterChoice,
} from '../../workDrafter';
import type { WorkBriefDrafts } from '../../hooks/useWorkBriefDrafts';
import { useWorkBrief } from './useWorkBrief';
import { BriefItems } from './BriefItems';
import { DraftedBy } from './DraftedBy';
import { ProjectPicker } from '../../../../shared/components/ProjectPicker';
import { SessionField } from './SessionField';
import { UnlinkedNotice } from './UnlinkedNotice';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { isSubmitChord } from '../../../../shared/keyboard/isSubmitChord';

type Mode = 'new' | 'add';

type Props = {
  readonly chat: ChatSummary;
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly anchorMessageId: ChatMessageId | null;
  readonly drafts: WorkBriefDrafts;
  readonly onClose: () => void;
  readonly onDone: (handoff: ChatHandoff) => void;
};

const MODE_OPTIONS = [
  { value: 'new', label: 'New session' },
  { value: 'add', label: 'Add to a session' },
] as const satisfies ReadonlyArray<{ readonly value: Mode; readonly label: string }>;

const MODE_COPY = {
  new: {
    action: NAMES.start,
    hint: 'Creates a session and opens Start a run with this brief.',
  },
  add: {
    action: 'Add to session',
    hint: 'Opens Start a run in that session with this brief.',
  },
} satisfies Record<Mode, { readonly action: string; readonly hint: string }>;

export const TURN_INTO_WORK_LABEL = NAMES.startWorkFromChat;

type Landed = {
  readonly sessionId: SessionId;
  readonly ask: string;
  readonly title: string;
  readonly label: string;
};

export const TurnIntoWorkPanel = ({
  chat,
  messages,
  anchorMessageId,
  drafts,
  onClose,
  onDone,
}: Props) => {
  const allProjects = useAppStore((state) => state.projects);
  const allSessions = useAppStore((state) => state.sessions);
  const createSession = useAppStore((state) => state.createSession);
  const addGoalAttachments = useAppStore((state) => state.addGoalAttachments);
  const recordChatLink = useAppStore((state) => state.recordChatLink);
  const queueChatLink = useAppStore((state) => state.queueChatLink);
  const projects = useMemo(
    () =>
      allProjects.filter(
        (project) =>
          project.workspaceId === chat.workspaceId && project.disconnectedAt === undefined,
      ),
    [allProjects, chat.workspaceId],
  );
  const sessions = useMemo(
    () =>
      allSessions.filter(
        (session) =>
          session.workspaceId === chat.workspaceId &&
          session.archivedAt === undefined &&
          session.deletedAt === undefined,
      ),
    [allSessions, chat.workspaceId],
  );
  const connectedProviders = useAppStore(
    useShallow((state) =>
      state.providers
        .filter((provider) => provider.connection === 'connected')
        .map((provider) => provider.id),
    ),
  );
  const loadSetting = useAppStore((state) => state.loadSetting);
  const saveSetting = useAppStore((state) => state.saveSetting);
  const drafterKey = workDrafterSettingKey({ workspaceId: chat.workspaceId });
  const [drafter, setDrafter] = useState<WorkDrafterChoice | null>(null);
  const [isDrafterPicked, setIsDrafterPicked] = useState(false);
  const [mode, setMode] = useState<Mode>('new');
  const [sessionId, setSessionId] = useState<SessionId | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const files = useAgentFiles({
    attach: 'files',
    note: 'Files go with the session',
  });
  const [unlinked, setUnlinked] = useState<Landed | null>(null);

  const drafterProviders = useMemo<ReadonlyArray<ProviderId>>(() => {
    const offered: ReadonlyArray<ProviderId> = connectedProviders.filter(isChatProvider);
    const current = drafter?.provider ?? chat.provider;
    return offered.includes(current) ? offered : [...offered, current];
  }, [connectedProviders, drafter?.provider, chat.provider]);

  useEffect(() => {
    let isCurrent = true;
    const resolve = async (): Promise<void> => {
      const known = useAppStore.getState().settings?.[drafterKey] ?? null;
      const raw = known ?? (await loadSetting(drafterKey).catch(() => null));
      if (!isCurrent) {
        return;
      }
      setDrafter(parseWorkDrafter({ raw }) ?? { provider: chat.provider, model: chat.model });
    };
    void resolve();
    return () => {
      isCurrent = false;
    };
  }, [chat.id]);

  useEffect(() => {
    if (drafter === null || !isDrafterPicked) {
      return;
    }
    void saveSetting(drafterKey, serializeWorkDrafter({ choice: drafter })).catch(() => undefined);
  }, [drafter?.provider, drafter?.model, drafter?.effort, isDrafterPicked]);

  const projectNames = useMemo(() => projects.map((project) => project.name), [projects]);
  const { brief, pickedProjectIds, patch, setProjectIds, discard } = useWorkBrief({
    chat,
    messages,
    anchorMessageId,
    drafter,
    projectNames,
    drafts,
  });

  const changeDrafter = (choice: WorkDrafterChoice): void => {
    setIsDrafterPicked(true);
    setDrafter(choice);
  };

  const projectIds = useMemo(
    () =>
      pickedProjectIds ??
      projects
        .filter((project) => brief?.projects.includes(project.name) === true)
        .map((project) => project.id),
    [pickedProjectIds, projects, brief],
  );
  const target = sessionById(sessions, sessionId) ?? null;
  const canStart =
    brief !== null &&
    brief.goal.trim() !== '' &&
    !isStarting &&
    (mode === 'new' || target !== null);

  const cancel = (): void => {
    discard();
    onClose();
  };

  const finish = (landed: Landed): void => {
    discard();
    setUnlinked(null);
    onDone({
      id: crypto.randomUUID(),
      label: landed.label,
      title: landed.title,
      sessionId: landed.sessionId,
    });
    openStartRun({ sessionId: landed.sessionId, text: landed.ask });
  };

  const linkThenFinish = async (landed: Landed): Promise<void> => {
    try {
      await recordChatLink({
        chatId: chat.id,
        sessionId: landed.sessionId,
        messageId: anchorMessageId,
        kind: 'new',
      });
    } catch {
      setUnlinked(landed);
      setIsStarting(false);
      return;
    }
    finish(landed);
  };

  const start = async (): Promise<void> => {
    if (brief === null || !canStart) {
      return;
    }
    setIsStarting(true);
    setError(null);
    try {
      const title = brief.title.trim() === '' ? chat.title : brief.title.trim();
      const pickedProjects = projects.filter((project) => projectIds.includes(project.id));
      const started = await startWorkFromChat({
        workspaceId: chat.workspaceId,
        brief: { ...brief, title, projects: pickedProjects.map((project) => project.name) },
        target:
          mode === 'add' && target !== null
            ? { kind: 'add', sessionId: target.id }
            : { kind: 'new', projectIds: pickedProjects.map((project) => project.id) },
        createSession,
        addGoalAttachments,
        ...(files.attachments.length > 0 && {
          attachmentInputs: await toAttachmentInputs(files.attachments),
        }),
      });
      const landed: Landed = {
        sessionId: started.sessionId,
        ask: started.ask,
        title,
        label:
          mode === 'add' && target !== null
            ? `Draft added to ${sessionTitle({ session: target })}`
            : 'Started a session',
      };
      if (mode === 'add') {
        queueChatLink({
          chatId: chat.id,
          sessionId: started.sessionId,
          messageId: anchorMessageId,
        });
        finish(landed);
        return;
      }
      await linkThenFinish(landed);
    } catch (failure) {
      setError(formatError(failure));
      setIsStarting(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (isSubmitChord(event)) {
      event.preventDefault();
      void start();
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" onKeyDown={onKeyDown}>
      <DrawerFrame
        title={TURN_INTO_WORK_LABEL}
        toolbar={
          drafter === null ? (
            <p className="text-meta text-faint-foreground">Drafting from this chat</p>
          ) : (
            <DraftedBy
              choice={drafter}
              connectedProviders={drafterProviders}
              onChange={changeDrafter}
            />
          )
        }
        onClose={onClose}
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <span className="text-meta text-muted-foreground">Start as</span>
            <SegmentedTabs
              ariaLabel="Start as"
              options={MODE_OPTIONS}
              value={mode}
              onChange={setMode}
              size="sm"
              fill
            />
            <p className="text-meta text-faint-foreground">{MODE_COPY[mode].hint}</p>
            {mode === 'add' ? (
              <SessionField
                sessions={sessions}
                projects={projects}
                value={sessionId}
                onChange={setSessionId}
              />
            ) : null}
          </div>
          {brief === null ? (
            <div aria-busy className="flex flex-col gap-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : (
            <>
              <label className="flex flex-col gap-2">
                <span className="text-meta text-muted-foreground">Title</span>
                <Input
                  value={brief.title}
                  onChange={(event) => patch({ next: { title: event.target.value } })}
                />
              </label>
              <div className="flex flex-col gap-2">
                <span className="text-meta text-muted-foreground">Goal</span>
                <AgentComposer
                  kind="document"
                  label="Goal"
                  placeholder="What should this session do?"
                  attach="files"
                  files={files}
                  minRows={3}
                  maxRows={10}
                  text={brief.goal}
                  onTextChange={(goal) => patch({ next: { goal } })}
                />
              </div>
              <BriefItems
                label="Known so far"
                items={brief.know}
                emptyLabel="Nothing noted yet"
                removeLabel={(item) => `Remove ${item}`}
                onRemove={(item) =>
                  patch({ next: { know: brief.know.filter((entry) => entry !== item) } })
                }
              />
              <BriefItems
                label="Files"
                items={brief.files}
                emptyLabel="No files yet"
                isCode
                removeLabel={(item) => `Remove ${item}`}
                onRemove={(item) =>
                  patch({ next: { files: brief.files.filter((entry) => entry !== item) } })
                }
              />
              {mode === 'new' ? (
                <>
                  <div className="flex flex-col gap-2">
                    <span className="text-meta text-muted-foreground">Folder</span>
                    <ProjectPicker
                      projects={projects}
                      value={projectIds}
                      onChange={setProjectIds}
                    />
                  </div>
                </>
              ) : null}
            </>
          )}
          {unlinked === null ? null : (
            <UnlinkedNotice
              onRetry={() => void linkThenFinish(unlinked)}
              onOpen={() => finish(unlinked)}
            />
          )}
          <FormActions error={error}>
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={cancel}>
              Cancel
            </Button>
            <Button size="sm" disabled={!canStart} isBusy={isStarting} onClick={() => void start()}>
              {MODE_COPY[mode].action}
              <Kbd look="inline" aria-hidden>
                {shortcutGlyphs('composer.submit')}
              </Kbd>
            </Button>
          </FormActions>
        </div>
      </DrawerFrame>
    </div>
  );
};
