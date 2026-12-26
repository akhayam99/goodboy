import { Button, FieldRow } from '@goodboy/ui';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';
import { useModelStatus } from '../../shared/hooks/useModelStatus';
import { modelSettingsRowOf } from './modelSettingsRowOf';

export const ModelSettingsRow = () => {
  const { status, error, isBusy, retry, cancel } = useModelStatus();
  if (!isTauriRuntime()) {
    return null;
  }
  if (status?.state === 'ready' || (status === null && error === null)) {
    return null;
  }
  const row = modelSettingsRowOf({ status, hasFailed: error !== null });
  const onAction = row.action === 'cancel' ? cancel : retry;
  const firstLineClass = row.tone === 'problem' ? 'text-foreground' : '';

  return (
    <FieldRow
      label={row.title}
      help={
        <span
          role="status"
          data-model-status={status?.state ?? 'unknown'}
          className="flex flex-col gap-tight"
        >
          {row.lines.map((text, index) => (
            <span key={text} className={index > 0 ? 'text-faint-foreground' : firstLineClass}>
              {text}
            </span>
          ))}
          {error === null ? null : <span className="text-foreground">{error.message}</span>}
        </span>
      }
    >
      {row.action === null || row.actionLabel === null ? null : (
        <Button size="sm" variant="secondary" isBusy={isBusy} onClick={() => void onAction()}>
          {row.actionLabel}
        </Button>
      )}
    </FieldRow>
  );
};
