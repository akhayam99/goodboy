import {
  checkProviderAuth,
  refreshProviderDetection,
  type ProviderStatus,
} from '../../../features/providers/providers';
import { ACP_STATUS } from '../../../features/providers/acpStatus';
import { cursorMaxModeAdvisory } from '../../../shared/lib/cursorMaxModeAdvisory';
import { settleProviderAvailability } from './settleProviderAvailability';
import { applyProviderProbe, takeProbeSeq } from './applyProviderProbe';
import { SIGNED_OUT_CONFIRM_MS, hasPendingSignedOut } from './providerHealth';
import { probeLock } from './probeLock';
import type { ProviderId } from '@goodboy/types';
import type { GetFn, SetFn } from './types';

export type RefreshProvidersParams = {
  readonly isFresh?: boolean;
};

const RECHECK_DELAY_MS = SIGNED_OUT_CONFIRM_MS + 2_000;

let current: Promise<void> | null = null;
let isRerunQueued = false;
let recheckTimer: ReturnType<typeof setTimeout> | null = null;

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type ProbeParams = Params & {
  readonly isFresh: boolean;
};

type ReadParams = Params & {
  readonly id: ProviderId;
  readonly seq: number;
};

type SharedParams = Omit<ReadParams, 'id'> & {
  readonly status: ProviderStatus;
};

const API_IDS_ON_OPENCODE = ['openrouter', 'moonshot'] satisfies ReadonlyArray<ProviderId>;

const probeOnOpencode = async ({ set, get, seq, status }: SharedParams): Promise<void> => {
  applyProviderProbe({
    set,
    get,
    seq,
    statuses: { custom: { ...status, id: 'custom' } },
    authResults: {},
    only: ['custom'],
  });
  await Promise.all(
    API_IDS_ON_OPENCODE.map(async (id) => {
      const auth = await checkProviderAuth(id);
      applyProviderProbe({
        set,
        get,
        seq,
        statuses: { [id]: { ...status, id } },
        authResults: { [id]: auth },
        only: [id],
      });
    }),
  );
};

const probeOne = async ({ set, get, id, seq }: ReadParams): Promise<void> => {
  const status = await refreshProviderDetection({ id });
  const auth = await checkProviderAuth(id);
  const held = get().authResults?.[id] ?? null;
  const isApplied = applyProviderProbe({
    set,
    get,
    seq,
    statuses: { [id]: status },
    authResults: { [id]: auth },
    only: [id],
  });
  if (isApplied) {
    settleProviderAvailability({ set, get, providerIds: [id], nowMs: Date.now() });
  }
  const isOtherSignIn =
    held !== null &&
    (held.identity !== auth.identity || (auth.state === 'connected' && held.state !== 'connected'));
  if (isApplied && id === 'cursor' && isOtherSignIn) {
    cursorMaxModeAdvisory.clearAll({});
  }
  if (id === 'opencode') {
    await probeOnOpencode({ set, get, seq, status });
  }
};

const PROBED_IDS = [
  'anthropic',
  'cursor',
  'codex',
  'gemini',
  'copilot',
  'opencode',
] satisfies ReadonlyArray<ProviderId>;

const probeAll = async ({ set, get, isFresh }: ProbeParams): Promise<void> => {
  const seq = takeProbeSeq();
  applyProviderProbe({
    set,
    get,
    seq,
    statuses: { acp: ACP_STATUS },
    authResults: {},
    only: ['acp'],
  });
  await Promise.all(
    PROBED_IDS.map((id) =>
      probeLock({
        get,
        providerId: id,
        kind: 'status',
        isAutomatic: !isFresh,
        run: () => probeOne({ set, get, id, seq }),
      }),
    ),
  );
  set({ providerProbeSeq: seq });
};

export const refreshProviders = ({ set, get }: Params) => {
  const refresh = ({ isFresh = false }: RefreshProvidersParams = {}): Promise<void> => {
    if (current !== null) {
      if (isFresh) {
        isRerunQueued = true;
      }
      return current;
    }
    if (recheckTimer !== null) {
      clearTimeout(recheckTimer);
      recheckTimer = null;
    }
    current = (async () => {
      do {
        const shouldForce = isFresh || isRerunQueued;
        isRerunQueued = false;
        await probeAll({ set, get, isFresh: shouldForce });
      } while (isRerunQueued);
      settleProviderAvailability({
        set,
        get,
        providerIds: get().providers.map((provider) => provider.id),
        nowMs: Date.now(),
      });
      if (recheckTimer === null && hasPendingSignedOut({ map: get().providerHealth })) {
        recheckTimer = setTimeout(() => {
          recheckTimer = null;
          void refresh().catch(() => undefined);
        }, RECHECK_DELAY_MS);
      }
    })().finally(() => {
      current = null;
      isRerunQueued = false;
    });
    return current;
  };
  return refresh;
};
