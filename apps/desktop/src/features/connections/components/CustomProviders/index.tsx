import { useState } from 'react';
import { EmptyLine } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { CustomSection } from '../CustomSection';
import { AddCustomProviderForm } from './AddCustomProviderForm';
import { CustomProviderRow } from './CustomProviderRow';

export const CustomProviders = () => {
  const providers = useAppStore((state) => state.customProviders);
  const isLoaded = useAppStore((state) => state.isCustomProvidersLoaded);
  const [isAdding, setIsAdding] = useState(false);

  return (
    <CustomSection
      label={NAMES.customProviders}
      description="Any service that answers like the OpenAI API"
      addLabel="Add a provider"
      isAddHidden={isAdding}
      onAdd={() => setIsAdding(true)}
    >
      {providers.length > 0 ? (
        <ul className="flex flex-col gap-tight">
          {providers.map((provider) => (
            <CustomProviderRow key={provider.id} provider={provider} />
          ))}
        </ul>
      ) : null}
      {isLoaded && providers.length === 0 && !isAdding ? (
        <EmptyLine>No provider of your own yet</EmptyLine>
      ) : null}
      {isAdding ? <AddCustomProviderForm onDone={() => setIsAdding(false)} /> : null}
    </CustomSection>
  );
};
