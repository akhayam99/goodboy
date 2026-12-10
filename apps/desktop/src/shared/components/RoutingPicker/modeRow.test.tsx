// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ProviderId } from '@goodboy/types';
import { RoutingPicker } from './index';

const CONNECTED: ReadonlyArray<ProviderId> = ['cursor'];

type OpenParams = {
  readonly isModeRowHidden: boolean;
};

const openPicker = ({ isModeRowHidden }: OpenParams) => {
  render(
    <RoutingPicker
      connectedProviders={CONNECTED}
      provider="cursor"
      model="composer-2.5"
      effort={{ editable: true, value: 'medium' }}
      disabled={false}
      ariaLabel="routing"
      onChange={vi.fn()}
      isModeRowHidden={isModeRowHidden}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /routing/i }));
};

afterEach(cleanup);

describe('the mode row of the routing picker', () => {
  it('offers Fast where the caller can store it', () => {
    openPicker({ isModeRowHidden: false });
    expect(screen.queryAllByRole('group', { name: 'Modes' })).toHaveLength(1);
  });

  it('stays out where the caller stores only a model and an effort', () => {
    openPicker({ isModeRowHidden: true });
    expect(screen.queryByRole('group', { name: 'Modes' })).toBeNull();
  });
});
