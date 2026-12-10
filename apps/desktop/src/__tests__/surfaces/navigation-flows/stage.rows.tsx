import { expect } from 'vitest';
import { waitFor } from '@testing-library/react';
import { brandId, type SessionId } from '@goodboy/types';
import { openSessionBeside } from '../../../shared/navigation/openSessionBeside';
import { type BridgeArgs, type Row, WAIT, settle, useAppStore } from './harness';
import { pinsBridge } from './pins.rows';

const stored = new Map<string, string>();

const STAGE_KEY = 'shell.stage';

export const resetStageBridge = (): void => {
  stored.clear();
};

type SlotParams = {
  readonly workspaceId: unknown;
  readonly key: unknown;
};

const stageSlot = ({ workspaceId, key }: SlotParams) =>
  typeof workspaceId === 'string' && key === STAGE_KEY ? workspaceId : null;

export const stageBridge = (command: string, args?: BridgeArgs): Promise<unknown> => {
  const sql = args?.sql ?? '';
  const params = args?.params ?? [];
  const selectedSlot = stageSlot({ workspaceId: params[0], key: params[1] });
  if (
    command === 'db_select' &&
    /FROM workspace_values WHERE workspace_id = \? AND key = \?/.test(sql) &&
    selectedSlot !== null
  ) {
    const value = stored.get(selectedSlot);
    return Promise.resolve(value === undefined ? [] : [{ value }]);
  }
  if (command === 'db_execute' && /INSERT INTO workspace_values[\s\S]*DO NOTHING/.test(sql)) {
    const [workspaceId, key, value] = params;
    const slot = stageSlot({ workspaceId, key });
    if (slot === null || typeof value !== 'string' || stored.has(slot)) {
      return Promise.resolve({ rowsAffected: 0 });
    }
    stored.set(slot, value);
    return Promise.resolve({ rowsAffected: 1 });
  }
  if (command === 'db_execute' && /UPDATE workspace_values SET value = \?/.test(sql)) {
    const [value, , workspaceId, key, expected] = params;
    const slot = stageSlot({ workspaceId, key });
    if (slot === null || typeof value !== 'string' || stored.get(slot) !== expected) {
      return Promise.resolve({ rowsAffected: 0 });
    }
    stored.set(slot, value);
    return Promise.resolve({ rowsAffected: 1 });
  }
  return pinsBridge(command, args);
};

const otherSessionId = ({ sessionId }: { readonly sessionId: SessionId }): SessionId => {
  const other = useAppStore.getState().sessions.find((session) => session.id !== sessionId);
  if (other === undefined) {
    throw new Error('the seeded world has one session');
  }
  return brandId<SessionId>({ value: other.id });
};

export const STAGE_ROWS: ReadonlyArray<Row> = [
  {
    name: 'opening a session beside puts it on the right of the one in front and gives it the focus',
    covers: ['openBesideOnStage'],
    open: async () => {
      await settle();
    },
    lands: async ({ sessionId }) => {
      const other = otherSessionId({ sessionId });

      await openSessionBeside({ sessionId: other });

      await waitFor(
        () => expect(document.querySelectorAll('[data-pane-cell]')).toHaveLength(2),
        WAIT,
      );
      expect(useAppStore.getState().currentSessionId).toBe(other);
    },
  },
];
