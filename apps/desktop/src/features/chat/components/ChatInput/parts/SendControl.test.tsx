// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ConversationStop } from '../../../../../shared/types/conversationStop';
import { SendControl } from './SendControl';

afterEach(() => {
  cleanup();
});

const base = {
  isTurnRead: true,
  isRunning: false,
  canSend: true,
  onSend: vi.fn(),
  stop: null,
  isStopArmed: false,
};

const stopOf = (over: Partial<ConversationStop>): ConversationStop => ({
  label: 'Stop run',
  phase: 'idle',
  sentence: '',
  stop: vi.fn(),
  ...over,
});

describe('SendControl', () => {
  it('holds its slot, with no Send and no Stop, until the turn is read', () => {
    const { container } = render(<SendControl {...base} isTurnRead={false} />);
    expect(screen.queryByRole('status', { name: 'Reading' })).not.toBeNull();
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });

  it('is Stop while the run is live and the box is empty, and Send as soon as there is text', () => {
    const stop = stopOf({});
    const { rerender } = render(<SendControl {...base} isRunning canSend={false} stop={stop} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Stop run' }));
    expect(stop.stop).toHaveBeenCalledOnce();

    const onSend = vi.fn();
    rerender(<SendControl {...base} isRunning stop={stop} onSend={onSend} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledOnce();
    expect(stop.stop).toHaveBeenCalledOnce();
  });

  it('reads Stopping, then Force stop once the exit takes too long, in the same place', () => {
    const { rerender } = render(
      <SendControl {...base} canSend={false} stop={stopOf({ phase: 'stopping' })} />,
    );
    expect(screen.getByRole('button', { name: 'Stopping' }).getAttribute('aria-busy')).toBe('true');
    const stalled = stopOf({ phase: 'stalled' });
    rerender(<SendControl {...base} canSend={false} stop={stalled} />);
    fireEvent.click(screen.getByRole('button', { name: 'Force stop' }));
    expect(stalled.stop).toHaveBeenCalledOnce();
  });

  it('says Esc again to stop only while the first Esc is armed', () => {
    const { rerender } = render(<SendControl {...base} canSend={false} stop={stopOf({})} />);
    expect(screen.queryByText('Esc again to stop')).toBeNull();
    rerender(<SendControl {...base} canSend={false} stop={stopOf({})} isStopArmed />);
    screen.getByText('Esc again to stop');
  });

  it('names what a message does while a permission waits', () => {
    render(<SendControl {...base} isDenying />);
    screen.getByRole('button', { name: 'Send and deny' });
  });

  it('sends on click while idle with a draft', () => {
    const onSend = vi.fn();
    render(<SendControl {...base} onSend={onSend} />);
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledOnce();
  });

  it('disables send when there is nothing to send', () => {
    render(<SendControl {...base} canSend={false} />);
    expect(screen.getByRole('button', { name: 'Send' }).hasAttribute('disabled')).toBe(true);
  });
});
