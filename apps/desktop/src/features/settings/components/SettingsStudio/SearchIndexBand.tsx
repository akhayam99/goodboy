import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useEffect, useMemo, useState } from 'react';
import type { ProjectId } from '@goodboy/types';
import { Band, Button, Listbox } from '@goodboy/ui';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { formatBytes } from '../../../../shared/utils/formatBytes';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';
import { searchProgressLabel } from '../../../search/components/SearchMode/searchProgressLabel';
import { SettingRow } from './SettingRow';
import { computerWord } from '../../../../shared/platform/computerWord';

type SizeParams = {
  readonly status: { readonly bytes: number; readonly docs: number } | null;
  readonly hasLoadFailed: boolean;
};

const sizeLineOf = ({ status, hasLoadFailed }: SizeParams): string => {
  if (status === null) {
    return hasLoadFailed ? 'Not loaded' : 'Reading the index';
  }
  if (status.docs === 0) {
    return 'Empty, fills as you work';
  }
  return `${formatBytes({ bytes: status.bytes })} for ${status.docs.toLocaleString()} items`;
};

type ExcludedParams = {
  readonly next: ReadonlyArray<ProjectId>;
};

export const SearchIndexBand = () => {
  const status = useAppStore((state) => state.searchIndexStatus ?? null);
  const isRebuilding = useAppStore((state) => state.isSearchIndexRebuilding === true);
  const loadStatus = useAppStore((state) => state.loadSearchIndexStatus);
  const rebuild = useAppStore((state) => state.rebuildSearchIndex);
  const setExcluded = useAppStore((state) => state.setProjectSearchExcluded);
  const reportError = useAppStore((state) => state.reportError);
  const projects = useAppStore((state) => state.projects ?? EMPTY_ARRAY);
  const [hasLoadFailed, setHasLoadFailed] = useState(false);

  useEffect(() => {
    void loadStatus?.().then(
      () => setHasLoadFailed(false),
      () => setHasLoadFailed(true),
    );
  }, [loadStatus]);

  const options = useMemo(
    () =>
      projects
        .filter((project) => project.disconnectedAt == null)
        .map((project) => ({ value: project.id, label: project.name })),
    [projects],
  );
  const excluded = status?.excludedProjectIds ?? [];
  const progress = searchProgressLabel({ status });
  const size = sizeLineOf({ status, hasLoadFailed });

  const changeExcluded = async ({ next }: ExcludedParams) => {
    const added = next.filter((id) => !excluded.includes(id));
    const removed = excluded.filter((id) => !next.includes(id));
    try {
      for (const projectId of added) {
        await setExcluded({ projectId, isExcluded: true });
      }
      for (const projectId of removed) {
        await setExcluded({ projectId, isExcluded: false });
      }
    } catch (error) {
      void reportError({
        recovery: CHECK_STATE,
        title: "Couldn't change what search leaves out",
        error,
      });
    }
  };

  const startRebuild = async () => {
    try {
      await rebuild();
    } catch (error) {
      void reportError({
        recovery: CHECK_STATE,
        title: "Couldn't rebuild the search index",
        error,
      });
    }
  };

  return (
    <Band
      inset="content"
      label="Search"
      hint={`What ${shortcutGlyphs('search.open')} finds.`}
      headingLevel={2}
    >
      <div className="flex flex-col">
        <SettingRow
          label="Index"
          rowKey="search-index"
          isPageWide
          help={progress ?? `Kept up to date as you work. Never leaves this ${computerWord()}.`}
        >
          <span className="text-meta text-muted-foreground">{size}</span>
        </SettingRow>
        <SettingRow
          label="Rebuild the index"
          rowKey="search-rebuild"
          isPageWide
          help="Empties it and fills it again while the app is idle."
        >
          <Button
            size="sm"
            variant="secondary"
            isBusy={isRebuilding}
            busyLabel="Rebuilding"
            onClick={() => void startRebuild()}
          >
            Rebuild
          </Button>
        </SettingRow>
        <SettingRow
          label={NAMES.skipFolders}
          rowKey="search-leave-out"
          isPageWide
          help="Their sessions and branches stay out of search."
          isChanged={excluded.length > 0}
          onReset={() => void changeExcluded({ next: [] })}
        >
          <Listbox
            multiple
            size="sm"
            searchable
            noun="folder"
            placeholder="No folder"
            ariaLabel={NAMES.skipFolders}
            options={options}
            value={excluded}
            onChange={(values) => void changeExcluded({ next: values as ReadonlyArray<ProjectId> })}
          />
        </SettingRow>
      </div>
    </Band>
  );
};
