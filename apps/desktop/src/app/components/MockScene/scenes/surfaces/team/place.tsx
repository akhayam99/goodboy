import { TeamScene } from './TeamScene';

export const TEAM_PLACE_SCENES = {
  'team-connect': () => <TeamScene variant="connect" />,
  'team-channels-none': () => <TeamScene variant="channels-none" />,
  'team-channels-one': () => <TeamScene variant="channels-one" />,
  'team-home': () => <TeamScene variant="home" />,
  'team-fifty': () => <TeamScene variant="fifty" />,
  'team-all-read': () => <TeamScene variant="all-read" />,
  'team-long': () => <TeamScene variant="long" />,
  'team-robots': () => <TeamScene variant="robots" />,
  'team-key': () => <TeamScene variant="key" />,
  'team-away': () => <TeamScene variant="away" />,
  'team-channel-failed': () => <TeamScene variant="channel-failed" />,
  'team-first-look': () => <TeamScene variant="first-look" />,
  'team-reading': () => <TeamScene variant="reading" />,
  'team-thread': () => <TeamScene variant="thread" />,
  'team-thread-long': () => <TeamScene variant="thread-long" />,
  'team-reply': () => <TeamScene variant="reply" />,
  'team-refused': () => <TeamScene variant="refused" />,
  'team-unsure': () => <TeamScene variant="unsure" />,
  'team-search': () => <TeamScene variant="search" />,
  'team-moved-note': () => <TeamScene variant="moved-note" />,
};
