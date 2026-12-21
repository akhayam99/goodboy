// @vitest-environment happy-dom
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { reviewCommentDrawerSlot } from '../../reviewCommentDrawerSlot';
import { RunCommentDrawerLoading } from './RunCommentDrawerLoading';

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('the loading state of the comment drawer of a run', () => {
  it('shows the skeleton inside the drawer host, where the drawer will render', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    act(() => {
      reviewCommentDrawerSlot.attach({ host });
    });
    const { container } = render(<RunCommentDrawerLoading />);

    await waitFor(() =>
      expect(host.querySelector('[aria-label="Loading the comment"]')).not.toBeNull(),
    );
    expect(container.childElementCount).toBe(0);
    act(() => {
      reviewCommentDrawerSlot.detach({ host });
    });
  });

  it('shows nothing while no drawer host is attached', () => {
    const { container } = render(<RunCommentDrawerLoading />);

    expect(container.childElementCount).toBe(0);
    expect(document.querySelector('[aria-label="Loading the comment"]')).toBeNull();
  });
});
