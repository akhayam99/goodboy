import { describe, expect, it } from 'vitest';
import { repositoryPageOf } from './repositoryPageOf';

describe('repositoryPageOf', () => {
  it('opens GitHub by its name and any other host as a repository', () => {
    expect(repositoryPageOf({ remoteUrl: 'git@github.com:acme/harborline.git' })).toEqual({
      url: 'https://github.com/acme/harborline',
      label: 'Open on GitHub',
    });
    expect(
      repositoryPageOf({ remoteUrl: 'https://gitlab.example.com/acme/harborline.git' }),
    ).toEqual({ url: 'https://gitlab.example.com/acme/harborline', label: 'Open repository' });
  });

  it('has no page for a repository on this computer', () => {
    expect(repositoryPageOf({ remoteUrl: '/work/remotes/harborline.git' })).toBeNull();
  });
});
