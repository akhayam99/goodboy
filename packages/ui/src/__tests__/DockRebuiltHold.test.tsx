// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DockRebuiltHold } from '../components/DockRebuiltHold';
import { DockCellContext } from '../dockCellContext';
import { DockPanelHostContext } from '../dockPanelHostContext';
import { useIsDockRebuilt } from '../useIsDockRebuilt';

const Late = () => <p>{useIsDockRebuilt() ? 'quiet' : 'takes focus'}</p>;

type Props = {
  readonly isHandedOver: boolean;
  readonly isLoaded: boolean;
};

const Dock = ({ isHandedOver, isLoaded }: Props) => (
  <DockPanelHostContext.Provider
    value={{
      placesOf: undefined,
      isYielded: false,
      isMaximized: false,
      isHandedOver,
      onMove: undefined,
      onMaximize: undefined,
      onRestore: undefined,
    }}
  >
    <DockCellContext.Provider value="terminal">
      <DockRebuiltHold>{isLoaded ? <Late /> : <p>Loading</p>}</DockRebuiltHold>
    </DockCellContext.Provider>
  </DockPanelHostContext.Provider>
);

describe('a panel that loads after its dock was built again', () => {
  afterEach(cleanup);

  it('still knows that nobody opened it', () => {
    const { rerender } = render(<Dock isHandedOver isLoaded={false} />);
    rerender(<Dock isHandedOver={false} isLoaded={false} />);
    rerender(<Dock isHandedOver={false} isLoaded />);

    screen.getByText('quiet');
  });

  it('takes the focus when a person clicked in it while it loaded', () => {
    const { rerender } = render(<Dock isHandedOver isLoaded={false} />);
    rerender(<Dock isHandedOver={false} isLoaded={false} />);
    fireEvent.pointerDown(screen.getByText('Loading'));
    rerender(<Dock isHandedOver={false} isLoaded />);

    screen.getByText('takes focus');
  });

  it('takes the focus in a dock a person opened', () => {
    render(<Dock isHandedOver={false} isLoaded />);

    expect(screen.queryByText('quiet')).toBeNull();
  });
});
