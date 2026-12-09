import { PaneShell } from '@goodboy/ui';
import type { ReactNode } from 'react';
import type { ChangelogScreen } from '../../changelogScreens';
import type { ReleaseEntry } from '../../parseChangelog';
import { releaseMeta } from '../../releaseMeta';
import { ReleaseBody } from './ReleaseBody';

type Props = {
  readonly release: ReleaseEntry;
  readonly dateLabel: string | null;
  readonly installedVersion: string | null;
  readonly onOpenScreen?: (params: { readonly screen: ChangelogScreen }) => void;
  readonly action?: ReactNode;
};

export const ReleaseReader = ({
  release,
  dateLabel,
  installedVersion,
  onOpenScreen,
  action,
}: Props) => (
  <PaneShell
    page="release"
    scroll="body"
    title={`Goodboy ${release.version}`}
    meta={releaseMeta({ release, dateLabel, installedVersion })}
    actions={action}
  >
    <ReleaseBody
      release={release}
      dateLabel={dateLabel}
      installedVersion={installedVersion}
      isMetaShown={false}
      onOpenScreen={onOpenScreen}
    />
  </PaneShell>
);
