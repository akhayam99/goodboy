import { StandingScene } from './StandingScene';

export const STANDING_SCENES = {
  'overview-standing-full': () => <StandingScene state="full" />,
  'overview-standing-fresh': () => <StandingScene state="fresh" />,
  'overview-standing-finished': () => <StandingScene state="finished" />,
  'overview-standing-state-line': () => <StandingScene state="state-line" />,
  'context-page-full': () => <StandingScene state="full" isContextShown />,
  'context-page-fresh': () => <StandingScene state="fresh" isContextShown />,
  'context-page-finished': () => <StandingScene state="finished" isContextShown />,
  'context-page-no-room': () => <StandingScene state="full" isContextShown isRoomFull />,
  'overview-standing-no-goal': () => <StandingScene state="no-goal" />,
};
