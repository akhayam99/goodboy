import { useState } from 'react';
import { Band, Button, FieldError } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { NAMES } from '../../../../../shared/utils/names';
import { resetShellLayout } from '../../../resetShellLayout';

const HELP =
  'Shows the sidebar and puts the panels of the open session back where they started. Sessions, branches and data stay as they are.';

export const ResetLayoutBand = () => {
  const sessionId = useAppStore((state) => state.currentSessionId);
  const [error, setError] = useState<string | null>(null);
  const reset = (): void => {
    setError(null);
    resetShellLayout({ sessionId }).catch(() => setError("Couldn't reset the layout. Try again."));
  };
  return (
    <Band inset="content" label="Layout" headingLevel={2}>
      <div className="flex min-w-0 flex-col gap-tight">
        <p className="text-meta text-muted-foreground">{HELP}</p>
        {error === null ? null : <FieldError id="reset-layout-error" error={error} />}
        <div>
          <Button variant="secondary" size="sm" onClick={reset}>
            {NAMES.resetPanelLayout}
          </Button>
        </div>
      </div>
    </Band>
  );
};
