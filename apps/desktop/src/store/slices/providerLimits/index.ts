import { consumeCodexResetCredit } from './consumeCodexResetCredit';
import { loadProviderLimits } from './loadProviderLimits';
import { probeProviderLimits } from './probeProviderLimits';
import { recordProviderLimits } from './recordProviderLimits';
import { refreshClaudeUsage } from './refreshClaudeUsage';
import { refreshCodexLimits } from './refreshCodexLimits';
import { runSideJob } from './runSideJob';
import { providerLimitsInitialState } from './state';
import type { ProviderLimitsSlice } from './types';
import type { SliceDeps } from '../../slice-types';

export const createProviderLimitsSlice = ({ set, get }: SliceDeps): ProviderLimitsSlice => ({
  ...providerLimitsInitialState,
  loadProviderLimits: loadProviderLimits(set),
  recordProviderLimits: recordProviderLimits(set, get),
  refreshCodexLimits: refreshCodexLimits({ set, get }),
  refreshClaudeUsage: refreshClaudeUsage({ set, get }),
  probeProviderLimits: probeProviderLimits(get),
  consumeCodexResetCredit: consumeCodexResetCredit(set, get),
  runSideJob: runSideJob({ set, get }),
});
