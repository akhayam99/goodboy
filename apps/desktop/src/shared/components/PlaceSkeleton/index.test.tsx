// @vitest-environment happy-dom
import { lazy, Suspense, type ComponentType, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { PlaceSkeleton } from '.';
import { SKELETON_SHOW_AFTER_MS } from '@goodboy/ui';
import type { PlaceShape } from './placeSkeletonBodies';

type Deferred = {
  readonly Lazy: ComponentType;
  readonly land: () => Promise<void>;
};

const deferredPage = (): Deferred => {
  let resolveLoad: (module: { readonly default: () => ReactElement }) => void = () => {};
  const Lazy = lazy(
    () =>
      new Promise<{ readonly default: () => ReactElement }>((resolve) => {
        resolveLoad = resolve;
      }),
  );
  const land = async () => {
    await act(async () => {
      resolveLoad({ default: () => <p>Harborline sessions</p> });
    });
  };
  return { Lazy, land };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const mount = ({ shape }: { readonly shape: PlaceShape }) => {
  const { Lazy, land } = deferredPage();
  render(
    <Suspense fallback={<PlaceSkeleton shape={shape} label="Loading sessions" />}>
      <Lazy />
    </Suspense>,
  );
  return { land };
};

describe('PlaceSkeleton on a lazy boundary', () => {
  it('draws nothing for the first 150 ms, then the skeleton of its shape, then the page', async () => {
    const { land } = mount({ shape: 'rows' });

    act(() => {
      vi.advanceTimersByTime(SKELETON_SHOW_AFTER_MS - 1);
    });
    expect(screen.queryByRole('status')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    const skeleton = screen.getByRole('status', { name: 'Loading sessions' });
    expect(skeleton.getAttribute('data-place-skeleton')).toBe('rows');

    await land();

    screen.getByText('Harborline sessions');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('never draws the skeleton when the page lands before 150 ms', async () => {
    const { land } = mount({ shape: 'drawer' });

    act(() => {
      vi.advanceTimersByTime(40);
    });
    await land();
    act(() => {
      vi.advanceTimersByTime(400);
    });

    screen.getByText('Harborline sessions');
    expect(screen.queryByRole('status')).toBeNull();
  });
});
