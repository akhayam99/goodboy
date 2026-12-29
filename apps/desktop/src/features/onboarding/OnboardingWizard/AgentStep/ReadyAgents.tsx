import { useShallow } from 'zustand/react/shallow';
import { ICON_SIZE } from '@goodboy/ui';
import type { ProviderId } from '@goodboy/types';
import { PickRow } from '../../../../shared/components/PickRows/PickRow';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { useAppStore } from '../../../../store';
import { accountPlanOf } from '../../../../store/slices/providers/accountPlanOf';
import { PROVIDER_LABEL } from '../../../providers/providerLabel';
import { weekLeftOf } from '../../../providers/weekLeftOf';
import { accountLineOf } from '../accountLineOf';
import { computerWord } from '../../../../shared/platform/computerWord';

type PickParams = {
  readonly providerId: ProviderId;
};

type Props = {
  readonly ready: ReadonlyArray<ProviderId>;
  readonly onPick: (params: PickParams) => void;
};

export const ReadyAgents = ({ ready, onPick }: Props) => {
  const providers = useAppStore((state) => state.providers);
  const plans = useAppStore(
    useShallow((state) => ready.map((providerId) => accountPlanOf({ state, providerId }))),
  );
  const weeks = useAppStore(
    useShallow((state) =>
      ready.map((providerId) => weekLeftOf({ limits: state.providerLimits[providerId] })),
    ),
  );
  const reasons = useAppStore(
    useShallow((state) =>
      ready.map((providerId) => state.authResults?.[providerId]?.reason ?? null),
    ),
  );
  const items = ready
    .map((id, index) => ({
      id,
      label: PROVIDER_LABEL[id],
      detail:
        accountLineOf({
          identity: providers.find((provider) => provider.id === id)?.identity ?? null,
          plan: plans[index] ?? null,
          reason: reasons[index] ?? null,
        }) ?? `Ready on this ${computerWord()}`,
      week: weeks[index] ?? null,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return (
    <div data-demo-anchor="setup-agents" className="flex min-w-0 flex-col gap-0.5">
      {items.map((item) => (
        <PickRow
          key={item.id}
          icon={<ProviderGlyph id={item.id} size={ICON_SIZE.hero} />}
          title={item.label}
          detail={item.detail}
          end={item.week === null ? null : `${item.week}% of the week left`}
          onPick={() => onPick({ providerId: item.id })}
        />
      ))}
    </div>
  );
};
