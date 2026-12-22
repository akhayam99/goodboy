import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { voiceModelOf } from '../../../../../store/slices/voice/voiceModelOf';
import { openSettings } from '../../../../settings/openSettings';

export const ModelChip = () => {
  const label = useAppStore((state) => {
    const { model, effort } =
      state.voiceAnsweredBy ??
      voiceModelOf({
        state,
        sessionId: state.currentSessionId,
        workspaceId: state.currentWorkspaceId,
      });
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
