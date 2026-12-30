import { isProviderId } from '@goodboy/types/helpers';
import { CONCEPT_ICONS } from '../../shared/components/conceptIcons';
import { integrationLabel } from '../../shared/utils/integrationLabel';
import { NAMES, formerNamesOf } from '../../shared/utils/names';
import { TOOL_ORDER } from '../integrations/toolOrder';
import type { PaletteEntry } from '../palette/types';
import { orderProviders } from '../providers/orderProviders';
import { PROVIDER_LABEL } from '../providers/providerLabel';
import type { ProviderDisplayInfo } from '../providers/providers';
import { ACCOUNT_WORDS } from '../../shared/navigation/accountWords';
import { openConnection } from './openConnection';
import { toolSettingDetail } from './toolSettingDetail';
import { toolSettingWords } from './toolSettingWords';

type Params = {
  readonly providers: ReadonlyArray<Pick<ProviderDisplayInfo, 'id'>>;
  readonly hasWorkspace: boolean;
};

export const connectionPaletteEntries = ({
  providers,
  hasWorkspace,
}: Params): ReadonlyArray<PaletteEntry> => {
  const providerEntries = orderProviders({ providers })
    .map((provider) => provider.id)
    .filter(isProviderId)
    .map((provider): PaletteEntry => ({
      key: `connection:provider:${provider}`,
      label: PROVIDER_LABEL[provider],
      kind: 'page',
      group: 'action',
      icon: CONCEPT_ICONS.providers,
      tag: 'Provider',
      secondary: [
        NAMES.providers,
        NAMES.accounts,
        ...formerNamesOf(NAMES.accounts),
        ...ACCOUNT_WORDS,
      ],
      run: () => openConnection({ focus: { kind: 'provider', provider } }),
    }));
  if (!hasWorkspace) {
    return providerEntries;
  }
  const toolEntries = TOOL_ORDER.map((tool): PaletteEntry => {
    const detail = toolSettingDetail({ tool });
    return {
      key: `connection:tool:${tool}`,
      label: integrationLabel({ provider: tool }),
      kind: 'page',
      group: 'action',
      icon: CONCEPT_ICONS[tool],
      tag: 'Integration',
      ...(detail !== null && { detail }),
      secondary: [
        NAMES.integrations,
        NAMES.accounts,
        ...formerNamesOf(NAMES.accounts),
        ...ACCOUNT_WORDS,
        ...toolSettingWords({ tool }),
      ],
      run: () => openConnection({ focus: { kind: 'tool', tool } }),
    };
  });
  return [...providerEntries, ...toolEntries];
};
