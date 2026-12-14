import { RainDrop } from '@goodboy/ui/icons';
import { IconButton, cn } from '@goodboy/ui';
import { switchMaterial, useAppliedMaterial } from '../../../../shared/lib/material';

export const MaterialToggle = () => {
  const isGlass = useAppliedMaterial() === 'glass';
  const label = isGlass ? 'Make surfaces solid' : 'Make surfaces translucent';
  return (
    <IconButton
      icon={RainDrop}
      label={label}
      tooltip={label}
      size="sm"
      variant="ghost"
      data-material-toggle=""
      className={cn(isGlass && 'bg-selected text-foreground')}
      onClick={() => switchMaterial({ to: isGlass ? 'solid' : 'glass' })}
    />
  );
};
