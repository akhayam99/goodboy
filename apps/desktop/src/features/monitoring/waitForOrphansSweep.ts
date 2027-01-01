import { invokeCommand } from '../../shared/lib/invokeCommand';

export const waitForOrphansSweep = (): Promise<void> => invokeCommand<void>('orphans_sweep_wait');
