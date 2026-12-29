// @vitest-environment node
import {
  brandId,
  type IsoDateTime,
  type MessageAttachment,
  type MountId,
  type Project,
  type ProjectId,
  type ProviderPlatform,
  type ProviderPlatformCommands,
  type SessionId,
  type SessionProjectMount,
  type WorkspaceId,
} from '@goodboy/types';
import { PROVIDER_LIFECYCLE_COMMANDS } from '@goodboy/core/providers';
import { pathContains } from '@goodboy/core/monitoring';
import { EMPTY_OVERRIDES } from '@goodboy/types/testing';
import { describe, expect, it } from 'vitest';
import { displayTextOf } from '../../features/auto/displayTextOf';
import { addressOf } from '../../features/browser/addressOf';
import { fileKeyOf } from '../../features/browser/fileKeyOf';
import { withoutAbsolutePaths } from '../../features/companion/pathText';
import { fileLinkRelPath } from '../../features/explore/fileLinkRelPath';
import { joinExplorePath } from '../../features/explore/joinExplorePath';
import { mountContaining } from '../../features/monitoring/mountContaining';
import { foregroundLabelOf } from '../../features/terminal/foregroundLabelOf';
import { workspaceFolder } from '../../features/terminal/workspaceFolder';
import { chatWorkingFolder } from '../../features/workspace-chat/chatWorkingFolder';
import { workspaceFolderPath } from '../../features/workspace/workspaceFolderPath';
import { expandHome } from '../../shared/components/NewWorkspaceForm/expandHome';
import { tildePath } from '../../shared/components/NewWorkspaceForm/tildePath';
import { displayPath } from '../../shared/utils/display-path';
import { redactReport } from '../../shared/utils/redactReport';
import { attachmentReadRoots } from '../../store/slices/turn/attachments/attachmentReadRoots';
import { touchedMountIds } from '../../store/slices/turn/touchedMountIds';

const HOME = '/Users/rowan';
const ROOT = '/Users/rowan/repos/ledger-core';
const AT = brandId<IsoDateTime>({ value: '2026-12-29T09:00:00.000Z' });
const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-acme' });

const DAILY_PATHS: ReadonlyArray<string> = [
  ROOT,
  `${ROOT}/src/index.ts`,
  `${ROOT}/a folder/caffè.md`,
  `${ROOT}/a folder/caffè.md`.normalize('NFD'),
  `${ROOT}-secret/a.ts`,
  '/Users/rowan/repos/Ledger-Core/a.ts',
  '/Users/rowan',
  '/home/rowan/repos/ledger-core/a.ts',
  '/private/var/folders/x/a.ts',
  '/var/folders/x/a.ts',
  '/w/ledger-core/a.ts',
  '/',
  '~/repos/ledger-core',
  '~',
  'src/index.ts',
  './src/index.ts',
  '../notify-relay/a.ts',
];

const ODD_PATHS: ReadonlyArray<string> = [
  `${ROOT}/`,
  `${ROOT}//src//index.ts`,
  `${ROOT}/./src/index.ts`,
  `${ROOT}/src/a\\b.ts`,
  `${ROOT}/C:/a.ts`,
  '~/',
  '~\\notes',
  '',
];

const ROOTS: ReadonlyArray<string> = [ROOT, `${ROOT}/`, '/Users/rowan//repos/ledger-core', '/'];

type PathParams = {
  readonly path: string;
};

type MountParams = {
  readonly worktreePath: string;
};

const mountOf = ({ worktreePath }: MountParams): SessionProjectMount => ({
  mountId: brandId<MountId>({ value: 'mount-1' }),
  sessionId: brandId<SessionId>({ value: 'session-1' }),
  projectId: brandId<ProjectId>({ value: 'project-1' }),
  mountName: 'ledger-core',
  worktreePath,
  lastWorktreePath: null,
  repoRoot: ROOT,
  branch: 'ak/refunds',
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 0,
});

type InsideParams = PathParams & {
  readonly root: string;
};

