import type { Project } from '@goodboy/types';
import { wordsOf } from '../../commands/resolve/wordsOf';
import type { InboxRecord } from '../../inbox/types';
import { isStemIn } from './isStemIn';

type Params = {
  readonly record: InboxRecord;
  readonly stems: ReadonlyArray<string>;
  readonly projects: ReadonlyArray<Project>;
};

export const isRecordOfProject = ({ record, stems, projects }: Params): boolean => {
  if (stems.length === 0) {
    return true;
  }
  const own = projects.filter(({ id }) => record.projectIds?.includes(id) === true);
  const slug = record.payload.provider === 'sentry' ? record.payload.issue.project?.slug : null;
  const places = [
    ...own.map(({ name }) => name),
    record.context,
    record.identifier,
    ...(slug === null || slug === undefined ? [] : [slug]),
  ];
  return places.some((place) => {
    const words = wordsOf({ text: place });
    return stems.every((stem) => isStemIn({ stem, words }));
  });
};
