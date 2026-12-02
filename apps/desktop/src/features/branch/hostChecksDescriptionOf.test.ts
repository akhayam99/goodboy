// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { hostChecksDescriptionOf } from './hostChecksDescriptionOf';

describe('hostChecksDescriptionOf', () => {
  it('points at the host when the screen has a link to open', () => {
    expect(
      hostChecksDescriptionOf({
        label: 'GitLab',
        noun: 'pipelines',
        url: 'https://gitlab.example.com/harborline/notify-relay/-/merge_requests/57',
      }),
    ).toBe('Open the branch on GitLab to read its pipelines.');
  });

  it('gives no instruction when there is no link to open', () => {
    expect(hostChecksDescriptionOf({ label: 'Bitbucket', noun: 'checks', url: null })).toBe(
      'Bitbucket holds the checks for this branch.',
    );
  });
});
