import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { changelogFeedId } from '../src/prerender/changelogFeedId.ts';

describe('changelogFeedId', () => {
  it('keeps the ids feed readers already saved when the site changes domain', () => {
    assert.equal(
      changelogFeedId({ path: '/changelog/0.66.9' }),
      'https://goodboy-ai.dev/changelog/0.66.9',
    );
    assert.equal(
      changelogFeedId({ path: '/changelog.xml' }),
      'https://goodboy-ai.dev/changelog.xml',
    );
  });
});
