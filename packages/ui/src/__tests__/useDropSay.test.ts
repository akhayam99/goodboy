// @vitest-environment happy-dom

import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { dropLiveStore } from '../dropRoom/dropLiveStore';
import { useDropSay } from '../dropRoom/useDropSay';

type TextProps = {
  readonly text: string | null;
};

afterEach(() => {
  dropLiveStore.say({ text: '' });
});

describe('what a drag says out loud', () => {
  it('clears its own line when the drag ends, so the next identical drag is announced again', () => {
    const view = renderHook<void, TextProps>(({ text }) => useDropSay({ text }), {
      initialProps: { text: 'Place beside Browser' },
    });
    expect(dropLiveStore.get()).toBe('Place beside Browser');

    view.rerender({ text: null });

    expect(dropLiveStore.get()).toBe('');
  });

  it('keeps a timed message said at the end of the drag', () => {
    const view = renderHook<void, TextProps>(({ text }) => useDropSay({ text }), {
      initialProps: { text: 'Place beside Browser' },
    });

    dropLiveStore.say({ text: 'Move of Terminal cancelled.', ms: 4000 });
    view.rerender({ text: null });

    expect(dropLiveStore.get()).toBe('Move of Terminal cancelled.');
  });
});
