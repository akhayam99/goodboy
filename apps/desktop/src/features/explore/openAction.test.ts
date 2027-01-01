import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DetectedEditor } from '../../shared/lib/editor';
import { fileKindOf } from './fileKindOf';
import { openActionOf } from './openAction';
import { installedEditorOf } from '../../shared/lib/installedEditorOf';

const WINDOWS_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';

type FolderFileParams = {
  readonly name: string;
  readonly editor: DetectedEditor | null;
};

const CODE: DetectedEditor = { binary: 'code', label: 'VS Code' };
const CURSOR: DetectedEditor = { binary: 'cursor', label: 'Cursor' };

describe('openActionOf', () => {
  it.each([
    {
      situation: 'repository, code file, editor found',
      projectKind: 'repo' as const,
      hasGit: true,
      name: 'page.tsx',
      editor: CODE,
      label: 'Open in editor',
      tooltip: 'Open in VS Code',
      opensWith: CODE,
    },
    {
      situation: 'repository, image',
      projectKind: 'repo' as const,
      hasGit: true,
      name: 'logo.png',
      editor: CODE,
      label: 'Open',
      tooltip: 'Open with the default app',
      opensWith: null,
    },
    {
      situation: 'repository, no editor found',
      projectKind: 'repo' as const,
      hasGit: true,
      name: 'page.tsx',
      editor: null,
      label: 'Open',
      tooltip: 'Open with the default app',
      opensWith: null,
    },
    {
      situation: 'folder project, code file',
      projectKind: 'folder' as const,
      hasGit: false,
      name: 'page.tsx',
      editor: CODE,
      label: 'Open',
      tooltip: 'Open with the default app',
      opensWith: null,
    },
    {
      situation: 'repository without a branch, code file',
      projectKind: 'repo' as const,
      hasGit: false,
      name: 'page.tsx',
      editor: CODE,
      label: 'Open',
      tooltip: 'Open with the default app',
      opensWith: null,
    },
  ])('$situation', ({ projectKind, hasGit, name, editor, label, tooltip, opensWith }) => {
    expect(
      openActionOf({
        projectKind,
        hasGit,
        name,
        isDir: false,
        fileKind: fileKindOf({ name }),
        editor,
      }),
    ).toEqual({ label, tooltip, editor: opensWith, isShownInFolder: false });
  });

  it('opens in Cursor when the configured editor is not installed but Cursor is', () => {
    const editor = installedEditorOf({ configured: 'code', detected: [CURSOR] });

    expect(
      openActionOf({
        projectKind: 'repo',
        hasGit: true,
        name: 'page.tsx',
        isDir: false,
        fileKind: 'text',
        editor,
      }),
    ).toEqual({
      label: 'Open in editor',
      tooltip: 'Open in Cursor',
      editor: CURSOR,
      isShownInFolder: false,
    });
  });

  it('keeps the configured editor when it is installed among others', () => {
    const editor = installedEditorOf({ configured: 'cursor', detected: [CODE, CURSOR] });

    expect(editor).toEqual(CURSOR);
  });

  it('finds no editor when none is installed', () => {
    expect(installedEditorOf({ configured: 'code', detected: [] })).toBeNull();
  });
});

describe('a file opened outside the editor on Windows', () => {
  const inFolderProject = ({ name, editor }: FolderFileParams) =>
    openActionOf({
      projectKind: 'folder',
      hasGit: false,
      name,
      isDir: false,
      fileKind: fileKindOf({ name }),
      editor,
    });

  beforeEach(() => {
    vi.stubGlobal('navigator', { userAgent: WINDOWS_AGENT });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(['spec.pdf', 'notes.md', 'LOGO.PNG', 'budget.xlsx'])('%s opens in its app', (name) => {
    expect(inFolderProject({ name, editor: CODE })).toMatchObject({
      label: 'Open',
      editor: null,
      isShownInFolder: false,
    });
  });

  it.each(['rounding.js', 'deploy', 'refund.py', 'site.url'])(
    '%s opens in the editor, or is shown in its folder when there is none',
    (name) => {
      expect(inFolderProject({ name, editor: CODE })).toMatchObject({
        label: 'Open in editor',
        editor: CODE,
        isShownInFolder: false,
      });
      expect(inFolderProject({ name, editor: null })).toMatchObject({
        label: 'Show in folder',
        editor: null,
        isShownInFolder: true,
      });
    },
  );

  it.each(['setup.exe', 'archive.zip'])('%s is shown in its folder, editor or not', (name) => {
    expect(inFolderProject({ name, editor: CODE })).toMatchObject({
      label: 'Show in folder',
      editor: null,
      isShownInFolder: true,
    });
  });
});

describe('fileKindOf', () => {
  it.each([
    ['page.tsx', 'text'],
    ['Makefile', 'text'],
    ['notes', 'text'],
    ['LOGO.PNG', 'image'],
    ['spec.pdf', 'pdf'],
    ['budget.xlsx', 'binary'],
    ['archive.tar.gz', 'binary'],
    ['.env', 'text'],
  ])('%s is %s', (name, kind) => {
    expect(fileKindOf({ name })).toBe(kind);
  });
});
