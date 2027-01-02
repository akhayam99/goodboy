import { AFTER_MERGE_NEVER } from '../../shared/utils/afterMergeCopy';
import { NAMES, formerNamesOf } from '../../shared/utils/names';
import { DEFAULT_MODE_COPY } from '../../shared/copy/defaultModeCopy';
import { PERMISSION_RULES_LABEL } from '../permissions/permissionRulesLabel';
import { SECRETS_LABEL, SECRETS_ROW } from './secretsRow';
import { WHAT_AGENTS_KNOW_LABEL } from './whatAgentsKnowLabel';
import { LEVEL_SETTING_COPY } from '../workflows/levelSettingCopy';
import { PULL_REQUEST_FROM_HELP, PULL_REQUEST_FROM_LABEL } from './pullRequestFromCopy';
import type { WorkspaceSettingField } from './pageKeys';
import { GLASS_HELP, GLASS_LABEL } from './glassHelp';
import { CALL_CHIP_HELP, CALL_CHIP_LABEL } from './callChipHelp';
import {
  TRANSCRIPTION_LANGUAGE_HELP,
  TRANSCRIPTION_LANGUAGE_LABEL,
} from './transcriptionLanguageHelp';
import { REPLY_IN_CALLS_ROW } from './replyInCallsRow';
import { REPLY_VOICE_ROW } from './replyVoiceRow';
import { SETTING_WORDS } from './settingWords';
import { SPEECH_LANGUAGE_HELP } from './speechLanguageHelp';
import { VOICE_WORDS_ROW } from './voiceWordsRow';
import type { RulesSection } from '../workspace/rulesSection';
import type { WorkspaceTab } from '../workspace/workspaceTab';
import { fieldDef } from './workspaceSettings/fields';
import { VOICE_MODEL_COPY } from './voiceModelCopy';
import type { SystemThing } from '../../shared/platform/offers';
import { isOffered } from '../../shared/platform/isOffered';
import { computerWord } from '../../shared/platform/computerWord';

export type SettingRowPage =
  | {
      readonly scope: 'app';
      readonly section: string;
    }
  | {
      readonly scope: 'workspace';
      readonly tab: WorkspaceTab;
      readonly section: RulesSection | null;
    };

export type SettingRow = {
  readonly key: string;
  readonly label: string;
  readonly help: string;
  readonly page: SettingRowPage;
  readonly band: string | null;
  readonly formerNames: ReadonlyArray<string>;
  readonly words: ReadonlyArray<string>;
  readonly field: WorkspaceSettingField | null;
  readonly needs?: SystemThing;
  readonly isWorkspaceOwned: boolean;
};

type RowParams = {
  readonly key: string;
  readonly label: string;
  readonly help: string;
  readonly page: SettingRowPage;
  readonly band: string | null;
  readonly formerNames?: ReadonlyArray<string>;
  readonly field?: WorkspaceSettingField;
  readonly needs?: SystemThing;
  readonly isWorkspaceOwned?: boolean;
};

const row = ({ formerNames = [], field, isWorkspaceOwned, ...entry }: RowParams): SettingRow => ({
  ...entry,
  isWorkspaceOwned: isWorkspaceOwned ?? (entry.page.scope === 'workspace' || field !== undefined),
  formerNames: [...formerNames, ...formerNamesOf(entry.label)],
  words: SETTING_WORDS[entry.key] ?? [],
  field: field ?? null,
});

type FieldRowParams = {
  readonly key: string;
  readonly field: WorkspaceSettingField;
  readonly help: string;
  readonly band: string | null;
  readonly formerNames?: ReadonlyArray<string>;
} & ({ readonly section: RulesSection } | { readonly page: SettingRowPage });

const fieldRow = ({ field, ...place }: FieldRowParams): SettingRow => {
  const def = fieldDef({ field });
  return row({
    key: place.key,
    help: place.help,
    band: place.band,
    ...(place.formerNames !== undefined && { formerNames: place.formerNames }),
    field,
    label: def.label,
    page: 'page' in place ? place.page : rulesPage({ section: place.section }),
  });
};

