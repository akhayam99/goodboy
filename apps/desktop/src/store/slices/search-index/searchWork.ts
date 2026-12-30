import {
  excludeProjectFromSearch,
  includeProjectInSearch,
  purgeExcludedSearchDocs,
  readSearchIndexStatus,
  rebuildSearchIndex,
  runSearchBackfillStep,
  searchIndex,
} from '@goodboy/db';

export const SEARCH_WORK = {
  exclude: excludeProjectFromSearch,
  include: includeProjectInSearch,
  purgeExcluded: purgeExcludedSearchDocs,
  readStatus: readSearchIndexStatus,
  empty: rebuildSearchIndex,
  fillStep: runSearchBackfillStep,
  find: searchIndex,
};
