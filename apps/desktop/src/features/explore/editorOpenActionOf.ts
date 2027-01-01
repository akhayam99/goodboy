import type { DetectedEditor } from '../../shared/lib/editor';
import type { ExploreOpenAction } from './openAction';

type Params = {
  readonly editor: DetectedEditor;
};

export const editorOpenActionOf = ({ editor }: Params): ExploreOpenAction => ({
  label: 'Open in editor',
  tooltip: `Open in ${editor.label}`,
  editor,
  isShownInFolder: false,
});
