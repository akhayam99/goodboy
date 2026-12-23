import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextWorkspaceId } from '@goodboy/types/testing';
import type { AwayBanner } from '../../notifications/away/awayBannersOf';
import type { ChipCall } from './callChipTypes';

const mocks = vi.hoisted(() => ({
  banner: vi.fn(),
  isFocused: vi.fn(),
}));

vi.mock('../../notifications/away/showAwayBanner', () => ({ showAwayBanner: mocks.banner }));
vi.mock('../../workspace/window', () => ({ isAnyWindowFocused: mocks.isFocused }));

import { useAwayAlertsStore } from '../../notifications/away/awayAlertsStore';
import { useCallQuietStore } from '../../notifications/away/callQuietStore';
import { applyChipInput } from './applyChipInput';
import { useCallChipStore } from './callChipStore';
import { useCallOfferStore } from './callOfferStore';
import { endChipCall } from './endChipCall';

const MINUTE = 60_000;
const NOW = Date.UTC(2026, 10, 27, 10, 31);
const WORKSPACE = nextWorkspaceId();

const SYNC: ChipCall = {
  id: 'northwind-sync',
  title: 'Northwind sync',
  start: NOW - MINUTE,
  end: NOW + 29 * MINUTE,
  key: { sourceId: null, eventUid: 'northwind-sync', occurrenceDate: NOW - MINUTE },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

const HELD: AwayBanner = {
  sessionId: null,
  reason: 'open-question',
  title: 'ledger-core',
  body: '1 question',
  keys: ['ledger-core:open-question'],
};

beforeEach(() => {
  mocks.banner.mockReset();
  mocks.banner.mockResolvedValue('shown');
  mocks.isFocused.mockReset();
  mocks.isFocused.mockResolvedValue(false);
  useAwayAlertsStore.setState({ bannerChoice: 'on' });
  useCallQuietStore.setState({ quiet: null, held: [] });
  useCallOfferStore.setState({ handled: [], answered: [], active: null, silencedUntil: 0 });
  useCallChipStore.setState({
    state: {
      kind: 'offered',
      call: SYNC,
      app: 'Chrome',
      offeredAt: NOW,
      isJoined: false,
      reminder: null,
    },
  });
});

describe('endChipCall', () => {
  it('sends what was held during a transcribed call as notifications once the call ends', async () => {
    applyChipInput({ input: { kind: 'accepted', call: SYNC }, now: NOW });
    useCallQuietStore.getState().hold({ banners: [HELD] });

    await endChipCall({ call: SYNC, workspaceId: WORKSPACE, now: SYNC.end });

    expect(mocks.banner).toHaveBeenCalledWith({ banner: HELD, workspaceId: WORKSPACE });
    expect(useCallQuietStore.getState()).toMatchObject({ quiet: null, held: [] });
  });

  it('does the same for a call I only joined, and hides its card', async () => {
    useCallChipStore.setState({ state: { kind: 'hidden' } });
    applyChipInput({ input: { kind: 'joined', call: SYNC }, now: NOW });
    useCallQuietStore.getState().hold({ banners: [HELD] });

    await endChipCall({ call: SYNC, workspaceId: WORKSPACE, now: SYNC.end });

    expect(mocks.banner).toHaveBeenCalledOnce();
    expect(useCallChipStore.getState().state).toEqual({ kind: 'hidden' });
  });

  it('sends nothing twice when the end is told a second time', async () => {
    applyChipInput({ input: { kind: 'accepted', call: SYNC }, now: NOW });
    useCallQuietStore.getState().hold({ banners: [HELD] });

    await endChipCall({ call: SYNC, workspaceId: WORKSPACE, now: SYNC.end });
    await endChipCall({ call: SYNC, workspaceId: WORKSPACE, now: SYNC.end });

    expect(mocks.banner).toHaveBeenCalledOnce();
  });

  it('leaves them to the notifications inside Goodboy when a window is in front or banners are off', async () => {
    applyChipInput({ input: { kind: 'accepted', call: SYNC }, now: NOW });
    useCallQuietStore.getState().hold({ banners: [HELD] });
    mocks.isFocused.mockResolvedValue(true);

    await endChipCall({ call: SYNC, workspaceId: WORKSPACE, now: SYNC.end });

    expect(mocks.banner).not.toHaveBeenCalled();
    expect(useCallQuietStore.getState().held).toEqual([]);
  });

  it('holds nothing for a call whose offer I hid', async () => {
    applyChipInput({ input: { kind: 'hide' }, now: NOW });

    expect(useCallQuietStore.getState().quiet).toBeNull();
  });
});