type RulesPageParams = {
  readonly section: RulesSection;
};

const rulesPage = ({ section }: RulesPageParams): SettingRowPage => ({
  scope: 'workspace',
  tab: 'rules',
  section,
});

const GENERAL: SettingRowPage = { scope: 'app', section: 'general' };
const ABOUT_YOU: SettingRowPage = { scope: 'app', section: 'about-you' };
const DEVTOOLS: SettingRowPage = { scope: 'app', section: 'devtools' };
const STORAGE: SettingRowPage = { scope: 'app', section: 'storage' };
const BACKUP: SettingRowPage = { scope: 'app', section: 'backup' };
const VOICE: SettingRowPage = { scope: 'app', section: 'voice' };
const IPHONE: SettingRowPage = { scope: 'app', section: 'iphone' };
const PROJECTS: SettingRowPage = { scope: 'workspace', tab: 'projects', section: null };
const MODELS: SettingRowPage = { scope: 'workspace', tab: 'models', section: null };

export const SETTING_ROWS: ReadonlyArray<SettingRow> = [
  row({
    key: 'theme',
    label: 'Theme',
    help: '',
    page: GENERAL,
    band: 'Look',
    formerNames: ['Dark mode', 'Light mode', 'Color scheme'],
  }),
  row({
    key: 'glass',
    label: GLASS_LABEL,
    help: GLASS_HELP,
    page: GENERAL,
    band: 'Look',
    formerNames: ['Translucent', 'Transparency', 'Solid'],
  }),
  row({
    key: 'contrast',
    label: 'More contrast',
    help: 'Stronger borders and text.',
    page: GENERAL,
    band: 'Look',
  }),
  row({
    key: 'away-banner',
    label: 'Banner',
    help: 'Only while you work in another app.',
    page: GENERAL,
    band: 'When an agent needs you',
    formerNames: [NAMES.bannerWhenAway, 'Notifications'],
  }),
  row({
    key: 'dock-badge',
    label: 'Number on the Dock icon',
    help: 'Counts the sessions that need you.',
    page: GENERAL,
    band: 'When an agent needs you',
    formerNames: ['Dock badge'],
    needs: 'iconNumber',
  }),
  row({
    key: 'reopen-last',
    label: 'Go back to the last workspace',
    help: 'What opens at launch.',
    page: GENERAL,
    band: 'When the app opens',
    formerNames: ['Reopen the last workspace on launch'],
  }),
  row({
    key: 'call-chip',
    label: CALL_CHIP_LABEL,
    help: CALL_CHIP_HELP,
    page: VOICE,
    band: 'Meetings',
    formerNames: ['Call prompt', 'Show the call chip'],
  }),
  row({
    key: 'transcribe-language',
    label: TRANSCRIPTION_LANGUAGE_LABEL,
    help: TRANSCRIPTION_LANGUAGE_HELP,
    page: VOICE,
    band: 'Meetings',
    formerNames: ['Transcription language'],
    needs: 'transcripts',
  }),
  row({
    key: 'open-editor',
    label: 'Editor',
    help: "Opens a session's folder.",
    page: DEVTOOLS,
    band: 'Open with',
  }),
  row({
    key: 'open-terminal',
    label: 'Terminal',
    help: 'Opens projects and starts agents.',
    page: DEVTOOLS,
    band: 'Open with',
  }),
  row({
    key: 'open-browser',
    label: 'Browser',
    help: 'Opens links and wireframes outside a session.',
    page: DEVTOOLS,
    band: 'Open with',
  }),
  row({
    key: 'links-open',
    needs: 'browserPane',
    label: NAMES.linksInSession,
    help: 'Where a click opens. Command-click opens the other one.',
    page: DEVTOOLS,
    band: 'Open with',
  }),
  row({
    key: 'terminal-plain-renderer',
    label: 'Simple terminal drawing',
    help: 'Try it if the terminal looks broken.',
    page: DEVTOOLS,
    band: 'Terminal in Goodboy',
    formerNames: ['Simple drawing', 'Draw it in a simpler way'],
  }),
  row({
    key: 'check-origin',
    label: 'Look for new commits',
    help: 'Your files stay as they are.',
    page: DEVTOOLS,
    band: 'Git',
    formerNames: ['Fetch', 'Check origin'],
  }),
  row({
    key: 'search-index',
    label: 'Index',
    help: `Kept up to date as you work. Never leaves this ${computerWord()}.`,
    page: STORAGE,
    band: 'Search',
    formerNames: ['Search index'],
  }),
  row({
    key: 'search-rebuild',
    label: 'Rebuild the index',
    help: 'Empties it and fills it again while the app is idle.',
    page: STORAGE,
    band: 'Search',
    formerNames: ['Rebuild'],
  }),
  row({
    key: 'search-leave-out',
    label: NAMES.skipFolders,
    help: 'Their sessions and branches stay out of search.',
    page: STORAGE,
    band: 'Search',
  }),
  row({
    key: 'background-download',
    label: 'Download new versions by itself',
    help: 'You choose when to restart.',
    page: BACKUP,
    band: 'Updates',
    formerNames: ['Download in background', 'Automatic updates'],
  }),
  row({
    key: 'worktree-place',
    label: 'Folder for new worktrees',
    help: 'Worktrees you already have stay where they are.',
    page: DEVTOOLS,
    band: 'Worktrees',
  }),
  row({
    key: 'suggest-cleanup',
    label: 'Suggest cleanup after',
    help: 'Folders idle this long show up as safe to remove.',
    page: STORAGE,
    band: 'Worktrees',
    formerNames: ['Cleanup policy'],
  }),
  row({
    key: 'backup-export',
    label: 'Save a backup',
    help: 'One file with the parts you ticked.',
    page: BACKUP,
    band: 'Backup',
    formerNames: ['Export', 'Export backup', 'Backup file'],
  }),
  row({
    key: 'backup-import',
    label: 'Bring one back',
    help: 'Shows what changes before anything is written.',
    page: BACKUP,
    band: 'Backup',
    formerNames: ['Import', 'Import a backup', 'Setup file'],
  }),
  row({
    key: 'delete-all-data',
    label: NAMES.deleteAllData,
    help: 'Every workspace, session, transcript and rule. Your repositories and saved keys stay.',
    page: BACKUP,
    band: 'Start over',
  }),
  row({
    key: 'speech-language',
    label: NAMES.speechLanguage,
    help: SPEECH_LANGUAGE_HELP,
    page: VOICE,
    band: `Talking to ${NAMES.assistant}`,
    formerNames: [
      ...formerNamesOf(NAMES.speechLanguage),
      'Voice language',
      'Language of the voice',
    ],
    needs: 'talking',
  }),
  row({
    key: REPLY_VOICE_ROW,
    label: NAMES.replyVoice,
    help: 'Reads aloud the answers to what you say.',
    page: VOICE,
    band: `Talking to ${NAMES.assistant}`,
    formerNames: [...formerNamesOf(NAMES.replyVoice), 'Spoken answers'],
    needs: 'replyVoice',
  }),
  row({
    key: REPLY_IN_CALLS_ROW.key,
    label: REPLY_IN_CALLS_ROW.label,
    help: REPLY_IN_CALLS_ROW.help,
    page: VOICE,
    band: `Talking to ${NAMES.assistant}`,
    needs: 'replyVoice',
  }),
  row({
    key: VOICE_WORDS_ROW.key,
    label: VOICE_WORDS_ROW.label,
    help: VOICE_WORDS_ROW.help,
    page: VOICE,
    band: `Talking to ${NAMES.assistant}`,
    needs: 'talking',
  }),
  row({
    key: 'pair-iphone',
    label: NAMES.pairIphone,
    help: 'Goodboy for iPhone runs in private testing only.',
    page: IPHONE,
    band: null,
    formerNames: ['iPhone', 'Phone', 'Companion'],
    needs: 'phone',
  }),
  row({
    key: 'workspace-name',
    label: 'Name',
    help: 'Shown in the title bar and the workspace switcher.',
    page: PROJECTS,
    band: 'Workspace',
    formerNames: ['Workspace name', 'Rename workspace'],
  }),
  row({
    key: 'disconnect-workspace',
    label: 'Disconnect workspace',
    help: 'Files stay on disk.',
    page: PROJECTS,
    band: null,
    formerNames: ['Disconnect this workspace'],
  }),
  row({
    key: 'profile-name',
    label: 'Your name',
    help: 'Shown in the left column.',
    page: ABOUT_YOU,
    band: null,
    formerNames: ['Set name', 'Profile'],
  }),
  fieldRow({
    key: 'your-job',
    page: ABOUT_YOU,
    field: 'roles',
    help: 'Agents read this by role.',
    band: WHAT_AGENTS_KNOW_LABEL,
  }),
  fieldRow({
    key: 'about-work',
    page: ABOUT_YOU,
    field: 'aboutWork',
    help: 'What you work on, in your words.',
    band: WHAT_AGENTS_KNOW_LABEL,
  }),
  row({
    key: 'instructions',
    label: 'Instructions',
    help: 'What every agent here should always do.',
    page: rulesPage({ section: 'instructions' }),
    band: null,
    formerNames: [NAMES.guidance, 'How agents should work with you', 'Working rules'],
  }),
  fieldRow({
    key: 'explain-more',
    page: ABOUT_YOU,
    field: 'explainMore',
    help: 'Topics where agents explain more.',
    band: WHAT_AGENTS_KNOW_LABEL,
  }),
  fieldRow({
    key: 'branch-name',
    section: 'branches',
    field: 'branchTemplate',
    help: 'The branches you have keep their names.',
    band: null,
    formerNames: ['Branch prefix', 'Branch name', 'Branch template'],
  }),
  fieldRow({
    key: 'attribution',
    section: 'review-replies',
    field: 'attribution',
    help: 'Adds "Written by Goodboy" to all but Slack replies you type.',
    band: null,
    formerNames: ['Written by Goodboy'],
  }),
  fieldRow({
    key: 'reply-length',
    page: ABOUT_YOU,
    field: 'verbosity',
    help: 'How much agents say while they work.',
    band: NAMES.howAgentsAnswer,
    formerNames: ['Verbosity', 'Replies'],
  }),
  row({
    key: 'preferred-language',
    label: 'Language',
    help: 'The language agents answer in.',
    page: ABOUT_YOU,
    band: NAMES.howAgentsAnswer,
    formerNames: ['Preferred language', 'Replies'],
    isWorkspaceOwned: true,
  }),
  row({
    key: 'stops-for-ok',
    label: LEVEL_SETTING_COPY.label,
    help: LEVEL_SETTING_COPY.help,
    page: rulesPage({ section: 'initiative' }),
    band: LEVEL_SETTING_COPY.band,
    formerNames: [
      'Asks you',
      `${NAMES.runKind.workflow} asks you`,
      `${NAMES.lead} asks you`,
      'Auto asks you',
      'Auto runs ask you',
      'Stops',
      'Default mode',
      'Permission mode',
    ],
  }),
  row({
    key: 'pull-request-from',
    label: PULL_REQUEST_FROM_LABEL,
    help: PULL_REQUEST_FROM_HELP,
    page: rulesPage({ section: 'initiative' }),
    band: 'Pull requests',
    formerNames: formerNamesOf(NAMES.pullRequestsAndMerging),
  }),
  fieldRow({
    key: 'default-permission-mode',
    section: 'initiative',
    field: 'permissionMode',
    help: DEFAULT_MODE_COPY.rule,
    band: DEFAULT_MODE_COPY.band,
    formerNames: ['Permission mode', 'Agents without a Lead'],
  }),
  row({
    key: 'merging',
    label: 'Merge',
    help: 'Whether a run may merge its pull requests.',
    page: rulesPage({ section: 'initiative' }),
    band: 'Pull requests',
    formerNames: ['Merging', 'Auto merge', NAMES.mergeWhenGreen, 'When green'],
  }),
  row({
    key: 'spend-limit',
    label: 'Limit for each run',
    help: 'The run pauses there, and you can raise it.',
    page: rulesPage({ section: 'limits' }),
    band: null,
    formerNames: [NAMES.spend, NAMES.spendCap, NAMES.spendEachRun],
  }),
  row({
    key: 'trusted-repositories',
    label: 'Trusted repositories',
    help: 'Which repositories may load the agent settings they ship.',
    page: rulesPage({ section: 'initiative' }),
    band: 'Trusted repositories',
    formerNames: ['Trust', 'Repository agent config'],
  }),
  row({
    key: 'permission-rules',
    label: PERMISSION_RULES_LABEL,
    help: 'What agents may use, ask about or never touch.',
    page: rulesPage({ section: 'initiative' }),
    band: PERMISSION_RULES_LABEL,
    formerNames: [NAMES.permissions, 'Rules', 'Allow list'],
  }),
  row({
    key: SECRETS_ROW,
    label: SECRETS_LABEL,
    help: 'Keys or tokens in your saved scripts.',
    page: rulesPage({ section: 'initiative' }),
    band: null,
    formerNames: ['Security findings'],
  }),

  fieldRow({
    key: 'after-merge',
    section: 'branches',
    field: 'afterMerge',
    help: AFTER_MERGE_NEVER,
    band: null,
    formerNames: ['When a pull request merges', 'After merge', 'Folder and branch'],
  }),
  fieldRow({
    key: 'reply-voice',
    section: 'review-replies',
    field: 'replyVoice',
    help: 'The tone of your replies to a review.',
    band: null,
  }),
  fieldRow({
    key: 'reply-template-fixed',
    section: 'review-replies',
    field: 'replyTemplateFixed',
    help: 'Template around the reason.',
    band: 'Wording and later changes',
  }),
  fieldRow({
    key: 'reply-template-no-change',
    section: 'review-replies',
    field: 'replyTemplateNoChange',
    help: 'Template around the reason.',
    band: 'Wording and later changes',
  }),
  fieldRow({
    key: 'resolve-thread',
    section: 'review-replies',
    field: 'resolveOnGithub',
    help: 'On Bitbucket the thread stays open.',
    band: null,
    formerNames: ['Resolve the thread'],
  }),
  fieldRow({
    key: 'edit-posted-reply',
    section: 'review-replies',
    field: 'editPostedReply',
    help: 'After a squash or fixup, adds an Update line. GitHub may notify.',
    band: 'Wording and later changes',
  }),
  fieldRow({
    key: 'commit-style',
    section: 'branches',
    field: 'resolveCommitStyle',
    help: 'Fixup targets the commit that added the line.',
    band: null,
    formerNames: ['Commit style'],
  }),
  row({
    key: 'provider-order',
    label: 'Order',
    help: 'The first one with room gets the work.',
    page: MODELS,
    band: 'Order',
    formerNames: [
      'Provider order',
      'Fallback',
      'When a provider is out',
      'Provider priority',
      'Skip a provider near its limit',
    ],
  }),
  row({
    key: 'models-by-weight',
    label: 'Models by weight',
    help: 'Which models are heavy, standard or light, and which are on.',
    page: MODELS,
    band: 'Models by weight',
    formerNames: ['Role models', 'Agent models'],
  }),
  row({
    key: 'lead-model',
    label: `The ${NAMES.lead}`,
    help: 'Plans, and hands work to agents.',
    page: MODELS,
    band: 'Who works with what',
    formerNames: [`${NAMES.lead} model`],
  }),
  row({
    key: 'new-chats',
    label: 'New chats',
    help: 'The model a new chat starts with.',
    page: MODELS,
    band: 'Who works with what',
  }),
  row({
    key: 'voice-model',
    label: VOICE_MODEL_COPY.label,
    help: VOICE_MODEL_COPY.help,
    page: MODELS,
    band: 'Who works with what',
    formerNames: [...(isOffered({ thing: 'talking' }) ? ['Voice model'] : []), 'Assistant model'],
  }),
  row({
    key: 'models-in-workflows',
    label: 'Models in older plan runs',
    help: 'Let an older plan choose models.',
    page: MODELS,
    band: 'Older plan runs',
    formerNames: ['Models in workflows'],
  }),
];
