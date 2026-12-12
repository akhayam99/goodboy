import type { SessionId } from '@goodboy/types';
import { dispatchWindowEvent } from '../../shared/lib/dispatchWindowEvent';
import { useAppStore } from '../../store';
import { selectGridTool } from '../../store/slices/drawer/selectGridTool';
import { toggleTerminalDock } from './toggleTerminalDock';

export const RUN_MENU_EVENT = 'goodboy:open-run-menu';

export const RUN_MENU_PENDING_MS = 3_000;

export type RunMenuTarget = {
  readonly sessionId: SessionId;
  readonly worktreePath: string;
};

type TargetParams = {
  readonly target: RunMenuTarget;
};

type RequestParams = {
  readonly target?: RunMenuTarget;
};

type MenuParams = {
  readonly sessionId: SessionId | null;
  readonly worktreePath: string;
};

type Pending = {
  readonly target: RunMenuTarget | null;
};

let pending: Pending | null = null;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
const mounted = new Map<string, number>();

const targetKeyOf = ({ sessionId, worktreePath }: MenuParams): string =>
  `${sessionId ?? ''}\u0000${worktreePath}`;

const clearPending = (): void => {
  pending = null;
  if (pendingTimer !== null) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }
};

type SetPendingParams = {
  readonly next: Pending;
};

const setPending = ({ next }: SetPendingParams): void => {
  clearPending();
  pending = next;
  pendingTimer = setTimeout(clearPending, RUN_MENU_PENDING_MS);
};

export const registerRunMenu = ({ sessionId, worktreePath }: MenuParams): (() => void) => {
  const key = targetKeyOf({ sessionId, worktreePath });
  mounted.set(key, (mounted.get(key) ?? 0) + 1);
  return () => {
    const left = (mounted.get(key) ?? 1) - 1;
    if (left <= 0) {
      mounted.delete(key);
      return;
    }
    mounted.set(key, left);
  };
};

export const consumeRunMenuRequest = ({ sessionId, worktreePath }: MenuParams): boolean => {
  if (pending === null) {
    return false;
  }
  const { target } = pending;
  if (target !== null && targetKeyOf(target) !== targetKeyOf({ sessionId, worktreePath })) {
    return false;
  }
  clearPending();
  return true;
};

const requestForTarget = ({ target }: TargetParams): void => {
  if (mounted.has(targetKeyOf(target))) {
    dispatchWindowEvent({ name: RUN_MENU_EVENT });
    return;
  }
  setPending({ next: { target } });
  useAppStore.getState().openMountTerminal(target.sessionId, target.worktreePath);
  if (selectGridTool({ state: useAppStore.getState(), kind: 'terminal' }) === null) {
    clearPending();
  }
};

export const requestRunMenu = ({ target }: RequestParams = {}): void => {
  if (target !== undefined) {
    requestForTarget({ target });
    return;
  }
  const state = useAppStore.getState();
  if (selectGridTool({ state, kind: 'terminal' }) === null) {
    if (state.currentWorkspaceId === null) {
      return;
    }
    setPending({ next: { target: null } });
    toggleTerminalDock({ isToggle: false });
    return;
  }
  dispatchWindowEvent({ name: RUN_MENU_EVENT });
};
