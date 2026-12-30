import type { ReactNode } from 'react';
import { cleanup, renderHook } from '@testing-library/react';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import { toolLinesOf } from '@goodboy/core/voice';
import { DOCK_TOOLS } from '../../../features/commands/map/dockTools';
import { COMMAND_MAP } from '../../../features/commands/map/commandMap';
import { SETTINGS_SECTIONS } from '../../../features/commands/map/settingsSections';
import { VOICE_SETTINGS } from '../../../features/commands/map/voiceSettings';
import { brandedId } from '../../../features/history/testing/brandedId';
import { useCommandEntries } from '../../../features/palette/hooks/useCommandEntries';
import { railToolsOf } from '../../../features/session/components/SessionTools/railToolsOf';
import { availableSettingRows } from '../../../features/settings/availableSettingRows';
import { shortcutRows } from '../../../features/settings/components/SettingsStudio/shortcutRows';
import { GUIDE_CHAPTERS } from '../../../features/settings/guide/guideChapters';
import { APP_SECTIONS } from '../../../features/settings/pages/appSections';
import { SETTING_WORDS } from '../../../features/settings/settingWords';
import { COMMAND_SUMMARIES } from '../../../features/voice/commandSummaries';
import { boxHintOf } from '../../../features/voice/listening/boxHintOf';
import { CONSENT_READS } from '../../../features/voice/privateReads/consentReads';
import { offeredVoiceToolsOf } from '../../../features/voice/tools/offeredVoiceToolsOf';
import { ToastProvider } from '../../../shared/components/Toast';
import { withTalkHint } from '../../../shared/dictation/withTalkHint';
import { SHORTCUTS } from '../../../shared/keyboard/registry';
import { isOffered } from '../../../shared/platform/isOffered';
import { buildLendGuard } from '../../../store/slices/turn/lend/lendGuard';
import { importStore, resetStoryStore, stubStoryInvoke } from '../../../store/storyHarness';

export type Door = {
  readonly at: string;
  readonly text: string;
};

type TextsParams = {
  readonly at: string;
  readonly texts: ReadonlyArray<string | undefined>;
};

type WrapperProps = {
  readonly children: ReactNode;
};

const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION_ID = brandedId<SessionId>({ value: 'session-ledger-core' });

const doorsOf = ({ at, texts }: TextsParams): ReadonlyArray<Door> =>
  texts.flatMap((text) => (text === undefined || text === '' ? [] : [{ at, text }]));

const wrapper = ({ children }: WrapperProps) => <ToastProvider>{children}</ToastProvider>;

const railDoors = (): ReadonlyArray<Door> =>
  railToolsOf({ sessionId: SESSION_ID }).flatMap((tool) =>
    doorsOf({ at: 'rail', texts: [tool.label, tool.meaning] }),
  );

const paletteDoors = (): ReadonlyArray<Door> => {
  const { result } = renderHook(() => useCommandEntries(), { wrapper });
  const doors = result.current.flatMap((entry) =>
    doorsOf({ at: `palette ${entry.key}`, texts: [entry.label, entry.detail] }).concat(
      doorsOf({ at: `palette ${entry.key}`, texts: entry.secondary ?? [] }),
    ),
  );
  cleanup();
  return doors;
};

const settingsDoors = (): ReadonlyArray<Door> => [
  ...APP_SECTIONS.flatMap((section) =>
    doorsOf({ at: `settings ${section.id}`, texts: [section.label, ...section.searchAliases] }),
  ),
  ...availableSettingRows({ hasWorkspace: true }).flatMap((row) =>
    doorsOf({
      at: `setting ${row.key}`,
      texts: [row.label, row.help, ...(SETTING_WORDS[row.key] ?? [])],
    }),
  ),
];

const shortcutDoors = (): ReadonlyArray<Door> =>
  [...new Set(Object.values(SHORTCUTS).map((entry) => entry.group))].flatMap((group) =>
    shortcutRows({ group }).flatMap((row) =>
      doorsOf({ at: `shortcut ${row.key}`, texts: [row.label, ...row.also] }),
    ),
  );

const guideDoors = (): ReadonlyArray<Door> =>
  GUIDE_CHAPTERS.flatMap((chapter) =>
    doorsOf({
      at: `guide ${chapter.id}`,
      texts: [
        chapter.title,
        chapter.lead,
        ...chapter.points.flatMap((point) => [point.term, point.desc]),
        ...chapter.links.map((link) => link.label),
      ],
    }),
  );

const fidoDoors = (): ReadonlyArray<Door> => [
  ...COMMAND_MAP.flatMap((command) =>
    doorsOf({
      at: `fido ${command.id}`,
      texts: [COMMAND_SUMMARIES[command.id], ...command.phrases.en],
    }),
  ),
  ...VOICE_SETTINGS.flatMap((setting) =>
    doorsOf({ at: `fido setting ${setting.key}`, texts: [setting.label] }),
  ),
  ...SETTINGS_SECTIONS.flatMap((section) =>
    doorsOf({ at: `fido section ${section.choice}`, texts: [section.choice, section.label] }),
  ),
  ...doorsOf({ at: 'fido panels', texts: DOCK_TOOLS }),
  ...doorsOf({
    at: 'fido looks',
    texts: toolLinesOf({ tools: offeredVoiceToolsOf({ doTools: [] }) }),
  }),
  ...doorsOf({
    at: 'fido reads',
    texts: CONSENT_READS.flatMap(({ consent }) => [consent.title, consent.detail]),
  }),
  ...doorsOf({ at: 'fido box', texts: [boxHintOf(), withTalkHint({ text: 'Ask for anything…' })] }),
];

const leadDoors = (): ReadonlyArray<Door> =>
  (['lead', 'reader', 'child', 'plain'] as const).flatMap((audience) =>
    doorsOf({
      at: `lead ${audience}`,
      texts: buildLendGuard({
        audience,
        lent: [],
        open: [],
        isBridgeServing: true,
        canWork: isOffered({ thing: 'agentsInBrowser' }),
        isWindows: true,
      }).split('\n'),
    }),
  );

export const DOOR_READERS = {
  rail: railDoors,
  palette: paletteDoors,
  settings: settingsDoors,
  shortcuts: shortcutDoors,
  guide: guideDoors,
  fido: fidoDoors,
  lead: leadDoors,
} as const satisfies Readonly<Record<string, () => ReadonlyArray<Door>>>;

export const openDoorStore = async (): Promise<void> => {
  const useAppStore = await importStore();
  await resetStoryStore();
  stubStoryInvoke({ db_select: [] });
  useAppStore.setState({
    workspaces: [aWorkspace({ id: WORKSPACE_ID, name: 'Harborline' })],
    currentWorkspaceId: WORKSPACE_ID,
    sessions: [aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID, goal: 'Round totals' })],
    currentSessionId: SESSION_ID,
  });
};
