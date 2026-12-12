import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { CustomSection } from '../CustomSection';
import { CustomProviderRow } from './CustomProviderRow';

export const CustomProviders = () => {
  const providers = useAppStore((state) => state.customProviders);
  if (providers.length === 0) {
    return null;
  }

  return (
    <CustomSection
      label={NAMES.customProviders}
      description="Any service that answers like the OpenAI API"
    >
      <ul className="flex flex-col gap-tight">
        {providers.map((provider) => (
          <CustomProviderRow key={provider.id} provider={provider} />
        ))}
      </ul>
    </CustomSection>
  );
};
