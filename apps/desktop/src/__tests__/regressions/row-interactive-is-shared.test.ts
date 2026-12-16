// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');
const CHANGE_TREE = 'apps/desktop/src/features/diff/components/ChangeTree';

const SHARED_STYLE_ROWS: ReadonlyArray<string> = [
  'apps/desktop/src/app/components/AppTopBar/NowChip/NeedsYouSessionRow.tsx',
  'apps/desktop/src/features/onboarding/SetupChecklist/StepRow.tsx',
  'apps/desktop/src/features/resolve/components/FixCommentsDrawer/FixCommentRow.tsx',
  'apps/desktop/src/features/workflows/components/WorkflowStudio/WorkflowList/WorkflowListRow.tsx',
  'apps/desktop/src/shared/components/Conversation/ResolvedThreadRow.tsx',
  'apps/desktop/src/shared/components/ProjectLinkList/ProjectLinkCompactRow.tsx',
  'packages/ui/src/components/InteractiveRow.tsx',
  'packages/ui/src/components/SelectableRow.tsx',
  `${CHANGE_TREE}/FileRow.tsx`,
  `${CHANGE_TREE}/FolderRow.tsx`,
];

const SPINE_ROWS: ReadonlyArray<string> = [
  'apps/desktop/src/features/session/central/activity/ActivitySpine.tsx',
  'apps/desktop/src/features/session/central/activity/ActivityRunHead.tsx',
  'apps/desktop/src/features/session/central/activity/ActivityEventRow.tsx',
  'apps/desktop/src/features/session/central/activity/ActivityFactRow.tsx',
  'apps/desktop/src/features/session/central/activity/ActivityVerb.tsx',
  'packages/ui/src/components/RunSpine/SpineRow.tsx',
  'packages/ui/src/components/RunSpine/SpineRunHead.tsx',
  'packages/ui/src/components/RunSpine/SpineEventRow.tsx',
  'packages/ui/src/components/RunSpine/SpineFactRow.tsx',
];

const SPINE_INTERACTIVE_ROWS: ReadonlyArray<string> = [
  'packages/ui/src/components/RunSpine/SpineRunHead.tsx',
];

const OWN_HOVER_LAYER = /hover:bg-hover/;
const OWN_FOCUS_RING = /focus-visible:ring-2/;
const SHARED_STYLE = /ROW_INTERACTIVE|ROW_HOVER/;

const sourceOf = ({ path }: { readonly path: string }): string =>
  readFileSync(join(REPO_ROOT, path), 'utf8');

describe('a clickable row takes its hover and focus from ROW_INTERACTIVE', () => {
  it.each(SHARED_STYLE_ROWS)('%s carries no copy of the hover layer or the ring', (path) => {
    const source = sourceOf({ path });

    expect(OWN_HOVER_LAYER.test(source)).toBe(false);
    expect(OWN_FOCUS_RING.test(source)).toBe(false);
  });

  it.each(SHARED_STYLE_ROWS)('%s reads the shared style', (path) => {
    expect(SHARED_STYLE.test(sourceOf({ path }))).toBe(true);
  });

  it.each(SPINE_INTERACTIVE_ROWS)('%s draws its hover and focus through SelectableRow', (path) => {
    expect(sourceOf({ path })).toMatch(/SelectableRow/);
  });

  it.each(SPINE_ROWS)('%s carries no copy of the hover layer or the ring', (path) => {
    const source = sourceOf({ path });

    expect(OWN_HOVER_LAYER.test(source)).toBe(false);
    expect(OWN_FOCUS_RING.test(source)).toBe(false);
  });

  it('keeps the shared style as the one place that names the layer', () => {
    const source = sourceOf({ path: 'packages/ui/src/rowInteractive.ts' });

    expect(source).toMatch(OWN_HOVER_LAYER);
    expect(source).toMatch(/FOCUS_RING/);
  });
});
