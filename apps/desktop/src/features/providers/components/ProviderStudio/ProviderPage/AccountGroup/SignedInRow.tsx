import { Chip } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../../../store/store';
import { useNow } from '../../../../../../shared/hooks/useNow';
import { ObjectActionVerb } from '../../../../../actions/ObjectActionVerb';
import { providerAccountChip } from '../../../../providerAccountChip';
import { ConnectionTest } from './ConnectionTest';
import type { AccountGroupProps } from './types';

const CLOCK_MS = 60_000;

export const SignedInRow = ({ info, planLabel, target }: AccountGroupProps) => {
  const nowMs = useNow(CLOCK_MS);
  const state = useAppStore(
    useShallow((store) => ({
      cliRequirements: store.cliRequirements,
      providerHealth: store.providerHealth,
      providerAvailability: store.providerAvailability,
    })),
  );
  const isTestFailed = useAppStore(
    (store) => store.providerConnectionTests[info.id]?.result?.isOk === false,
  );
  const chip = providerAccountChip({ provider: info, state, nowMs });
  const isSignInNeeded = chip?.isSignInNeeded === true || isTestFailed;

  return (
    <ConnectionTest info={info}>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-foreground">{info.identity ?? 'Connected'}</span>
        {planLabel === null ? null : (
          <span className="truncate text-meta text-muted-foreground">{`${planLabel} plan`}</span>
        )}
      </span>
      {chip === null || chip.tone === 'success' ? null : (
        <Chip kind="state" tone={chip.tone} label={chip.label} />
      )}
      {isSignInNeeded ? <ObjectActionVerb target={target} actionId="provider.reauth" /> : null}
    </ConnectionTest>
  );
};
