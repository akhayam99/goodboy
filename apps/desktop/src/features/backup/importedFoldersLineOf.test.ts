import { describe, expect, it } from 'vitest';
import type { HeldFolder } from '@goodboy/types';
import { importedFoldersLineOf } from './importedFoldersLineOf';

type LineParams = {
  readonly unresolved: number;
  readonly held?: ReadonlyArray<HeldFolder>;
};

const lineOf = ({ unresolved, held = [] }: LineParams) =>
  importedFoldersLineOf({
    result: {
      ok: true,
      errors: [],
      heldFolders: held,
      stats: {
        workspaces: 1,
        skills: 0,
        phaseTemplates: 0,
        permissionRules: 0,
        budgetRules: 0,
        scripts: 0,
        toolBindings: 0,
        unresolvedProjects: unresolved,
      },
    },
  });

const heldIn = (workspaceName: string): HeldFolder => ({
  name: 'payments-api',
  holder: { workspaceName, isDisconnected: false, isRemoved: false },
});

describe('what an import says about its folders', () => {
  it('says nothing when every folder came back', () => {
    expect(lineOf({ unresolved: 0 })).toBeNull();
  });

  it('counts as missing only what is not on this Mac', () => {
    expect(lineOf({ unresolved: 1 })).toBe("1 folder of the backup isn't on this Mac.");
    expect(lineOf({ unresolved: 1, held: [heldIn('Mine')] })).toBe('payments-api stays in Mine.');
    expect(lineOf({ unresolved: 4, held: [heldIn('Mine'), heldIn('Cascadia')] })).toBe(
      "2 folders of the backup aren't on this Mac. 2 folders stay out: they belong to other workspaces.",
    );
  });

  it('tells a folder that was removed from one of a disconnected workspace', () => {
    const holder = { workspaceName: 'Mine', isDisconnected: false, isRemoved: true };
    expect(lineOf({ unresolved: 1, held: [{ name: 'payments-api', holder }] })).toBe(
      'payments-api was removed from Mine and stays out.',
    );
  });
});
