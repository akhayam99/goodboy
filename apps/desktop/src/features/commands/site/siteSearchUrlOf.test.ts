import { describe, expect, it } from 'vitest';
import { siteSearchUrlOf } from './siteSearchUrlOf';

describe('siteSearchUrlOf', () => {
  it('builds the search address of a known site', () => {
    expect(siteSearchUrlOf({ spoken: 'YouTube', search: 'retry & backoff' })).toBe(
      'https://www.youtube.com/results?search_query=retry%20%26%20backoff',
    );
  });

  it.each(['google.com', 'https://www.google.com/', 'Google'])(
    'knows the site in "%s"',
    (spoken) => {
      expect(siteSearchUrlOf({ spoken, search: 'retries' })).toBe(
        'https://www.google.com/search?q=retries',
      );
    },
  );

  it('gives nothing for a site with no search, an unknown site or no words', () => {
    expect(siteSearchUrlOf({ spoken: 'figma', search: 'icons' })).toBeNull();
    expect(siteSearchUrlOf({ spoken: 'harborline', search: 'icons' })).toBeNull();
    expect(siteSearchUrlOf({ spoken: 'youtube', search: ' ' })).toBeNull();
  });
});
