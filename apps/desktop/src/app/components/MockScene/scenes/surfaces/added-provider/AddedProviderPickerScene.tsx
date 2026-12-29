import { useEffect, useState } from 'react';
import type { ProviderId } from '@goodboy/types';
import { RoutingPicker } from '../../../../../../shared/components/RoutingPicker';
import type { PickedRoute } from '../../../../../../shared/components/RoutingPicker/PickedRoute';
import { seedAddedProviders } from './addedProviderSeed';

type Seeded = {
  readonly connected: ReadonlyArray<ProviderId>;
  readonly route: PickedRoute;
};

const BUILT_IN = ['anthropic', 'codex', 'cursor'] satisfies ReadonlyArray<ProviderId>;

const CLAUDE: PickedRoute = { provider: 'anthropic', model: 'claude-sonnet-5-6', effort: 'medium' };

const OPEN_EVENT = 'goodboy:mock-open-added-picker';

const seededRoute = (): Seeded => {
  const first = seedAddedProviders()[0];
  const model = first?.models[0];
  if (first === undefined || model === undefined) {
    return { connected: BUILT_IN, route: CLAUDE };
  }
  return {
    connected: [...BUILT_IN, 'custom'],
    route: { provider: 'custom', model: `custom-${first.id}/${model.id}`, effort: 'medium' },
  };
};

export const AddedProviderPickerScene = () => {
  const [seeded, setSeeded] = useState<Seeded | null>(null);
  const isSeeded = seeded !== null;
  useEffect(() => setSeeded(seededRoute()), []);
  useEffect(() => {
    if (!isSeeded) {
      return undefined;
    }
    const timer = window.setTimeout(() => window.dispatchEvent(new Event(OPEN_EVENT)), 150);
    return () => window.clearTimeout(timer);
  }, [isSeeded]);
  if (seeded === null) {
    return null;
  }
  return (
    <main className="min-h-screen bg-background p-8 text-foreground">
      <section className="flex w-96 max-w-full flex-col">
        <RoutingPicker
          connectedProviders={seeded.connected}
          provider={seeded.route.provider}
          model={seeded.route.model}
          effort={{ editable: true, value: seeded.route.effort }}
          disabled={false}
          ariaLabel="Agent routing"
          openEvent={OPEN_EVENT}
          onChange={(route) => setSeeded({ ...seeded, route })}
        />
      </section>
    </main>
  );
};
