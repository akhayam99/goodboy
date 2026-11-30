// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../../shared/lib/dispatchWindowEvent', () => ({
  dispatchWindowEvent: ({ name }: { name: string }) => {
    events.names.push(name);
  },
}));

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStoryStore, storySpies } from '../../../../store/storyHarness';
import { IphoneEntry } from '../../components/IphoneEntry';
import { useIphoneBarIconStore } from '../../iphoneBarIconStore';
import { useCompanionLink } from '.';

type Phone = {
  id: string;
  name: string;
  pairedAt: string;
  lastSeen: string | null;
  liveSince: string | null;
  permissions: { canDecide: boolean; canMerge: boolean; canStart: boolean };
};

type Bridge = {
  phones: Phone[];
  priorPhones: number | null;
  fault: { code: string; message: string } | null;
  isReadFailing: boolean;
};

const events = vi.hoisted(() => ({ names: new Array<string>() }));

const bridge: Bridge = { phones: [], priorPhones: null, fault: null, isReadFailing: false };

const invoke = storySpies.tauriInvoke;

const harborline: Phone = {
  id: 'key-harborline',
  name: 'Harborline iPhone',
  pairedAt: '2026-11-20T10:00:00.000Z',
  lastSeen: new Date().toISOString(),
  liveSince: new Date().toISOString(),
  permissions: { canDecide: true, canMerge: true, canStart: false },
};

const northwind: Phone = {
  ...harborline,
  id: 'key-northwind',
  name: 'Northwind iPhone',
  lastSeen: new Date(Date.now() - 14 * 60_000).toISOString(),
  liveSince: null,
  permissions: { canDecide: true, canMerge: false, canStart: false },
};

const answer = async (command?: unknown): Promise<unknown> => {
  const cmd = String(command);
  if (
    (cmd === 'bridge_status' || cmd === 'bridge_phones' || cmd === 'bridge_link_hint') &&
    bridge.isReadFailing
  ) {
    throw new Error('The bridge is busy');
  }
  if (cmd === 'bridge_status') {
    return {
      running: true,
      port: 47821,
      enrolledCount: bridge.phones.length,
      isAdvertised: true,
      pendingPairing: null,
      fault: bridge.fault,
      priorPhoneCount: bridge.priorPhones ?? bridge.phones.length,
    };
  }
  if (cmd === 'bridge_link_hint') {
    return { priorPhoneCount: bridge.priorPhones ?? bridge.phones.length, fault: bridge.fault };
  }
  if (cmd === 'bridge_phones') {
    return bridge.phones;
  }
  return null;
};

type ProbeProps = {
  readonly isEnabled?: boolean;
  readonly onSelect?: () => void;
};

const Probe = ({ isEnabled = true, onSelect = () => undefined }: ProbeProps) => {
  const { isShown, link, fault } = useCompanionLink({ isEnabled });
  return isShown ? (
    <ul>
      <IphoneEntry link={link} fault={fault} onSelect={onSelect} />
    </ul>
  ) : null;
};

const row = async (state: string) =>
  screen.findByTestId(`iphone-entry-${state}`, undefined, { timeout: 4000 });

const dotTone = (element: HTMLElement): string | null | undefined =>
  element.querySelector('[data-status-mark="dot"]')?.getAttribute('data-status-tone');

const commands = (): ReadonlyArray<string> => invoke.mock.calls.map(([cmd]) => String(cmd));

