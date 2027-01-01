import type { DetectedEditor } from '../../shared/lib/editor';
import { isWindows } from '../../shared/platform/isWindows';
import { revealLabelOf } from '../../shared/utils/revealLabelOf';
import { DEFAULT_APP_ACTION } from './defaultAppAction';
import { editorOpenActionOf } from './editorOpenActionOf';
import { fileKindOf } from './fileKindOf';
import { isKnownDocument } from './isKnownDocument';
import type { ExploreOpenAction } from './openAction';

type Params = {
  readonly name: string;
  readonly editor: DetectedEditor | null;
};

export const defaultOpenActionOf = ({ name, editor }: Params): ExploreOpenAction => {
  if (!isWindows() || isKnownDocument({ name })) {
    return DEFAULT_APP_ACTION;
  }
  if (editor !== null && fileKindOf({ name }) === 'text') {
    return editorOpenActionOf({ editor });
  }
  return {
    label: revealLabelOf(),
    tooltip: 'Shown in its folder. Open it from there if you trust it',
    editor: null,
    isShownInFolder: true,
  };
};
