// @vitest-environment happy-dom
import { vi } from 'vitest';
import { sweepScenes } from './testing/sweepScenes';

const silentBridge = vi.hoisted(() => {
  const bridge = { invoke: () => new Promise<never>(() => undefined) };
  return () => bridge;
});
vi.mock('@tauri-apps/api/core', silentBridge);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

sweepScenes({ share: '1/2' });
