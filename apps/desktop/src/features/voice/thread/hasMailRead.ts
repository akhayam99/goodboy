import type { VoiceTurnItem } from '@goodboy/types';
import { isMailLook } from './isMailLook';

type Params = { readonly items: ReadonlyArray<VoiceTurnItem> };

export const hasMailRead = ({ items }: Params): boolean =>
  items.some((item) => item.kind === 'read' && isMailLook({ tool: item.tool }));
