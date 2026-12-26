import { StandingScene } from './StandingScene';

export const STANDING_SCENES = {
  'overview-standing-full': () => <StandingScene state="full" />,
  'overview-standing-fresh': () => <StandingScene state="fresh" />,
  'overview-standing-finished': () => <StandingScene state="finished" />,
  'overview-standing-state-line': () => <StandingScene state="state-line" />,
  'overview-standing-no-goal': () => <StandingScene state="no-goal" />,
};
