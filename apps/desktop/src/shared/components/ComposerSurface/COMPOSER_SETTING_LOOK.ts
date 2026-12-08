import { buttonClasses, cn } from '@goodboy/ui';

export const COMPOSER_SETTING_LOOK = {
  trigger: cn(
    buttonClasses({ variant: 'quiet', size: 'xs' }),
    'inline-flex min-w-0 items-center whitespace-nowrap rounded-md font-normal transition-colors',
    'aria-expanded:bg-selected aria-expanded:text-foreground',
    'disabled:cursor-not-allowed',
  ),
  popover: 'rounded-lg border-0 bg-subtle ring-1 ring-border-soft',
  changed: 'text-foreground',
} as const;
