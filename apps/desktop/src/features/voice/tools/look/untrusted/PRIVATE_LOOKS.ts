import type { PrivateLook } from './privateLookTypes';

type LoadLook = () => Promise<PrivateLook>;

export const PRIVATE_LOOKS: ReadonlyMap<string, LoadLook> = new Map<string, LoadLook>([
  ['look.meetings', async () => (await import('./meetings/lookMeetings')).lookMeetings],
  ['look.report', async () => (await import('./meetings/lookReport')).lookReport],
  ['look.said', async () => (await import('./meetings/lookSaid')).lookSaid],
  ['look.threads', async () => (await import('./threads/lookThreads')).lookThreads],
  ['look.thread', async () => (await import('./threads/lookThread')).lookThread],
]);
