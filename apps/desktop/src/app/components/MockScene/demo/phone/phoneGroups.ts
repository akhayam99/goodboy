import {
  GitPullRequest,
  Network,
  Plug,
  Send,
  SquareTerminal,
  type IconGlyph,
} from '@goodboy/ui/icons';
import { DEMO_GROUPS } from '../demoGroups';

type GroupId = keyof typeof DEMO_GROUPS;

const GROUP_ICON = {
  setup: Plug,
  bring: Send,
  direction: SquareTerminal,
  guide: Network,
  ship: GitPullRequest,
} as const satisfies Readonly<Record<GroupId, IconGlyph>>;

export const PHONE_GROUPS = Object.values(DEMO_GROUPS).map((group) => ({
  title: group.title,
  line: group.line,
  icon: GROUP_ICON[group.id],
}));
