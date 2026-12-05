import { useState } from 'react';
import { Button, EmptyLine, SectionHeader } from '@goodboy/ui';
import { Plus } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';
import { AddCustomProviderForm } from './AddCustomProviderForm';
import { CustomProviderRow } from './CustomProviderRow';

export const CustomProviders = () => {
  const providers = useAppStore((state) => state.customProviders);
  const isLoaded = useAppStore((state) => state.isCustomProvidersLoaded);
  const [isAdding, setIsAdding] = useState(false);

  return (
    <section aria-label="Your providers" className="flex flex-col gap-3">
      <SectionHeader
        label="Your providers"
        headingLevel={2}
        meta={
          <span className="text-meta text-faint-foreground">
            Any service that answers like the OpenAI API
          </span>
        }
        action={
          isAdding ? null : (
            <Button size="sm" variant="quiet" onClick={() => setIsAdding(true)}>
              <Plus aria-hidden />
              Add a provider
            </Button>
          )
        }
      />
      {providers.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {providers.map((provider) => (
            <CustomProviderRow key={provider.id} provider={provider} />
          ))}
        </ul>
      ) : null}
      {isLoaded && providers.length === 0 && !isAdding ? (
        <EmptyLine>No provider of your own yet</EmptyLine>
      ) : null}
      {isAdding ? <AddCustomProviderForm onDone={() => setIsAdding(false)} /> : null}
    </section>
  );
};
