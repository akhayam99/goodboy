import { useEffect, useRef, useState } from 'react';
import type { ProviderId } from '@goodboy/types';
import { Button, Eyebrow } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { useAppStore } from '../../../../store';
import { openProviderConnect } from '../../../providers/openProviderConnect';
import { addTilesOf, type AddDomain, type AddTileParams } from '../../model/addTilesOf';
import { providerSetupVerb } from '../../model/providerSetupVerb';
import { AddGroup } from './AddGroup';
import { computerWord } from '../../../../shared/platform/computerWord';

type Props = {
  readonly setup: ReadonlyArray<ProviderId>;
};

type Opening = {
  readonly key: string;
};

type FocusTarget = {
  readonly domain: AddDomain;
};

type FinishParams = AddTileParams &
  FocusTarget & {
    readonly opening: Opening | null;
  };

export const AddProviderGrid = ({ setup }: Props) => {
  const providers = useAppStore((state) => state.providers);
  const acpAgents = useAppStore((state) => state.acpAgents);
  const customProviders = useAppStore((state) => state.customProviders);
  const [openDomain, setOpenDomain] = useState<AddDomain | null>(null);
  const [opening, setOpening] = useState<Opening | null>(null);
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null);
  const openingRef = useRef(opening);
  openingRef.current = opening;
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (focusTarget === null || section === null) {
      return;
    }
    const own = section.querySelector<HTMLButtonElement>(
      `[data-add-group="${focusTarget.domain}"] button`,
    );
    const next = own ?? section.querySelector<HTMLButtonElement>('[data-add-group] button');
    next?.focus();
  }, [focusTarget]);

  const waiting = setup.flatMap((id) => {
    const provider = providers.find((candidate) => candidate.id === id);
    const verb = provider === undefined ? null : providerSetupVerb({ provider });
    return provider === undefined || verb === null ? [] : [{ id, label: provider.label, verb }];
  });
  const found = waiting.filter((provider) => provider.verb === 'Sign in');
  const groups = addTilesOf({
    setup: waiting.filter((provider) => provider.verb !== 'Sign in'),
    acpAgents,
    customProviders,
  }).filter((group) => group.tiles.length > 0);

  const add = ({ tile }: AddTileParams) => {
    if (tile.kind !== 'provider') {
      setOpening({ key: tile.key });
      return;
    }
    openProviderConnect({
      providerId: tile.id,
      connection: providers.find((candidate) => candidate.id === tile.id)?.connection ?? 'missing',
    });
  };

  const finish = ({ tile, domain, opening: finished }: FinishParams) => {
    if (openingRef.current !== finished) {
      return;
    }
    setOpening(null);
    const active = document.activeElement;
    const isInSetup = active?.closest(`[data-add-setup="${tile.key}"]`) != null;
    if (active === null || active === document.body || isInSetup) {
      setFocusTarget({ domain });
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Add an agent"
      className="flex min-w-0 flex-col gap-tight rounded-frame bg-subtle p-default"
    >
      {found.length === 0 ? null : (
        <div
          role="group"
          aria-label={`Found on this ${computerWord()}`}
          className="flex min-w-0 flex-col gap-tight"
        >
          <Eyebrow label={`Found on this ${computerWord()}`} />
          {found.map((provider) => (
            <div key={provider.id} className="flex min-h-9 min-w-0 items-center gap-tight px-2">
              <ProviderGlyph id={provider.id} />
              <span className="shrink-0 text-ui text-foreground">{provider.label}</span>
              <span className="min-w-0 flex-1 truncate text-meta text-faint-foreground">
                Installed, not signed in
              </span>
              <Button
                size="sm"
                variant="secondary"
                aria-label={`Sign in to ${provider.label}`}
                onClick={() =>
                  openProviderConnect({
                    providerId: provider.id,
                    connection: 'installed_disconnected',
                  })
                }
              >
                Sign in
              </Button>
            </div>
          ))}
        </div>
      )}
      <Eyebrow label={found.length === 0 ? 'Pick one' : 'Or pick one'} />
      <div className="flex min-w-0 flex-col">
        {groups.map((group) => (
          <AddGroup
            key={group.domain}
            group={group}
            isOpen={openDomain === group.domain}
            openKey={opening?.key ?? null}
            onToggle={() => setOpenDomain(openDomain === group.domain ? null : group.domain)}
            onAdd={add}
            onDone={({ tile }) => finish({ tile, domain: group.domain, opening })}
          />
        ))}
      </div>
    </section>
  );
};
