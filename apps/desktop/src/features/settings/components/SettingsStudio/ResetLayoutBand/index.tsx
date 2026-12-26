import { useState } from 'react';
import { Band, Button, FieldError } from '@goodboy/ui';
import { NAMES } from '../../../../../shared/utils/names';
import { SettingRow } from '../SettingRow';
import { resetShellLayout } from '../../../resetShellLayout';

const HELP = 'Shows the sidebar and puts the panels back.';

export const ResetLayoutBand = () => {
  const [error, setError] = useState<string | null>(null);
  const reset = (): void => {
    setError(null);
    resetShellLayout().catch(() => setError("Couldn't reset the layout. Try again."));
  };
  return (
    <Band inset="content" label="Layout" headingLevel={2}>
      <SettingRow label="Panels" help={HELP}>
        <Button variant="secondary" size="sm" onClick={reset}>
          {NAMES.resetPanelLayout}
        </Button>
      </SettingRow>
      {error === null ? null : <FieldError id="reset-layout-error" error={error} />}
    </Band>
  );
};
