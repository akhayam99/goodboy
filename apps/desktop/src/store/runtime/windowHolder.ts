import { currentWindowLabel } from '../../features/workspace/window';

const LAUNCH_ID = crypto.randomUUID();

export const windowHolder = (): string => `${currentWindowLabel()}:${LAUNCH_ID}`;
