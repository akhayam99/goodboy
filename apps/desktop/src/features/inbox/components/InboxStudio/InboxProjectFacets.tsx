import { FacetRow, FacetSection, FOCUS_RING, cn } from '@goodboy/ui';
import { useState } from 'react';
import type { Project } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../shared/utils/names';
import type { InboxFacetCounts, InboxFilters } from '../../kindFilter';

type Props = {
  readonly projects: ReadonlyArray<Project>;
  readonly filters: InboxFilters;
  readonly counts: InboxFacetCounts;
  readonly note: string | null;
  readonly onFiltersChange: (filters: InboxFilters) => void;
};

type FolderLabelParams = {
  readonly project: Project;
  readonly counts: InboxFacetCounts;
};

const plainFolderLabelOf = ({ project, counts }: FolderLabelParams): string => {
  const count = counts.project(project.id);
  return count > 0 ? `${project.name}, plain folder, ${count}` : `${project.name}, plain folder`;
};

export const InboxProjectFacets = ({ projects, filters, counts, note, onFiltersChange }: Props) => {
  const [isShowingEmpty, setIsShowingEmpty] = useState(false);
  const isVisible = (project: Project) =>
    counts.project(project.id) > 0 || filters.project === project.id;
  const hiddenCount = projects.filter((project) => !isVisible(project)).length;
  const shown = isShowingEmpty ? projects : projects.filter(isVisible);

  return (
    <FacetSection label={NAMES.projects}>
      {shown.map((project) => (
        <FacetRow
          key={project.id}
          icon={project.kind === 'repo' ? CONCEPT_ICONS.projectRepo : CONCEPT_ICONS.projectFolder}
          label={project.name}
          ariaLabel={project.kind === 'repo' ? undefined : plainFolderLabelOf({ project, counts })}
          count={counts.project(project.id)}
          isSelected={filters.project === project.id}
          onClick={() =>
            onFiltersChange({
              ...filters,
              project: filters.project === project.id ? null : project.id,
            })
          }
        />
      ))}
      {hiddenCount > 0 ? (
        <button
          type="button"
          aria-expanded={isShowingEmpty}
          onClick={() => setIsShowingEmpty((current) => !current)}
          className={cn(
            'self-start rounded-full px-2 py-1 text-meta text-faint-foreground hover:bg-hover hover:text-muted-foreground',
            FOCUS_RING,
          )}
        >
          {isShowingEmpty ? 'Hide empty' : `Show ${hiddenCount} empty`}
        </button>
      ) : null}
      {note === null ? null : <p className="px-2 py-1 text-meta text-faint-foreground">{note}</p>}
    </FacetSection>
  );
};
