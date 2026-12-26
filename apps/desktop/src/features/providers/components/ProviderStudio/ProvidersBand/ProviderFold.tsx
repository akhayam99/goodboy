import type { ReactNode } from 'react';
import type { ProviderId } from '@goodboy/types';
import { ICON_SIZE } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../../shared/components/RoutingPicker/ProviderGlyph';
import { SettingsFold } from '../../../../../shared/components/SettingsFold';
import { PROVIDER_LABEL } from '../../../providerLabel';

type Props = {
  readonly title: string;
  readonly providers: ReadonlyArray<ProviderId>;
  readonly footer: ReactNode;
};

export const ProviderFold = ({ title, providers, footer }: Props) => (
  <SettingsFold label={title} note={String(providers.length)}>
    <ul aria-label={title} className="flex flex-col">
      {providers.map((provider) => (
        <li
          key={provider}
          className="flex h-7 items-center gap-tight text-ui text-muted-foreground"
        >
          <ProviderGlyph id={provider} size={ICON_SIZE.row} />
          {PROVIDER_LABEL[provider]}
        </li>
      ))}
    </ul>
    {footer}
  </SettingsFold>
);
