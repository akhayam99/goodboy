import { useRef, type ChangeEvent } from 'react';
import { Button, Meter, Notice } from '@goodboy/ui';
import { currentPlatform } from '../../../../shared/platform';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { sessionFolderHelpOf } from '../../sessionFolderHelpOf';
import { SESSION_IMPORT_NAMES } from '../../sessionImportNames';

type Props = {
  readonly percent: number | null;
  readonly error: string | null;
  readonly onChoose: (file: File) => void;
};

export const ImportFileStep = ({ percent, error, onChoose }: Props) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const onChange = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    target.value = '';
    if (file !== undefined) {
      onChoose(file);
    }
  };

  if (percent !== null) {
    return (
      <div className="flex flex-col gap-tight">
        <p role="status" className="text-ui text-foreground">
          Reading the file, {percent}%
        </p>
        <Meter label="Reading the file" value={percent} />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-default">
      {error === null ? null : (
        <Notice tone="danger" placement="inline" role="alert" title={error} />
      )}
      <Button
        variant="secondary"
        size="sm"
        intent={actionIntentOf({ verb: SESSION_IMPORT_NAMES.choose })}
        onClick={() => inputRef.current?.click()}
      >
        {SESSION_IMPORT_NAMES.choose}
      </Button>
      <input
        ref={inputRef}
        type="file"
        hidden
        aria-label="Session file"
        data-testid="session-import-input"
        onChange={onChange}
      />
      <p className="text-meta text-muted-foreground">
        {sessionFolderHelpOf({ platform: currentPlatform() })}
      </p>
    </div>
  );
};
