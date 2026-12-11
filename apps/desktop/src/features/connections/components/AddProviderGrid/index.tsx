import { useState } from 'react';
import type { ProviderId } from '@goodboy/types';
import { SectionHeader } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { addTilesOf, type AddTileParams } from '../../model/addTilesOf';
import { providerSetupVerb } from '../../model/providerSetupVerb';
import { openConnection } from '../../openConnection';
import { AddGroup } from './AddGroup';

type Props = {
  readonly setup: ReadonlyArray<ProviderId>;
};

export const AddProviderGrid = ({ setup }: Props) => {
  const providers = useAppStore((state) => state.providers);
  const acpAgents = useAppStore((state) => state.acpAgents);
  const customProviders = useAppStore((state) => state.customProviders);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const groups = addTilesOf({
    setup: setup.flatMap((id) => {
      const provider = providers.find((candidate) => candidate.id === id);
      return provider === undefined || providerSetupVerb({ provider }) === null
        ? []
        : [{ id, label: provider.label }];
    }),
    acpAgents,
    customProviders,
  }).filter((group) => group.tiles.length > 0);

  const add = ({ tile }: AddTileParams) => {
    if (tile.kind !== 'provider') {
      setOpenKey(tile.key);
      return;
    }
    const provider = providers.find((candidate) => candidate.id === tile.id);
    openConnection({
      focus: {
        kind: 'provider',
        provider: tile.id,
        action: provider?.connection === 'missing' ? 'install' : 'login',
      },
    });
  };

  return (
    <section aria-label="Add a provider" className="flex flex-col gap-section">
      <SectionHeader label="Add a provider" headingLevel={2} />
      {groups.map((group) => (
        <AddGroup
          key={group.domain}
          group={group}
          openKey={openKey}
          onAdd={add}
          onDone={() => setOpenKey(null)}
        />
      ))}
    </section>
  );
};
