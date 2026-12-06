import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';
import { TYPE_ROLES, TYPE_WEIGHTS } from './typeRoles';

const merge = extendTailwindMerge({
  extend: {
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
