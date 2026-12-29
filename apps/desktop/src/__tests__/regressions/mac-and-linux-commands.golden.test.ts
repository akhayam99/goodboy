// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { keepOriginCommand } from '../../features/history/keepOriginCommand';
import { cursorMcpLoginCommand } from '../../features/providers/cursorMcp/cursorMcpLoginCommand';
import { changeDirectoryInput } from '../../features/terminal/changeDirectoryInput';
import { promptTextOf } from '../../features/terminal/promptTextOf';
import { scriptCommandOf } from '../../features/terminal/scriptCommandOf';
import { initCommands } from '../../features/workspace/components/ProjectGitPill/initCommands';

const FOLDERS: ReadonlyArray<string> = [
  '/Users/rowan/repos/ledger-core',
  '/Users/rowan/My Repos/payments api',
  '/Users/rowan/repos/caffè',
  "/Users/rowan/repos/Harborline's ledger",
  '/Users/rowan/repos/ledger-core/',
  '/Users/rowan/repos/ends with a space ',
  '/home/rowan/$HOME/`acme`',
  '/',
  'packages/ledger-core',
  '-dash',
  '~acme',
];

type FolderParams = {
  readonly folder: string;
};

const typedIn = ({ folder }: FolderParams): string =>
  [
    `# ${JSON.stringify(folder)}`,
    `enter: ${JSON.stringify(changeDirectoryInput({ path: folder }))}`,
    `script: ${JSON.stringify(scriptCommandOf({ script: { invocation: 'pnpm test', relDir: folder } }))}`,
    `prompt: ${JSON.stringify(promptTextOf({ text: 'pnpm build\npnpm test', cwd: folder }))}`,
    `sign in: ${cursorMcpLoginCommand({ repoPath: folder, server: 'acme' })}`,
    ...initCommands({ rootPath: folder, state: 'unborn' }).map(({ command }) => `git: ${command}`),
  ].join('\n');

describe('commands the app types in a terminal on a Mac and on Linux', () => {
  it('keeps every character of them', async () => {
    const rebase = ['ak/refunds', "ak/it's"].map(
      (branch) => `rebase: ${keepOriginCommand({ branch, remoteSha: 'a1b2c3d' })}`,
    );
    const text = [...FOLDERS.map((folder) => typedIn({ folder })), rebase.join('\n')].join('\n\n');

    await expect(`${text}\n`).toMatchFileSnapshot(
      './__snapshots__/mac-and-linux/typed-commands.txt',
    );
  });
});