const insideLineOf = ({ path, root }: InsideParams): string => {
  const mount = mountOf({ worktreePath: root });
  const owned = { ...mount, workspaceId: WORKSPACE, isLive: true };
  return JSON.stringify({
    root,
    shown: displayPath(path, root),
    link: fileLinkRelPath({ root, baseDir: root, path }),
    contains: pathContains({ root, path }),
    touches: touchedMountIds({ mounts: [mount], workingDir: ROOT, editedPaths: [path] }).length,
    runsIn: mountContaining({ mounts: [owned], sessionId: null, path }) !== null,
  });
};

const storyOf = ({ path }: PathParams): string =>
  [
    `# ${JSON.stringify(path)}`,
    `short: ${tildePath({ path, home: HOME })}`,
    `typed: ${expandHome({ text: path, home: HOME })}`,
    `opened: ${JSON.stringify(addressOf({ text: path }))} as ${fileKeyOf({ path, home: HOME })}`,
    `below: ${joinExplorePath({ root: path, relPath: 'docs/a.md' })}`,
    ...ROOTS.map((root) => insideLineOf({ path, root })),
  ].join('\n');

const SENTENCES: ReadonlyArray<string> = [
  `Edit ${ROOT}/src/index.ts now`,
  `Edit ${ROOT}/src/index.ts: the total is wrong`,
  `${ROOT}: 3 files changed`,
  'Read ~/repos/ledger-core/README.md, then stop',
  'Look in ~/repos/ledger-core: it holds the total',
  `Run it in ${ROOT} then git status`,
  `cd ${ROOT} && pnpm test`,
  `cwd:${ROOT}/src/index.ts`,
  `Copy ${ROOT}/a.ts to ${ROOT}/b.ts`,
  'Keep src/a.ts and docs/b.md',
  'Compare /tmp/refund.txt with /etc/hosts',
  `spawn in ${ROOT} failed with code 1`,
  `ENOENT: no such file or directory, open '${ROOT}/a folder/a.ts'`,
  'It took 10:30 minutes',
];

const COMMANDS: ReadonlyArray<string> = [
  '/bin/zsh -l',
  '-zsh',
  'node /opt/homebrew/bin/vite --port 5173',
  'node ./scripts/a.mjs',
  './gradlew bootRun',
  'python3 -m http.server',
  '/Users/rowan/repos/ledger-core/run.sh --all',
  'python tools\\a.py',
  'notes.exe --help',
];

type ProjectParams = {
  readonly paths: ReadonlyArray<string>;
};

const projectsAt = ({ paths }: ProjectParams): ReadonlyArray<Project> =>
  paths.map((rootPath, index) => ({
    id: brandId<ProjectId>({ value: `project-${index}` }),
    workspaceId: WORKSPACE,
    name: 'ledger-core',
    rootPath,
    kind: 'repo',
    overrides: EMPTY_OVERRIDES,
    createdAt: AT,
    updatedAt: AT,
  }));

const WORKSPACE_FOLDERS: ReadonlyArray<ReadonlyArray<string>> = [
  [ROOT],
  [`${ROOT}/`],
  [ROOT, '/Users/rowan/repos/notify-relay'],
  [ROOT, `${ROOT}/packages/api`],
  [`${ROOT}/packages/api`, ROOT],
  [ROOT, `${ROOT}/`],
  ['/Users/rowan/ledger-core', '/Users/rowan/notify-relay'],
  ['/Users/rowan/ledger-core', '/opt/notify-relay'],
  ['/srv/ledger-core', '/srv/notify-relay'],
  ['/ledger-core'],
  ['/'],
  [],
];

const PICTURES: ReadonlyArray<Pick<MessageAttachment, 'dir' | 'relPath'>> = [
  { dir: ROOT, relPath: '.goodboy/attachments/a.png' },
  { dir: '/Users/rowan/.goodboy/chats/1', relPath: 'attachments/a.png' },
  { dir: `${ROOT}/packages/api`, relPath: 'attachments/a.png' },
  { dir: `${ROOT}-two`, relPath: 'a.png' },
];

