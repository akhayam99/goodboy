import type { RecordActionTarget } from './types';

export const OPEN_RECORD_TARGETS = new Map<string, () => RecordActionTarget>();
