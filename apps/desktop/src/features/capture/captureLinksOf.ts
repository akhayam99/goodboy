import type { CalendarEvent, Project } from '@goodboy/types';

export type ResolvedLinks = Readonly<{
  meeting: CalendarEvent | null;
  repo: Project | null;
  isCallLink: boolean;
}>;

type Params = {
  readonly meetingWord: string | null;
  readonly repoWord: string | null;
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly projects: ReadonlyArray<Project>;
  readonly call: CalendarEvent | null;
  readonly isCallLinked: boolean;
};

type WordParams = {
  readonly word: string;
  readonly text: string;
};

const hasWord = ({ word, text }: WordParams): boolean =>
  word !== '' && text.toLowerCase().includes(word.toLowerCase());

export const captureLinksOf = ({
  meetingWord,
  repoWord,
  events,
  projects,
  call,
  isCallLinked,
}: Params): ResolvedLinks => {
  const named =
    meetingWord === null
      ? null
      : (events
          .filter(
            (event) =>
              event.status !== 'cancelled' &&
              !event.isAllDay &&
              !event.isBusyOnly &&
              hasWord({ word: meetingWord, text: event.title }),
          )
          .at(0) ?? null);
  const meeting = named ?? (isCallLinked ? call : null);
  const repo =
    repoWord === null
      ? null
      : (projects
          .filter(
            (project) =>
              project.kind === 'repo' &&
              project.disconnectedAt === undefined &&
              hasWord({ word: repoWord, text: project.name }),
          )
          .at(0) ?? null);
  return { meeting, repo, isCallLink: named === null && meeting !== null };
};
