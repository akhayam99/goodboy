// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { registerEscapeLayer } from '../escape';
import { FindBar } from './FindBar';

const renderBar = ({ onClose }: { readonly onClose: () => void }) =>
  render(
    <FindBar
      label="Find in page"
      placeholder="Find in this tab"
      value="ledger"
      summary="1 of 3"
      canStep
      placement="inline"
      focusStep={null}
      onChange={() => undefined}
      onStep={() => undefined}
      onClose={onClose}
    />,
  );

describe('FindBar', () => {
  afterEach(cleanup);

  it('closes on Escape typed in the field', () => {
    const onClose = vi.fn();
    renderBar({ onClose });

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape', code: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('leaves Escape to a layer opened above it', () => {
    const onClose = vi.fn();
    const onCloseMenu = vi.fn();
    renderBar({ onClose });
    const unregister = registerEscapeLayer(onCloseMenu);

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape', code: 'Escape' });

    expect(onCloseMenu).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    unregister();
  });
});
