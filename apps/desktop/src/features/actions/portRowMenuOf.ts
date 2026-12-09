import { MAX_OVERFLOW_ROWS } from './overflowCutOf';
import type { ActionListOf } from './types';

const STOP_ROWS: ReadonlyArray<string> = ['port.stop'];

const PRIORITY: ReadonlyArray<string> = [
  'port.openInBrowser',
  'port.editDescription',
  'port.unpin',
  'port.pin',
  'port.goToSession',
  'port.reveal',
  'port.hide',
  'port.copyAddress',
  'port.showCommand',
];

const NO_ROWS: ReadonlyArray<string> = [];

type Params = {
  readonly hasStop: boolean;
};

type PortRowMenu = {
  readonly omit: ReadonlyArray<string>;
  readonly onlyOf: ActionListOf;
};

export const portRowMenuOf = ({ hasStop }: Params): PortRowMenu => ({
  omit: hasStop ? STOP_ROWS : NO_ROWS,
  onlyOf: ({ actions }) => {
    const offered = new Set(actions.map((action) => action.id));
    const stops = hasStop ? [] : [offered.has('port.stop') ? 'port.stop' : 'port.forceStop'];
    return [...stops, ...PRIORITY].filter((id) => offered.has(id)).slice(0, MAX_OVERFLOW_ROWS);
  },
});
