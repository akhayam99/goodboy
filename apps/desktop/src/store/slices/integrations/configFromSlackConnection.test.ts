import { describe, expect, it } from 'vitest';
import { configFromSlackConnection } from './configFromSlackConnection';

describe('configFromSlackConnection', () => {
  it('keeps who Slack says I am and lets agents ask before they reply or react', () => {
    const config = configFromSlackConnection({
      connection: { teamId: 'T1', teamName: 'Harborline', userId: 'U1', userName: 'robin' },
    });

    expect(config).toMatchObject({ teamId: 'T1', userId: 'U1', hasSelectedChannels: true });
    expect(config.agentPolicy).toMatchObject({ reply: 'ask', react: 'ask' });
  });
});
