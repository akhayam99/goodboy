import { EmptyState } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../conceptIcons';
import type { IntegrationGlyphProvider } from '../IntegrationGlyph';

type Props = {
  readonly provider: IntegrationGlyphProvider;
  readonly title: string;
  readonly description: string;
};

export const RecordDetailEmptyState = ({ provider, title, description }: Props) => (
  <div className="flex flex-col items-start p-inset">
    <EmptyState
      bordered
      tone={CONCEPT_TONE[provider]}
      icon={CONCEPT_ICONS[provider]}
      title={title}
      description={description}
      size="page"
      headingLevel={2}
    />
  </div>
);
