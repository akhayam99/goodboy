import type { LookResult, LookSource } from './threadLookTypes';

type Looked = {
  readonly results: ReadonlyArray<LookResult>;
  readonly sources: ReadonlyArray<LookSource>;
};

export const withoutMeetings = ({ results, sources }: Looked): Looked => {
  const keys = new Set(
    results
      .filter(({ isMeeting }) => isMeeting)
      .flatMap((result) => result.sources.map(({ key }) => key)),
  );
  return {
    results: results.filter(({ isMeeting }) => !isMeeting),
    sources: sources.map((source) =>
      keys.has(source.key) ? { ...source, read: 'none', place: null } : source,
    ),
  };
};
