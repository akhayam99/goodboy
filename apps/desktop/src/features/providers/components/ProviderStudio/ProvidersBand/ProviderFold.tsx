import { useState, type ReactNode } from 'react';
import type { ProviderId } from '@goodboy/types';
import { Collapsible, ICON_SIZE } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../../shared/components/RoutingPicker/ProviderGlyph';
import { PROVIDER_LABEL } from '../../../providerLabel';

type Props = {
  readonly title: string;
  readonly note: string;
  readonly providers: ReadonlyArray<ProviderId>;
  readonly countLabel: string;
  readonly footer?: ReactNode;
};

export const ProviderFold = ({ title, note, providers, countLabel, footer }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <span className="flex min-w-0 items-center gap-tight text-meta">
          <span className="text-foreground">{title}</span>
          <span className="min-w-0 flex-1 truncate text-faint-foreground">{note}</span>
          <span className="shrink-0 text-faint-foreground">{countLabel}</span>
        </span>
      }
    >
      <div className="flex flex-col gap-tight">
        <ul aria-label={title} className="flex flex-col gap-tight">
          {providers.map((provider) => (
            <li key={provider} className="flex items-center gap-tight px-1 text-meta">
              <ProviderGlyph id={provider} size={ICON_SIZE.control} />
              <span className="text-foreground">{PROVIDER_LABEL[provider]}</span>
            </li>
          ))}
        </ul>
        {footer}
      </div>
    </Collapsible>
  );
};
