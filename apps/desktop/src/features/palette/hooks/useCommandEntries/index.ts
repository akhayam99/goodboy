import { pullPaletteRepos } from '../../pullPaletteRepos';
import { destinationEntryOf } from '../../destinationEntryOf';
import { footDestinationEntryOf } from '../../footDestinationEntryOf';
import { useMemo } from 'react';
import { CircleArrowUp, PanelLeft, Plus, RotateCcw, Smartphone } from '@goodboy/ui/icons';
import { useCurrentInnerColumn } from '@goodboy/ui';
import type { AgentId, ProjectScript, SessionId, Workflow } from '@goodboy/types';
import {
  EMPTY_ARRAY,
  agentPlace,
  useAppStore,
  useCurrentSession,
  useCurrentWorkspace,
  useSessionPlans,
  useSessions,
  useWorkspaces,
} from '../../../../store';
import { useUnreadSessionIds } from '../../../../shared/hooks/useUnreadSessionIds';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { NAMES, formerNamesOf } from '../../../../shared/utils/names';
import { switchMaterial, useAppliedMaterial } from '../../../../shared/lib/material';
import { switchTheme, useThemeStore } from '../../../../shared/lib/theme';
import { classifyAgent } from '../../../session/agent-kind';
import { useLensDestinations } from '../../../session/hooks/useLensDestinations';
import { requestNewSession } from '../../../session/requestNewSession';
import { openReportSheet } from '../../../bug-report/openReportSheet';
import { openSettings } from '../../../settings/openSettings';
import { openSessionTerminalHere } from '../../../terminal/openSessionTerminalHere';
import { openWorkspaceTerminal } from '../../../terminal/openWorkspaceTerminal';
import { openNewWorkspace } from '../../../workspace/openNewWorkspace';
import { useIsMainWindow } from '../../../workspace/useIsMainWindow';
import { getWizardState, resumeSetup } from '../../../onboarding/onboardingSettings';
import { useSettingsDirectory } from '../../../settings/hooks/useSettingsDirectory';
import {
  CONNECTIONS_SETTING_KEY,
  SETTING_ROW_KEY_PREFIX,
  settingsPaletteEntries,
  type WorkspaceOpenParams,
} from '../../../settings/settingsPaletteEntries';
import { openWorkspacePage } from '../../../workspace/openWorkspacePage';
import { connectionPaletteEntries } from '../../../connections/connectionPaletteEntries';
import { guidePaletteEntries } from '../../../settings/guidePaletteEntries';
import { checkForUpdatesNow } from '../../../updater/checkForUpdatesNow';
import type { SettingsFocus } from '../../../settings/settingsFocus';
import { REPLY_VOICE_ROW } from '../../../settings/replyVoiceRow';
import { hasReplyVoiceOf } from '../../../voice/reply/hasReplyVoiceOf';
import { useToast } from '../../../../shared/components/Toast';
import { agentEntries } from '../../sources/agentEntries';
import { startRunFromPresetEntries } from '../../sources/startRunFromPresetEntries';
import { openStartRun } from '../../../session/startRun/openStartRun';
import { openArtifactAnywhere } from '../../../plans/openArtifactAnywhere';
import { requestAskReset } from '../../../session/ask/requestAskReset';
import { isAskStreaming } from '../../../../store/slices/ask/isAskStreaming';
import { selectIsAskOpen } from '../../../../store/slices/ask/selectIsAskOpen';
import { artifactEntries } from '../../sources/artifactEntries';
import { sessionEntries } from '../../sources/sessionEntries';
import { markAllReadEntries } from '../../sources/markAllReadEntries';
import { dockPanelEntries } from '../../sources/dockPanelEntries';
import { stagePaneEntries } from '../../sources/stagePaneEntries';
import { selectStageTree } from '../../../../shared/navigation/selectStageTree';
import { resetLayoutEntry } from '../../sources/resetLayoutEntry';
import { calendarEntries } from '../../sources/calendarEntries';
import { CALENDAR_SPAN_KEY } from '../../../calendar/calendarSpanKey';
import { parseCalendarSpan } from '../../../calendar/parseCalendarSpan';
import { saveCalendarSpan } from '../../../calendar/saveCalendarSpan';
import { stepShownDay } from '../../../calendar/stepShownDay';
import { calendarStepDaysOf } from '../../../calendar/calendarStepDaysOf';
import { workspaceEntries } from '../../sources/workspaceEntries';
import { scriptPinEntries } from '../../sources/scriptPinEntries';
import { useScriptPins } from '../../../scripts';
import { scriptPinId } from '../../../scripts/scriptPinId';
import { paletteScriptRunner } from '../../paletteScriptRunner';
import { repoEntries } from '../../sources/repoEntries';
import { goToEntries } from '../../sources/goToEntries';
import { glassEntry } from '../../sources/glassEntry';
import { themeEntries } from '../../sources/themeEntries';
import { leadEntries } from '../../sources/leadEntries';
import { useOpenLeadRows } from '../useOpenLeadRows';
import { openSessionAnywhere } from '../../openSessionAnywhere';
import type { PaletteEntry } from '../../types';
import { useSessionsEverywhere } from '../useSessionsEverywhere';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import { useShallow } from 'zustand/react/shallow';
import { openProjectWorktrees } from '../../../storage/openProjectWorktrees';
import { worktreesPaletteEntries } from '../../../storage/worktreesPaletteEntries';
import { openPairDevice } from '../../../companion/openPairDevice';

