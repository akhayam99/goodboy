import { DoorClosedLocked, Milestone, type IconGlyph } from '@goodboy/ui/icons';
import { ICON_SIZE, SelectableRow, Tooltip, cn, tintClasses } from '@goodboy/ui';

import { isInstalledRelease } from '../../isInstalledRelease';
import { isNewerRelease } from '../../isNewerRelease';
import { releaseKindOf } from '../../releaseKind';
import type { ReleaseEntry } from '../../parseChangelog';
import { releaseSummary } from '../../releaseSummary';

type OneWayMark = {
  readonly icon: IconGlyph;
  readonly label: string;
};

const ONE_WAY_MARK = {
  minor: {
    icon: DoorClosedLocked,
    label: 'Changes your data. To go back, restore the backup.',
  },
  major: {
    icon: Milestone,
    label: 'Major release. To go back, restore the backup.',
  },
} as const satisfies Record<'minor' | 'major', OneWayMark>;

const oneWayMarkFor = ({ release }: { readonly release: ReleaseEntry }): OneWayMark | null => {
  if (release.shape !== 'v2' || release.oneWayFrom === null) {
    return null;
  }
  const kind = releaseKindOf({ version: release.version });
  if (kind === 'patch') {
    return null;
  }
  return ONE_WAY_MARK[kind];
};

type Props = {
  readonly release: ReleaseEntry;
  readonly dateLabel: string | null;
  readonly isActive: boolean;
  readonly installedVersion: string | null;
  readonly onSelect: (version: string) => void;
};

export const ReleaseRow = ({ release, dateLabel, isActive, installedVersion, onSelect }: Props) => {
  const isInstalled = isInstalledRelease({ tag: release.version, installed: installedVersion });
  const isAvailable = isNewerRelease({ tag: release.version, installed: installedVersion });
  const oneWayMark = oneWayMarkFor({ release });
  const meta = [dateLabel, isAvailable ? 'In the update' : null]
    .filter((part): part is string => part !== null)
    .join(' · ');
  return (
    <SelectableRow
      selected={isActive}
      ariaCurrent={isActive}
      onClick={() => onSelect(release.version)}
      className="flex-col items-stretch gap-tight px-3 py-2"
    >
      <div className="flex items-center gap-tight">
        <span className="shrink-0 text-ui">{release.version}</span>
        <span className="min-w-0 flex-1 truncate text-meta text-muted-foreground">{meta}</span>
        {isInstalled ? (
          <span
            role="img"
            aria-label="Installed"
            className={cn('size-2 shrink-0 rounded-full', tintClasses('primary').dot)}
          />
        ) : null}
        {oneWayMark !== null ? (
          <Tooltip content={oneWayMark.label}>
            <span
              role="img"
              aria-label={oneWayMark.label}
              className="shrink-0 text-faint-foreground"
            >
              <oneWayMark.icon size={ICON_SIZE.row} aria-hidden />
            </span>
          </Tooltip>
        ) : null}
      </div>
      {isActive ? (
        <span className="truncate text-meta text-muted-foreground">
          {releaseSummary({ release })}
        </span>
      ) : null}
    </SelectableRow>
  );
};
