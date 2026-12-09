import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';
import { SPACE_PX } from './paneRhythm';
import { TYPE_ROLES, TYPE_WEIGHTS } from './typeRoles';

const merge = extendTailwindMerge({
  extend: {
    theme: {
      spacing: Object.keys(SPACE_PX),
    },
    classGroups: {
      'bg-image': ['bg-hover', 'bg-selected'],
      'font-size': [{ text: [...TYPE_ROLES] }],
      'font-weight': [{ text: [...TYPE_WEIGHTS] }],
      shadow: [{ shadow: ['button-secondary'] }],
    },
  },
});

export const cn = (...inputs: ClassValue[]): string => {
  return merge(clsx(inputs));
};