const PAIR_SEPARATOR = '\u0000';

const LIST_SEPARATOR = '\u0001';

const openSettingsDoor = (focus: SettingsFocus): void => openSettings({ ...focus, door: true });

const openWorkspaceSettings = ({ section, row, flow }: WorkspaceOpenParams): void =>
  openWorkspacePage({ section, row, flow, isReplace: true });

export const useCommandEntries = (): ReadonlyArray<PaletteEntry> => {
  const workspaces = useWorkspaces();
  const projects = useAppStore((s) => s.projects);
  const sessions = useSessions();
  const everywhere = useSessionsEverywhere();
  const currentWorkspace = useCurrentWorkspace();
  const currentSession = useCurrentSession();
  const settingsGroups = useSettingsDirectory();
  const providers = useAppStore((s) => s.providers);
  const sessionId = currentSession === null ? null : (currentSession.id as SessionId);
  const openWorkspace = useAppStore((s) => s.openWorkspace);
  const navigate = useAppStore((s) => s.navigate);
  const projectPairs = useAppStore((s) =>
    Object.entries(s.sessionProjectMounts)
      .flatMap(([id, list]) => {
        const name = list[0]?.mountName;
        return name === undefined ? [] : [`${id}${PAIR_SEPARATOR}${name}`];
      })
      .join(LIST_SEPARATOR),
  );
  const scripts = useAppStore((s) =>
    currentWorkspace !== null
      ? (s.projectScripts[currentWorkspace.id] ?? EMPTY_ARRAY)
      : EMPTY_ARRAY,
  ) as ReadonlyArray<ProjectScript>;
  const workflows: ReadonlyArray<Workflow> = useAppStore((s) =>
    currentWorkspace !== null
      ? (s.phaseTemplates[currentWorkspace.id] ?? EMPTY_ARRAY)
      : EMPTY_ARRAY,
  );
  const agents = useAppStore((s) =>
    sessionId === null ? EMPTY_ARRAY : (s.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY),
  );
  const artifacts = useAppStore((s) =>
    sessionId === null ? EMPTY_ARRAY : (s.sessionArtifacts[sessionId] ?? EMPTY_ARRAY),
  );
  const plans = useSessionPlans(sessionId);
  const agentKindOverride = useAppStore((s) => s.agentKindOverride);
  const isAskOpen = useAppStore(
    (s) => sessionId !== null && selectIsAskOpen({ state: s, sessionId }),
  );
  const isAskReplying = useAppStore((s) =>
    sessionId === null ? false : isAskStreaming({ state: s, sessionId }),
  );
  const isInSession = useAppStore((s) => sessionId !== null && s.appStudio === null);
  const isOnCalendar = useAppStore((s) => s.appStudio?.kind === 'calendar');
  const calendarSpan = useAppStore((s) =>
    parseCalendarSpan({
      raw:
        currentWorkspace !== null
          ? s.workspaceValues[currentWorkspace.id]?.[CALENDAR_SPAN_KEY]
          : undefined,
    }),
  );
  const destinations = useLensDestinations({ sessionId });
  const workspaceProjects = useMemo(
    () =>
      currentWorkspace === null
        ? []
        : projects.filter((project) => project.workspaceId === currentWorkspace.id),
    [projects, currentWorkspace],
  );
  const projectGitStatus = useAppStore((s) => s.projectGitStatus);
  const sessionProjectIds = useAppStore(
    useShallow((state) =>
      sessionId === null
        ? EMPTY_ARRAY
        : (state.sessionMounts?.[sessionId] ?? state.sessionProjectMounts[sessionId] ?? []).map(
            (mount) => mount.projectId,
          ),
    ),
  );
  const scriptPins = useScriptPins({ projectIds: workspaceProjects.map((project) => project.id) });
  const reportError = useAppStore((s) => s.reportError);
  const markSessionsRead = useAppStore((s) => s.markSessionsRead);
  const dockGrid = useAppStore((s) => s.drawerGrid);
  const dockWorkspaceId = useAppStore((s) => s.currentWorkspaceId);
  const stageTree = useAppStore((s) => selectStageTree({ state: s }));
  const stageMaximizedId = useAppStore((s) =>
    s.currentWorkspaceId === null ? null : (s.shellStageMaximized[s.currentWorkspaceId] ?? null),
  );
  const unreadSessionIds = useUnreadSessionIds({ sessions });
  const { showToast } = useToast();
  const innerColumn = useCurrentInnerColumn();
  const isInMainWindow = useIsMainWindow();
  const leadRows = useOpenLeadRows({ workspaceId: currentWorkspace?.id ?? null });
  const canResumeSetup = isInMainWindow && getWizardState() !== 'done';
  const themePreference = useThemeStore((state) => state.preference);
  const material = useAppliedMaterial();
  const hasReplyVoice = useAppStore((state) => hasReplyVoiceOf({ state }));

  return useMemo<ReadonlyArray<PaletteEntry>>(() => {
    const now = Date.now();
    const hasWorkspace = currentWorkspace !== null;
    const projectNames = new Map(
      projectPairs
        .split(LIST_SEPARATOR)
        .filter((pair) => pair !== '')
        .map((pair) => {
          const [id = '', name = ''] = pair.split(PAIR_SEPARATOR);
          return [id, name] as const;
        }),
    );
    const out: Array<PaletteEntry> = [
      ...sessionEntries({
        sessions,
        otherSessions: everywhere,
        workspaces,
        currentWorkspaceId: currentWorkspace?.id ?? null,
        projectNames,
        now,
        open: openSessionAnywhere,
      }),
    ];

    if (isAskOpen && !isAskReplying && sessionId !== null) {
      out.push({
        key: 'action:ask-reset',
        label: NAMES.newQuestion,
        secondary: [...formerNamesOf(NAMES.newQuestion), 'Reset Ask', 'New Ask chat'],
        kind: 'action',
        group: 'action',
        icon: RotateCcw,
        shortcut: 'ask.reset',
        run: () => {
          requestAskReset({ sessionId });
        },
      });
    }

    out.push(...markAllReadEntries({ sessionIds: unreadSessionIds, markRead: markSessionsRead }));
    out.push(...dockPanelEntries({ grid: dockGrid, workspaceId: dockWorkspaceId }));
    out.push(
      ...stagePaneEntries({
        tree: stageTree,
        workspaceId: currentWorkspace?.id ?? null,
        maximizedId: stageMaximizedId,
      }),
    );
    out.push(resetLayoutEntry());
    if (currentWorkspace !== null) {
      const calendarWorkspaceId = currentWorkspace.id;
      out.push(
        ...calendarEntries({
          isOnCalendar,
          span: calendarSpan,
          onStep: ({ direction }) =>
            stepShownDay({
              days: calendarStepDaysOf({
                shown: useAppStore.getState().calendarDaysShown,
                span: calendarSpan,
              }),
              direction,
              now: Date.now(),
            }),
          onToday: () => useAppStore.getState().showCalendarDay({ day: null }),
          onSpan: ({ span }) => void saveCalendarSpan({ workspaceId: calendarWorkspaceId, span }),
        }),
      );
    }
    out.push(
      ...worktreesPaletteEntries({
        sessionId,
        projects: workspaceProjects,
        sessionProjectIds,
        open: openProjectWorktrees,
      }),
    );

    if (sessionId !== null) {
      out.push(
        ...agentEntries({
          sessionId,
          agents,
          kindOf: ({ agent }) =>
            classifyAgent({ agent, override: agentKindOverride[agent.id as AgentId] ?? null }),
          open: ({ agentId }) => navigate({ to: agentPlace({ sessionId, agentId }) }),
        }),
        ...startRunFromPresetEntries({ sessionId, workflows, open: openStartRun }),
        ...artifactEntries({
          sessionId,
          plans,
          artifacts,
          open: ({ artifactId }) => openArtifactAnywhere({ sessionId, artifactId }),
        }),
      );
      for (const destination of destinations) {
        out.push(destinationEntryOf({ sessionId, destination }));
      }
    }

    out.push(...workspaceEntries({ workspaces, projects, open: openWorkspace }));

    out.push(...goToEntries({ hasWorkspace }));

    if (hasWorkspace) {
      const workspaceId = currentWorkspace.id;
      out.push(
        ...leadEntries({
          rows: leadRows,
          open: ({ sessionId: leadSessionId, agentId }) =>
            navigate({ to: agentPlace({ sessionId: leadSessionId, agentId }) }),
        }),
        {
          key: 'action:new-session',
          label: 'New session',
          kind: 'create',
          group: 'action',
          icon: Plus,
          shortcut: 'session.new',
          run: requestNewSession,
        },
        {
          key: 'action:new-chat',
          label: 'New chat',
          kind: 'create',
          group: 'action',
          icon: Plus,
          shortcut: 'chat.new',
          run: () => navigate({ studio: { kind: 'chat', chatId: null } }),
        },
        {
          key: 'action:new-terminal',
          label: isInSession ? 'New terminal in this session' : 'New terminal',
          kind: 'create',
          group: 'action',
          icon: Plus,
          secondary: ['Open in Terminal', 'New terminal'],
          run: () =>
            isInSession && sessionId !== null
              ? void openSessionTerminalHere({ sessionId, isFresh: true })
              : void openWorkspaceTerminal({ workspaceId, isFresh: true }),
        },
      );
    }
    out.push({
      key: 'action:new-workspace',
      label: NAMES.newWorkspace,
      secondary: formerNamesOf(NAMES.newWorkspace),
      kind: 'create',
      group: 'action',
      icon: Plus,
      run: openNewWorkspace,
    });
    if (canResumeSetup) {
      out.push({
        key: 'action:resume-setup',
        label: NAMES.resumeSetup,
        kind: 'action',
        group: 'action',
        icon: RotateCcw,
        run: () => resumeSetup({ hasWorkspace: workspaces.length > 0 }),
      });
    }

    const runner = paletteScriptRunner({
      sessionId,
      workspaceId: currentWorkspace?.id ?? null,
      showToast,
      reportError,
    });
    out.push(
      ...scriptPinEntries({
        projects: workspaceProjects,
        pins: scriptPins,
        saved: scripts,
        runner,
      }),
    );

    out.push(
      ...repoEntries({
        projects: workspaceProjects,
        statuses: projectGitStatus,
        pull: (projects) => pullPaletteRepos({ projects, showToast }),
      }),
    );

    for (const script of scripts) {
      const projectName = projectById(projects, script.projectId)?.name ?? 'Folder script';
      const target = {
        projectId: script.projectId,
        projectName,
        pinId: scriptPinId({ source: 'saved', relDir: '', name: script.name, savedId: script.id }),
        name: script.name,
      };
      out.push({
        key: `script:${script.id}`,
        label: script.name,
        kind: 'script',
        group: 'script',
        icon: CONCEPT_ICONS.scripts,
        detail: projectName,
        tag: 'Script',
        step: () => runner.stepFor({ target }),
        run: () => runner.runHere({ target }),
      });
    }

    if (innerColumn !== null) {
      out.push({
        key: 'action:inner-column',
        label: innerColumn.label,
        secondary: ['fold unfold inner column rail list'],
        kind: 'action',
        group: 'action',
        icon: PanelLeft,
        shortcut: 'innerColumn.toggle',
        run: innerColumn.toggle,
      });
    }

    out.push(
      ...settingsPaletteEntries({
        groups: settingsGroups,
        hasWorkspace,
        open: openSettingsDoor,
        openWorkspace: openWorkspaceSettings,
      }).filter(
        (entry) =>
          entry.key !== 'setting:app:shortcuts' &&
          entry.key !== `${SETTING_ROW_KEY_PREFIX}pair-iphone` &&
          (hasReplyVoice || entry.key !== `${SETTING_ROW_KEY_PREFIX}${REPLY_VOICE_ROW}`) &&
          (!hasWorkspace || entry.key !== CONNECTIONS_SETTING_KEY),
      ),
      ...connectionPaletteEntries({ providers, hasWorkspace }),
      ...themeEntries({ current: themePreference, choose: switchTheme }),
      glassEntry({ current: material, choose: switchMaterial }),
      {
        key: 'action:check-updates',
        label: 'Check for updates',
        kind: 'action',
        group: 'action',
        icon: CircleArrowUp,
        secondary: ['update upgrade version'],
        run: checkForUpdatesNow,
      },
      {
        key: 'action:pair-device',
        label: NAMES.pairIphone,
        secondary: formerNamesOf(NAMES.pairIphone),
        kind: 'page',
        group: 'action',
        icon: Smartphone,
        run: openPairDevice,
      },
      footDestinationEntryOf({ id: 'guide' }),
      ...(hasWorkspace ? [footDestinationEntryOf({ id: 'whatsNew' })] : []),
      {
        key: 'help:shortcuts',
        label: 'Keyboard shortcuts',
        kind: 'help',
        group: 'help',
        icon: CONCEPT_ICONS.shortcuts,
        shortcut: 'settings.shortcuts',
        secondary: formerNamesOf(NAMES.keyboardShortcuts),
        run: () => openSettingsDoor({ scope: 'app', section: 'shortcuts' }),
      },
      {
        key: 'action:report-issue',
        label: 'Report a bug',
        kind: 'help',
        group: 'help',
        icon: CONCEPT_ICONS.reportIssue,
        secondary: ['bug report issue feedback crash broken'],
        run: () => openReportSheet(),
      },
      ...guidePaletteEntries(),
    );
    return out;
  }, [
    workspaces,
    projects,
    sessions,
    everywhere,
    currentWorkspace,
    sessionId,
    projectPairs,
    agents,
    artifacts,
    plans,
    workflows,
    scripts,
    scriptPins,
    workspaceProjects,
    sessionProjectIds,
    projectGitStatus,
    agentKindOverride,
    isAskOpen,
    isAskReplying,
    isInSession,
    isOnCalendar,
    calendarSpan,
    destinations,
    openWorkspace,
    navigate,
    reportError,
    markSessionsRead,
    dockGrid,
    dockWorkspaceId,
    stageTree,
    stageMaximizedId,
    unreadSessionIds,
    showToast,
    settingsGroups,
    providers,
    innerColumn,
    canResumeSetup,
    leadRows,
    themePreference,
    material,
    hasReplyVoice,
  ]);
};
