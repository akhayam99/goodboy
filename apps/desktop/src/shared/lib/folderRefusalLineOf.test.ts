import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { stubStoryInvoke } from '../../store/storyHarness';
import { folderRefusalLineOf } from './folderRefusalLineOf';
import { projectFolderCreate, validateGitRepo } from './repo';

const WSL = "Goodboy can't work in WSL folders yet. Keep the project on a Windows disk.";
const OTHER = "Git doesn't trust this folder, because another Windows account owns it.";

describe('folderRefusalLineOf', () => {
  it('has a sentence for each refusal and nothing for the rest', () => {
    expect(folderRefusalLineOf({ code: 'wsl_folder' })).toBe(WSL);
    expect(folderRefusalLineOf({ code: 'network_folder' })).toBe(
      "Goodboy can't work on a network folder yet. Keep the project on this computer.",
    );
    expect(folderRefusalLineOf({ code: 'other_account' })).toBe(OTHER);
    expect(folderRefusalLineOf({ code: 'constructor' })).toBeNull();
    expect(folderRefusalLineOf({ code: null })).toBeNull();
  });

  it('words a refused command, never its code', async () => {
    stubStoryInvoke({
      project_folder_create: () => Promise.reject({ kind: 'wsl_folder', message: 'wsl_folder' }),
    });
    await expect(
      projectFolderCreate({ parentPath: '\\\\wsl$\\Ubuntu\\work', name: 'ledger-core' }),
    ).rejects.toThrow(WSL);
  });

  it('words a refused check', async () => {
    stubStoryInvoke({
      validate_git_repo: {
        isRepo: false,
        rootPath: null,
        resolvedPath: 'D:\\work\\ledger-core',
        defaultBranch: null,
        error: 'other_account',
        errorKind: 'other_account',
      },
    });
    expect((await validateGitRepo('D:\\work\\ledger-core')).error).toBe(OTHER);
  });
});
