import { describe, expect, it } from 'vitest';
import { PROVIDER_IDS } from '@goodboy/types';
import { PROVIDER_LIFECYCLE_COMMANDS, canLogout } from './provider-commands';

const LISTED = Object.entries(PROVIDER_LIFECYCLE_COMMANDS);

describe('PROVIDER_LIFECYCLE_COMMANDS', () => {
  it.each(LISTED)('names the official page the %s installer was read on', (_id, commands) => {
    expect(commands?.installSourceUrl.startsWith('https:')).toBe(true);
  });

  it.each(LISTED)('installs %s on a Mac that has no Node', (_id, commands) => {
    expect(commands?.install.darwin).toMatch(/^curl /);
    expect(commands?.install.linux).toMatch(/^curl /);
  });

  it('keeps OpenCode on the version whose commands Goodboy speaks', () => {
    const install = PROVIDER_LIFECYCLE_COMMANDS.opencode?.install;
    const [, version] = /--version (1\.\d+\.\d+)$/.exec(install?.darwin ?? '') ?? [];
    expect(version).toBeDefined();
    expect(install?.linux.endsWith(`--version ${version}`)).toBe(true);
    expect(install?.win32?.endsWith(`opencode-ai@${version}`)).toBe(true);
  });

  it('offers a logout on every provider except copilot and agents you run', () => {
    const without = PROVIDER_IDS.filter((id) => !canLogout({ id }));
    expect(without).toEqual(['copilot', 'acp']);
  });

  it.each(LISTED)('has a Windows command for %s that a person can paste', (_id, commands) => {
    const command = commands?.install.win32 ?? '';
    expect(command).toMatch(/^(irm |winget |npm |\$env:)/);
    expect(command).not.toMatch(/powershell|bash|curl/);
  });
});
