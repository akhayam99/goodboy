// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import type { PortRow } from '@goodboy/core/monitoring';
import type { GroupedPortRows } from '../../groupPortRows';
import { PortGroupList } from './PortGroupList';

afterEach(cleanup);

const freeRow: PortRow = {
  key: 'free:ledger-core:5001',
  port: 5001,
  address: null,
  pid: null,
  processName: null,
  state: 'free',
  owner: null,
  projectId: 'ledger-core',
  label: null,
  source: null,
  isWatched: false,
};

const ONLY_FREE: GroupedPortRows = { inUse: [], free: [freeRow] };

type RenderParams = {
  readonly isFreeOpen: boolean;
};

const renderList = ({ isFreeOpen }: RenderParams) =>
  render(
    <PortGroupList
      layer="workspace"
      grouped={ONLY_FREE}
      isFreeOpen={isFreeOpen}
      processOf={() => null}
      now={0}
      renderRow={({ row }) => <li key={row.key}>{row.port}</li>}
    />,
  );

describe('PortGroupList', () => {
  it('renders no empty list when every port is free and the free ports are folded', () => {
    const { container } = renderList({ isFreeOpen: false });

    expect(container.querySelector('ul')).toBeNull();
  });

  it('renders the free ports once they are opened', () => {
    const { container } = renderList({ isFreeOpen: true });

    expect(container.querySelectorAll('li')).toHaveLength(1);
  });
});
