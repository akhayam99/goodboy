import { describe, expect, it } from 'vitest';
import type { CodeFolderSearch } from '@goodboy/types';
import { codeChoicesOf } from './codeChoicesOf';
import { lookedInLineOf } from './lookedInLineOf';

type FolderParams = {
  readonly path: string;
  readonly names: ReadonlyArray<string>;
};

const folderAt = ({ path, names }: FolderParams): CodeFolderSearch['folders'][number] => ({
  path,
  lastUsedAt: null,
  repositories: names.map((name) => ({ name, path: `${path}/${name}`, lastUsedAt: null })),
});

const SEARCH: CodeFolderSearch = {
  lookedIn: ['/mock/Code', '/mock/work'],
  cut: null,
  folders: [
    folderAt({
      path: '/mock/Code/harborline',
      names: ['payments-api', 'ledger-core', 'notify-relay'],
    }),
    folderAt({ path: '/mock/work/cascadia', names: ['atlas', 'gateway', 'ingest', 'console'] }),
    folderAt({ path: '/mock/Code/northwind', names: ['web'] }),
    {
      path: '/mock/Code/acme-web',
      lastUsedAt: null,
      repositories: [{ name: 'acme-web', path: '/mock/Code/acme-web', lastUsedAt: null }],
    },
  ],
};

const HOME = '/mock';

describe('the workspaces the code makes', () => {
  it('names each folder and says what it holds', () => {
    const choices = codeChoicesOf({ search: SEARCH, home: HOME, takenPaths: new Set() });
    expect(choices.map(({ name, detail }) => [name, detail])).toEqual([
      ['Harborline', 'payments-api, ledger-core and notify-relay'],
      ['Cascadia', '4 repositories, in ~/work/cascadia'],
      ['Northwind', 'web, in ~/Code/northwind'],
      ['Acme web', '~/Code/acme-web'],
    ]);
  });

  it('leaves out what another workspace already holds', () => {
    const takenPaths = new Set(['/mock/Code/acme-web', '/mock/Code/harborline/ledger-core']);
    const choices = codeChoicesOf({ search: SEARCH, home: HOME, takenPaths });
    expect(choices.map(({ name }) => name)).toEqual(['Harborline', 'Cascadia', 'Northwind']);
    expect(choices[0]?.detail).toBe('payments-api and notify-relay');
  });

  it('says where it looked, and when it stopped early', () => {
    const line = 'Read from ~/Code and ~/work. Nothing leaves this Mac.';
    expect(lookedInLineOf({ search: SEARCH, home: HOME })).toBe(line);
    expect(lookedInLineOf({ search: { ...SEARCH, cut: 'folders' }, home: HOME })).toBe(
      `${line} Looked at the first 200 folders.`,
    );
    expect(lookedInLineOf({ search: { ...SEARCH, cut: 'time' }, home: HOME })).toContain(
      'took too long',
    );
  });
});
