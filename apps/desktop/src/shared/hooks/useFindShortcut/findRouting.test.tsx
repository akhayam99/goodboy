// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

vi.mock('../../platform', () => ({ currentPlatform: () => 'darwin' }));

import { pressShortcut } from '../../../__tests__/helpers/pressKey';
import { useFindClaim } from '../useFindClaim';
import { useFindShortcut } from './index';

type HostProps = {
  readonly onUnclaimed: () => void;
  readonly onClaimed?: () => void;
  readonly onTerminalFind?: () => void;
};

const isInTerminal = (): boolean => document.activeElement?.closest('.xterm') != null;

const Host = ({ onUnclaimed, onClaimed, onTerminalFind }: HostProps) => {
  useFindShortcut({ onUnclaimed });
  useFindClaim({ open: onClaimed ?? (() => undefined), isOn: onClaimed !== undefined });
  useFindClaim({
    open: onTerminalFind ?? (() => undefined),
    isOn: onTerminalFind !== undefined,
    isFocused: isInTerminal,
  });
  return <input aria-label="Anywhere" />;
};

afterEach(cleanup);

describe('find routing', () => {
  it('opens the find bar of the page when no panel claims the chord', () => {
    const onUnclaimed = vi.fn();
    render(<Host onUnclaimed={onUnclaimed} />);

    pressShortcut({ id: 'find.view' });

    expect(onUnclaimed).toHaveBeenCalledTimes(1);
  });

  it('hands the chord to the panel that claims it and not to the page', () => {
    const onUnclaimed = vi.fn();
    const onClaimed = vi.fn();
    render(<Host onUnclaimed={onUnclaimed} onClaimed={onClaimed} />);

    pressShortcut({ id: 'find.view' });

    expect(onClaimed).toHaveBeenCalledTimes(1);
    expect(onUnclaimed).not.toHaveBeenCalled();
  });

  it('goes back to the page once the panel lets go of the chord', () => {
    const onUnclaimed = vi.fn();
    const onClaimed = vi.fn();
    const view = render(<Host onUnclaimed={onUnclaimed} onClaimed={onClaimed} />);
    view.rerender(<Host onUnclaimed={onUnclaimed} />);

    pressShortcut({ id: 'find.view' });

    expect(onUnclaimed).toHaveBeenCalledTimes(1);
    expect(onClaimed).not.toHaveBeenCalled();
  });

  it('leaves the chord to a focused terminal, which opens its own bar', () => {
    const onUnclaimed = vi.fn();
    const onClaimed = vi.fn();
    render(<Host onUnclaimed={onUnclaimed} onClaimed={onClaimed} />);
    const screenArea = document.createElement('div');
    screenArea.className = 'xterm';
    const keys = document.createElement('textarea');
    screenArea.appendChild(keys);
    document.body.appendChild(screenArea);
    keys.focus();

    pressShortcut({ id: 'find.view' });

    expect(onUnclaimed).not.toHaveBeenCalled();
    expect(onClaimed).not.toHaveBeenCalled();
    screenArea.remove();
  });

  it('sends Edit > Find to the focused terminal and to nothing else', () => {
    const onUnclaimed = vi.fn();
    const onClaimed = vi.fn();
    const onTerminalFind = vi.fn();
    render(
      <Host onUnclaimed={onUnclaimed} onClaimed={onClaimed} onTerminalFind={onTerminalFind} />,
    );
    const screenArea = document.createElement('div');
    screenArea.className = 'xterm';
    const keys = document.createElement('textarea');
    screenArea.appendChild(keys);
    document.body.appendChild(screenArea);
    keys.focus();

    pressShortcut({ id: 'find.view' });

    expect(onTerminalFind).toHaveBeenCalledTimes(1);
    expect(onUnclaimed).not.toHaveBeenCalled();
    expect(onClaimed).not.toHaveBeenCalled();
    screenArea.remove();
  });

  it('leaves a terminal that is not focused out of the routing', () => {
    const onUnclaimed = vi.fn();
    const onTerminalFind = vi.fn();
    render(<Host onUnclaimed={onUnclaimed} onTerminalFind={onTerminalFind} />);

    pressShortcut({ id: 'find.view' });

    expect(onTerminalFind).not.toHaveBeenCalled();
    expect(onUnclaimed).toHaveBeenCalledTimes(1);
  });
});
