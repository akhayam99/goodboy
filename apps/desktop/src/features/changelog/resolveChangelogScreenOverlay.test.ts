// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { CHANGELOG_SCREENS, isChangelogScreen } from './changelogScreens';
import { resolveChangelogScreenOverlay } from './resolveChangelogScreenOverlay';

describe('resolveChangelogScreenOverlay', () => {
  it('resolves every closed-list screen to an overlay without throwing', () => {
    Object.keys(CHANGELOG_SCREENS)
      .filter(isChangelogScreen)
      .forEach((screen) => {
        expect(() => resolveChangelogScreenOverlay({ screen })).not.toThrow();
      });
  });

  it('opens the Workspace page on Rules, Replies and commits, for the old review-replies screen', () => {
    expect(resolveChangelogScreenOverlay({ screen: 'settings/workspace/review-replies' })).toEqual({
      kind: 'workspace',
      tab: 'rules',
      section: 'replies-and-commits',
    });
  });

  it('opens Connections for its own screen and the two retired Settings screens', () => {
    expect(resolveChangelogScreenOverlay({ screen: 'connections' })).toEqual({
      kind: 'connections',
      focus: null,
    });
    expect(resolveChangelogScreenOverlay({ screen: 'settings/providers' })).toEqual({
      kind: 'connections',
      focus: null,
    });
  });

  it('opens Lead and workflows for both workflow screens', () => {
    const place = {
      kind: 'settings',
      focus: { scope: 'workspace', section: 'workflows' },
    };

    expect(resolveChangelogScreenOverlay({ screen: 'workflows' })).toEqual(place);
    expect(resolveChangelogScreenOverlay({ screen: 'workflows/steps' })).toEqual(place);
  });
});
