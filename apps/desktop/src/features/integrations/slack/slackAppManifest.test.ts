// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { CONNECT_SOURCES } from '../../connect/connectSources';
import { buildSlackManifestUrl } from './slackAppManifest';

const scopesOf = (need: 'read' | 'write'): ReadonlyArray<string> =>
  CONNECT_SOURCES.slack[need].rights.map((right) => right.id);

type DecodedManifest = {
  readonly _metadata: { readonly major_version: number; readonly minor_version: number };
  readonly display_information: { readonly name: string };
  readonly oauth_config: { readonly scopes: Record<string, ReadonlyArray<string>> };
  readonly settings: { readonly token_rotation_enabled: boolean };
};

const decode = (url: string): DecodedManifest => {
  const encoded = new URL(url).searchParams.get('manifest_json');
  return JSON.parse(encoded ?? '{}') as DecodedManifest;
};

describe('buildSlackManifestUrl', () => {
  it('drops the manifest into the app creation flow', () => {
    const url = buildSlackManifestUrl({ userScopes: scopesOf('write') }) ?? '';
    expect(url.startsWith('https://api.slack.com/apps?new_app=1&manifest_json=')).toBe(true);
    expect(url.length).toBeLessThanOrEqual(8000);
  });

  it('asks for the five scopes as user scopes and for no bot scope at all', () => {
    const url = buildSlackManifestUrl({ userScopes: scopesOf('write') });
    const manifest = decode(url ?? '');
    expect(manifest.oauth_config.scopes.user).toEqual([
      'channels:read',
      'channels:history',
      'users:read',
      'chat:write',
      'reactions:write',
    ]);
    expect(Object.keys(manifest.oauth_config.scopes)).toEqual(['user']);
  });

  it('asks for three scopes to read', () => {
    const manifest = decode(buildSlackManifestUrl({ userScopes: scopesOf('read') }) ?? '');
    expect(manifest.oauth_config.scopes.user).toEqual([
      'channels:read',
      'channels:history',
      'users:read',
    ]);
  });

  it('targets the current manifest schema and keeps the pasted token valid', () => {
    const manifest = decode(buildSlackManifestUrl({ userScopes: scopesOf('write') }) ?? '');
    expect(manifest._metadata).toEqual({ major_version: 2, minor_version: 1 });
    expect(manifest.display_information.name).toBe('Goodboy');
    expect(manifest.settings.token_rotation_enabled).toBe(false);
  });

  it('gives up on the url when the manifest outgrows what a url can carry', () => {
    const oversized = Array.from({ length: 400 }, (_, index) => `scope:${index}`.padEnd(40, 'x'));
    expect(buildSlackManifestUrl({ userScopes: oversized })).toBeNull();
  });
});
