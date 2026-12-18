import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { selectTaskModel } from '../../../../store/runtime/models/selectTaskModel';
import { openSettings } from '../../../settings/openSettings';

export const ModelChip = () => {
  const label = useAppStore((state) => {
    const { model, effort } = selectTaskModel({ state, task: 'voice_coordinator' });
    return effort === undefined ? model : `${model} · ${effort}`;
  });
  return (
    <Button
      variant="quiet"
      size="sm"
      aria-label={`Model for Goodboy: ${label}`}
      onClick={() => openSettings({ scope: 'workspace', section: 'models' })}
      className="min-w-0 truncate text-faint-foreground"
    >
      {label}
    </Button>
  );
};
