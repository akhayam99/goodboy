import { SessionAskScene } from '../../SessionAskScene';
import { U25_B_TERMINAL_DRAWER_SCENES } from '../../u25/b-terminal-drawer';
import { U28_RAIL_ORDER_BADGE_SCENES } from '../../u28/rail-order-badge';

export const U36_TOOL_HEADS_SCENES = {
  'u36-p18-tools-column': U28_RAIL_ORDER_BADGE_SCENES['session-tools-order'],
  'u36-p18-terminal-head': U25_B_TERMINAL_DRAWER_SCENES['terminal-drawer-session'],
  'u36-p18-ask-answer': () => <SessionAskScene state="answer" />,
};
