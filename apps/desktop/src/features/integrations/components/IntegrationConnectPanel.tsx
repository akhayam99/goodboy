import type { ReactNode } from 'react';
import {
  IntegrationGlyph,
  type IntegrationGlyphProvider,
} from '../../../shared/components/IntegrationGlyph';
import { integrationLabel } from '../../../shared/utils/integrationLabel';
import { ICON_SIZE } from '@goodboy/ui';

type Props = {
  readonly provider: IntegrationGlyphProvider;
  readonly description: string;
  readonly children: ReactNode;
  readonly headingLevel?: 2 | 3;
};

const HEADING_TAG = { 2: 'h2', 3: 'h3' } as const;

export const IntegrationConnectPanel = ({
  provider,
  description,
  children,
  headingLevel,
}: Props) => {
  const Heading = headingLevel == null ? 'p' : HEADING_TAG[headingLevel];
  return (
    <section className="m-auto flex w-full min-w-0 max-w-md flex-col gap-default rounded-lg border border-border-soft bg-elevated p-default">
      <div className="flex items-center gap-tight">
        <IntegrationGlyph provider={provider} size={ICON_SIZE.hero} />
        <Heading className="text-heading text-foreground">
          Connect {integrationLabel({ provider })}
        </Heading>
      </div>
      <p className="text-meta text-muted-foreground">{description}</p>
      {children}
    </section>
  );
};