beforeEach(async () => {
  await resetStoryStore();
  bridge.phones = [];
  bridge.priorPhones = null;
  bridge.fault = null;
  bridge.isReadFailing = false;
  events.names = [];
  invoke.mockImplementation(answer);
  useIphoneBarIconStore.setState({ isShown: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the iPhone row of the Now popover', () => {
  it('has no dot when no phone is paired, and a click closes the popover and opens the iPhone page', async () => {
    const onSelect = vi.fn();
    render(<Probe onSelect={onSelect} />);
    const button = await row('none');

    expect(dotTone(button)).toBeUndefined();
    expect(button.getAttribute('aria-label')).toBe('iPhone, Not paired');
    fireEvent.click(button);

    expect(events.names).toEqual(['goodboy:open-pair-device']);
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('reads only the phone list once, and never the status, for someone who never paired', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<Probe />);
    await row('none');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });

    expect(new Set(commands())).toEqual(new Set(['bridge_phones', 'bridge_link_hint']));
  });

  it('shows no dot and no alarm for someone who never paired when the Keychain is unavailable', async () => {
    bridge.fault = { code: 'keychain_unavailable', message: 'The Keychain is locked.' };
    render(<Probe />);
    const button = await row('none');

    expect(dotTone(button)).toBeUndefined();
    expect(commands()).not.toContain('bridge_status');
  });

  it('retries a failed first read so a paired user does not stay on Not paired', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    bridge.phones = [harborline];
    bridge.isReadFailing = true;
    render(<Probe />);
    await row('none');

    bridge.isReadFailing = false;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_100);
    });

    await row('live');
  });

  it('keeps the clock running so the offline age in the row climbs', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    bridge.phones = [northwind];
    render(<Probe />);
    const button = await row('offline');
    expect(button.getAttribute('aria-label')).toBe('iPhone, Offline 14m');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2 * 60_000 + 1_000);
    });

    expect(screen.getByTestId('iphone-entry-offline').getAttribute('aria-label')).toMatch(
      /^iPhone, Offline 1[67]m$/,
    );
  });

  it('keeps polling the status for someone who had phones when the keys are unreadable, and shows the recovery', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    bridge.phones = [];
    bridge.priorPhones = 1;
    bridge.fault = { code: 'keychain_unavailable', message: 'The Keychain is locked.' };
    render(<Probe />);
    const button = await row('fault');
    expect(dotTone(button)).toBe('danger');
    expect(button.getAttribute('aria-label')).toBe('iPhone, Keychain unavailable');

    bridge.phones = [harborline];
    bridge.fault = null;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_100);
    });

    expect(commands()).toContain('bridge_status');
    await row('live');
  });

  it('shows a green dot while a phone is live', async () => {
    bridge.phones = [harborline];
    render(<Probe />);
    const button = await row('live');

    expect(dotTone(button)).toBe('success');
    expect(button.getAttribute('aria-label')).toBe('iPhone, Live');
  });

  it('shows a yellow dot with the age when every paired phone is offline', async () => {
    bridge.phones = [northwind];
    render(<Probe />);
    const button = await row('offline');

    expect(dotTone(button)).toBe('warning');
    expect(button.getAttribute('aria-label')).toBe('iPhone, Offline 14m');
  });

  it('turns from green to yellow on the next poll when the live phone goes away', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    bridge.phones = [harborline];
    render(<Probe />);
    await row('live');

    bridge.phones = [{ ...harborline, liveSince: null }];
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_100);
    });

    expect(dotTone(await row('offline'))).toBe('warning');
  });

  it('shows a red dot and the short fault name when pairing is broken for a paired phone', async () => {
    bridge.phones = [harborline];
    bridge.fault = { code: 'key_mismatch', message: 'The pairing file and the Keychain differ.' };
    render(<Probe />);
    const button = await row('fault');

    expect(dotTone(button)).toBe('danger');
    expect(button.getAttribute('aria-label')).toBe("iPhone, Keys don't match");
  });

  it('keeps the last known state and its dot when a read fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    bridge.phones = [harborline];
    render(<Probe />);
    await row('live');

    bridge.isReadFailing = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(7_000);
    });

    expect(dotTone(await row('live'))).toBe('success');
  });

  it('shows the phone seen last when several are paired, or the live one', async () => {
    bridge.phones = [northwind, { ...harborline, name: 'Harborline iPhone' }];
    render(<Probe />);

    await row('live');

    expect(screen.getByTestId('iphone-entry-live').getAttribute('aria-label')).toBe('iPhone, Live');
  });

  it('renders nothing when the setting hides it, and reads nothing', () => {
    useIphoneBarIconStore.setState({ isShown: false });
    bridge.phones = [harborline];
    const view = render(<Probe />);

    expect(view.container.querySelector('[data-testid^="iphone-entry"]')).toBeNull();
    expect(commands()).toEqual([]);
  });

  it('renders nothing and reads nothing outside the main window', () => {
    bridge.phones = [harborline];
    const view = render(<Probe isEnabled={false} />);

    expect(view.container.querySelector('[data-testid^="iphone-entry"]')).toBeNull();
    expect(commands()).toEqual([]);
  });

  it('only reads the local bridge and never calls the network', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    bridge.phones = [harborline];
    render(<Probe />);
    await waitFor(() => expect(commands()).toContain('bridge_status'));
    await row('live');

    expect(fetchSpy).not.toHaveBeenCalled();
    expect([...new Set(commands())].sort()).toEqual([
      'bridge_link_hint',
      'bridge_phones',
      'bridge_status',
    ]);
    vi.unstubAllGlobals();
  });
});
