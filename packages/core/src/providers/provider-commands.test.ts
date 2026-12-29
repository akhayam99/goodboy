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
    expect(PROVIDER_LIFECYCLE_COMMANDS.opencode?.install.darwin).toMatch(/--version 1\.\d+\.\d+$/);
  });

  it('offers a logout on every provider except copilot and agents you run', () => {
    const without = PROVIDER_IDS.filter((id) => !canLogout({ id, platform: 'darwin' }));
    expect(without).toEqual(['copilot', 'acp']);
  });

  it('offers no logout on Windows where the vendor documents none', () => {
    const without = PROVIDER_IDS.filter((id) => !canLogout({ id, platform: 'win32' }));
    expect(without).toEqual(['cursor', 'copilot', 'acp']);
  });
});
