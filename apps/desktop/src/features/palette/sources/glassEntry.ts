import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import type { Material } from '../../../shared/lib/material';
import type { PaletteEntry } from '../types';

type ChooseParams = {
  readonly to: Material;
};

type Params = {
  readonly current: Material;
  readonly choose: (params: ChooseParams) => void;
};

export const glassEntry = ({ current, choose }: Params): PaletteEntry => {
  const isGlass = current === 'glass';
  return {
    key: 'action:glass',
    label: isGlass ? 'Turn off glass' : 'Turn on glass',
    kind: 'action',
    group: 'action',
    icon: CONCEPT_ICONS.appearance,
    secondary: ['appearance', 'translucent', 'transparency', 'solid', 'window'],
    run: () => choose({ to: isGlass ? 'solid' : 'glass' }),
  };
};
