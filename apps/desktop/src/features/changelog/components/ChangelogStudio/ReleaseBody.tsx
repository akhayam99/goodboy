import { Eyebrow, Markdown, Notice } from '@goodboy/ui';
import { releaseMeta } from '../../releaseMeta';
import type { ChangelogScreen } from '../../changelogScreens';
import type { ReleaseEntry } from '../../parseChangelog';
import { FeatureBlock } from './FeatureBlock';
import { FixRow } from './FixRow';

type Props = {
  readonly release: ReleaseEntry;
  readonly dateLabel: string | null;
  readonly installedVersion: string | null;
  readonly featureHeadingLevel?: 2 | 3;
  readonly isMetaShown?: boolean;
  readonly onOpenScreen?: (params: { readonly screen: ChangelogScreen }) => void;
};

export const ReleaseBody = ({
  release,
  dateLabel,
  installedVersion,
  featureHeadingLevel = 2,
  isMetaShown = true,
  onOpenScreen,
}: Props) => {
  const metaLine = releaseMeta({ release, dateLabel, installedVersion });

  return (
    <div className="flex flex-col gap-section">
      {isMetaShown && metaLine !== '' ? (
        <span className="text-meta text-muted-foreground">{metaLine}</span>
      ) : null}
      {release.shape === 'v2' && release.lead !== null ? (
        <p className="text-prose text-foreground">{release.lead}</p>
      ) : null}
      {release.shape === 'v2' && release.oneWayFrom !== null ? (
        <Notice
          tone="warning"
          placement="inline"
          title="This version changes your data"
          body={`To go back to ${release.oneWayFrom}, restore the backup.`}
        />
      ) : null}
      {release.shape === 'v2' && release.sections.new.length > 0 ? (
        <div className="flex flex-col gap-default">
          <Eyebrow label="New" />
          {release.sections.new.map((feature) => (
            <FeatureBlock
              key={feature.title}
              version={release.version}
              feature={feature}
              headingLevel={featureHeadingLevel}
              hasBefore={false}
              onOpenScreen={onOpenScreen}
            />
          ))}
        </div>
      ) : null}
      {release.shape === 'v2' && release.sections.improved.length > 0 ? (
        <div className="flex flex-col gap-default">
          <Eyebrow label="Improved" />
          {release.sections.improved.map((feature) => (
            <FeatureBlock
              key={feature.title}
              version={release.version}
              feature={feature}
              headingLevel={featureHeadingLevel}
              hasBefore={true}
              onOpenScreen={onOpenScreen}
            />
          ))}
        </div>
      ) : null}
      {release.shape === 'v2' && release.sections.fixed.length > 0 ? (
        <div className="flex flex-col gap-tight">
          <Eyebrow label="Fixed" />
          {release.sections.fixed.map((fix, index) => (
            <FixRow key={index} fix={fix} />
          ))}
        </div>
      ) : null}
      {release.shape === 'markdown' && release.markdown !== null ? (
        <Markdown text={release.markdown} />
      ) : null}
    </div>
  );
};
