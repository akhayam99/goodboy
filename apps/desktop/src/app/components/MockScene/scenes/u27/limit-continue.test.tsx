// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { U27_LIMIT_CONTINUE_SCENES } from './limit-continue';

afterEach(cleanup);

describe('limit continue scene', () => {
  it('shows the stopped turn with Retry and the explicit continue button', async () => {
    const Scene = U27_LIMIT_CONTINUE_SCENES['limit-continue'];
    render(<Scene />);

    expect(screen.queryByText('Stopped')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeNull();
    expect(await screen.findByRole('button', { name: /^Continue (\w+ )?at / })).not.toBeNull();
  });

  it('turns the button into a cancellable plan on the click', async () => {
    const Scene = U27_LIMIT_CONTINUE_SCENES['limit-continue'];
    render(<Scene />);

    fireEvent.click(await screen.findByRole('button', { name: /^Continue (\w+ )?at / }));

    expect(
      screen.queryByText(/^Continues .*, or when you next open this workspace\.$/),
    ).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('button', { name: /^Continue (\w+ )?at / })).not.toBeNull();
  });
});
