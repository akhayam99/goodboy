// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PortRow } from '@goodboy/core/monitoring';
import { monitoringSignal } from './monitoringSignal';

type RowOfParams = {
  readonly port: number;
  readonly state: PortRow['state'];
};
const rowOf = ({ port, state }: RowOfParams) =>
  ({
    key: `${port}`,
    port,
    address: null,
    pid: null,
    processName: null,
    state,
    owner: null,
    projectId: null,
    label: null,
    source: null,
    isWatched: false,
  }) satisfies PortRow;

describe('monitoringSignal', () => {
  it('counts listening ports among the pinned and the ones Goodboy started', () => {
    expect(
      monitoringSignal({
        split: {
          pinned: [rowOf({ port: 5005, state: 'listening' })],
          goodboy: [
            rowOf({ port: 4300, state: 'listening' }),
            rowOf({ port: 4301, state: 'free' }),
          ],
          workspace: [],
          listening: [],
        },
      }),
    ).toEqual({ inUse: 2, downPins: [] });
  });

  it('counts the listeners on the whole Mac, not only the ones Goodboy started', () => {
    expect(
      monitoringSignal({
        split: {
          pinned: [],
          goodboy: [rowOf({ port: 4300, state: 'listening' })],
          workspace: [rowOf({ port: 5173, state: 'listening' })],
          listening: [rowOf({ port: 5432, state: 'listening' })],
        },
      }).inUse,
    ).toBe(3);
  });

  it('counts a port once when two listeners share it', () => {
    expect(
      monitoringSignal({
        split: {
          pinned: [rowOf({ port: 4300, state: 'listening' })],
          goodboy: [rowOf({ port: 4300, state: 'listening' })],
          workspace: [],
          listening: [],
        },
      }).inUse,
    ).toBe(1);
  });

  it('names each pinned port that is down, once and in order', () => {
    expect(
      monitoringSignal({
        split: {
          pinned: [
            rowOf({ port: 9000, state: 'free' }),
            rowOf({ port: 5173, state: 'free' }),
            rowOf({ port: 9000, state: 'free' }),
            rowOf({ port: 4000, state: 'listening' }),
          ],
          goodboy: [],
          workspace: [],
          listening: [],
        },
      }),
    ).toEqual({ inUse: 1, downPins: [5173, 9000] });
  });
});
