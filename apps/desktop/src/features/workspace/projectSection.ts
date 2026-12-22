import { brandId, type ProjectId } from '@goodboy/types';

const PROJECT_SECTION_PREFIX = 'project:';

type ProjectParams = {
  readonly projectId: ProjectId;
};

type SectionParams = {
  readonly section?: string | null;
};

export const projectSectionOf = ({ projectId }: ProjectParams): string =>
  `${PROJECT_SECTION_PREFIX}${projectId}`;

export const projectIdOfSection = ({ section }: SectionParams): ProjectId | null => {
  if (section == null || !section.startsWith(PROJECT_SECTION_PREFIX)) {
    return null;
  }
  const value = section.slice(PROJECT_SECTION_PREFIX.length);
  return value === '' ? null : brandId<ProjectId>({ value });
};
