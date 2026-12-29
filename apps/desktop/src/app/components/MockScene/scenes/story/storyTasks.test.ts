import { describe, expect, it } from 'vitest';
import { storyIpcAnswer } from './storyIpc';
import {
  STORY_EXAMPLE_KEY,
  STORY_SLACK_CHANNELS,
  storyGithubIssues,
  storyGithubPrs,
  storyGitlabMrs,
  storyKnownTaskKeys,
  storyLinearIssues,
  storySentryIssues,
} from './storyTasks';

describe('the Harborline task seed', () => {
  it('leaves the Sentry error out of the known keys so it reads as new', () => {
    const known = storyKnownTaskKeys();
    expect(known).toHaveLength(9 - 1);
    expect(known).not.toContain('sentry:error:7001');
  });

  it('keeps acme-web and Cascadia out of every answer', () => {
    const text = JSON.stringify([
      storyLinearIssues(),
      storyGithubPrs(),
      storyGithubIssues(),
      storyGitlabMrs(),
      storySentryIssues(),
      STORY_SLACK_CHANNELS,
    ]).toLowerCase();
    expect(text).not.toContain('acme');
    expect(text).not.toContain('cascadia');
  });
});

describe('the Linear key check', () => {
  it('answers the example key with dana on the harborline workspace', () => {
    expect(
      storyIpcAnswer({
        command: 'linear_validate_connection',
        payload: { credentialId: 'demo', token: STORY_EXAMPLE_KEY },
      }),
    ).toMatchObject({ email: 'dana@harborline.dev', organization: { urlKey: 'harborline' } });
  });

  it('refuses any other key', () => {
    expect(() =>
      storyIpcAnswer({
        command: 'linear_validate_connection',
        payload: { credentialId: 'demo', token: 'lin_api_something_else' },
      }),
    ).toThrow('Linear did not accept that API key');
  });
});