const CHOSEN_STEPS = ['install', 'update', 'login', 'logout'] as const;
const CHOSEN_TOOLS = ['anthropic', 'cursor', 'codex', 'copilot', 'gemini', 'opencode'] as const;

type CommandParams = {
  readonly command: string | ProviderPlatformCommands | undefined;
  readonly platform: ProviderPlatform;
};

const commandOf = ({ command, platform }: CommandParams): string => {
  if (command === undefined) {
    return 'none';
  }
  return typeof command === 'string' ? command : command[platform];
};

describe('paths in the page on a Mac and on Linux', () => {
  it('reads the paths of every day as version 0.70.1 did', async () => {
    const text = DAILY_PATHS.map((path) => storyOf({ path })).join('\n\n');

    await expect(`${text}\n`).toMatchFileSnapshot('./__snapshots__/mac-and-linux/daily-paths.txt');
  });

  it('reads the odd paths as version 0.70.1 did', async () => {
    const text = ODD_PATHS.map((path) => storyOf({ path })).join('\n\n');

    await expect(`${text}\n`).toMatchFileSnapshot('./__snapshots__/mac-and-linux/odd-paths.txt');
  });

  it('writes the same sentences about a path', async () => {
    const text = SENTENCES.map((sentence) =>
      [
        `# ${sentence}`,
        `agent: ${displayTextOf({ text: sentence, places: [] })}`,
        `phone: ${withoutAbsolutePaths({ text: sentence })}`,
        `report: ${redactReport({ text: sentence })}`,
      ].join('\n'),
    ).join('\n\n');

    await expect(`${text}\n`).toMatchFileSnapshot('./__snapshots__/mac-and-linux/sentences.txt');
  });

  it('names the programs of a terminal and the steps of a tool the same way', async () => {
    const labels = COMMANDS.map((command) => `${command}: ${foregroundLabelOf({ command })}`);
    const steps = CHOSEN_TOOLS.flatMap((id) =>
      CHOSEN_STEPS.flatMap((action) =>
        (['darwin', 'linux'] as const).map(
          (platform) =>
            `${id} ${action} ${platform}: ${commandOf({ command: PROVIDER_LIFECYCLE_COMMANDS[id]?.[action], platform })}`,
        ),
      ),
    );

    await expect(`${[...labels, ...steps].join('\n')}\n`).toMatchFileSnapshot(
      './__snapshots__/mac-and-linux/programs.txt',
    );
  });

  it('opens a workspace, its terminal and its chat in the same folder', async () => {
    const text = WORKSPACE_FOLDERS.map((paths) =>
      [
        `# ${JSON.stringify(paths)}`,
        `shown: ${workspaceFolderPath({ projects: projectsAt({ paths }), workspaceId: WORKSPACE, home: HOME })}`,
        `terminal: ${workspaceFolder({ roots: paths.map((path) => ({ path, isStarred: false })), home: HOME, override: null })}`,
        `chat: ${JSON.stringify(chatWorkingFolder({ roots: paths }))}`,
      ].join('\n'),
    ).join('\n\n');

    await expect(`${text}\n`).toMatchFileSnapshot('./__snapshots__/mac-and-linux/folders.txt');
  });

  it('lets an agent read the same picture folders', async () => {
    const refs = PICTURES.map((picture, index): MessageAttachment => ({
      id: `picture-${index}`,
      kind: 'image',
      mimeType: 'image/png',
      fileName: 'a.png',
      ...picture,
    }));
    const text = [ROOT, `${ROOT}/`, '/']
      .map((workingDir) =>
        JSON.stringify({
          workingDir,
          readRoots: attachmentReadRoots({ refs, workingDir, isCopiedIntoWorkingDir: false }),
        }),
      )
      .join('\n');

    await expect(`${text}\n`).toMatchFileSnapshot(
      './__snapshots__/mac-and-linux/picture-folders.txt',
    );
  });
});
