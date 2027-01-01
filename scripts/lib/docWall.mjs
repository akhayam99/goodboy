import { isAgentPage } from './docKinds.mjs';
import { readPages } from './docPages.mjs';

export const ONE_ANSWER = 25_000;
export const AGENTS_WALL = 14_000;
export const WORTH_A_LOOK = 14_000;

export const PAGES_OVER_THE_WALL = [
  'AGENTS.md',
  'CONVENTIONS.md',
  'DESIGN.md',
  'docs/README.md',
  'docs/architecture.md',
  'docs/architecture/meeting-recorder.md',
  'docs/architecture/voice-commands.md',
  'docs/auto.md',
  'docs/auto/blocks.md',
  'docs/auto/chat.md',
  'docs/auto/permissions.md',
  'docs/auto/roles.md',
  'docs/browser/doors.md',
  'docs/browser/host.md',
  'docs/browser/pane.md',
  'docs/companion.md',
  'docs/event-bus.md',
  'docs/file-system.md',
  'docs/hosts.md',
  'docs/mock-screenshots.md',
  'docs/mounts.md',
  'docs/navigation/context-menus.md',
  'docs/navigation/dock-grid.md',
  'docs/navigation/session-rail.md',
  'docs/navigation/shell.md',
  'docs/providers/cli-flags.md',
  'docs/query-bridge.md',
  'docs/ratchets.md',
  'docs/styling.md',
  'docs/testing.md',
  'docs/traps.md',
  'packages/ui/DESIGN-SYSTEM.md',
  'packages/ui/design/controls.md',
  'packages/ui/design/feedback.md',
  'packages/ui/design/layout.md',
  'packages/ui/design/rail-and-work.md',
  'website/README.md',
];

const wallOf = ({ path }) => (path === 'AGENTS.md' ? AGENTS_WALL : ONE_ANSWER);

const agentPagesOf = ({ root }) =>
  new Map([...readPages({ root })].filter(([path]) => isAgentPage({ path })));

export const longDocLines = ({ root, listed = [] }) => {
  const pages = agentPagesOf({ root });
  const isOver = ({ path }) => (pages.get(path)?.length ?? 0) > wallOf({ path });
  return [
    ...[...pages]
      .filter(([path]) => isOver({ path }) && !listed.includes(path))
      .map(
        ([path, { length }]) =>
          `  - ${path}: ${length} characters, over ${wallOf({ path })}. An agent reads it in one answer, which is cut past 30,000: shorten it or move a section to a page of its own`,
      ),
    ...listed
      .filter((path) => !isOver({ path }))
      .map(
        (path) =>
          `  - ${path}: under the wall or gone, take its name out of PAGES_OVER_THE_WALL in scripts/lib/docWall.mjs`,
      ),
  ];
};

export const reportLines = ({ root }) =>
  [...agentPagesOf({ root })]
    .filter(([, { length }]) => length > WORTH_A_LOOK)
    .sort(([, left], [, right]) => right.length - left.length)
    .map(([path, { length }]) => `${length} ${path}`);
