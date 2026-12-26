import { InlineMarkdown } from '@goodboy/ui';
import type { ChangelogFeature } from '../../../parseChangelog';
import type { ChangelogScreen } from '../../../changelogScreens';
import { ReleaseImage } from '../../ReleaseImage';
import { OpenScreenLink } from '../OpenScreenLink';

const HEADING_TAG = {
  2: 'h2',
  3: 'h3',
} as const satisfies Record<2 | 3, 'h2' | 'h3'>;

type OpenScreenParams = {
  readonly screen: ChangelogScreen;
};

type Props = {
  readonly version: string;
  readonly feature: ChangelogFeature;
  readonly headingLevel: 2 | 3;
  readonly hasBefore: boolean;
  readonly onOpenScreen?: (params: OpenScreenParams) => void;
};

export const FeatureBlock = ({
  version,
  feature,
  headingLevel,
  hasBefore,
  onOpenScreen,
}: Props) => {
  const Heading = HEADING_TAG[headingLevel];
  return (
    <div className="flex flex-col gap-tight">
      <Heading className="text-ui text-foreground">{feature.title}</Heading>
      {feature.paragraphs.map((paragraph, index) => (
        <p key={index} className="text-prose text-foreground">
          <InlineMarkdown text={paragraph} />
        </p>
      ))}
      {feature.image !== null ? (
        <ReleaseImage
          version={version}
          image={feature.image}
          pinnedTheme={feature.theme}
          hasBefore={hasBefore}
          alt={feature.title}
        />
      ) : null}
      <OpenScreenLink screen={feature.screen} onOpenScreen={onOpenScreen} />
    </div>
  );
};
