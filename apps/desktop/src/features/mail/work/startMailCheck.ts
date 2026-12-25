import type { StartMailCheck } from './mailWorkTypes';

export const startMailCheck: StartMailCheck = async () => ({
  isOk: false,
  message: 'Not ready yet',
});
