import { Button, ScrollFade, TruncatedText } from '@goodboy/ui';
import type { SecretVersion } from '../../../../shared/lib/folderPublish/publishPlan';
import { hintLineOf } from './hintLineOf';
import { useVersionText } from './useVersionText';
import { versionLineOf } from './versionLineOf';

type Props = {
  readonly rootPath: string;
  readonly path: string;
  readonly version: SecretVersion;
};

export const SecretVersionRow = ({ rootPath, path, version }: Props) => {
  const { shown, toggle } = useVersionText({ rootPath, path, version });
  const line = versionLineOf({ version });
  const hint = hintLineOf({ hint: version.hint });
  const label = shown.kind === 'closed' ? 'Show text' : 'Hide text';
  return (
    <li className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-center gap-tight">
        <TruncatedText className="min-w-0 flex-1">{line}</TruncatedText>
        {version.hint?.kind === 'unreadable' ? null : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            isBusy={shown.kind === 'reading'}
            aria-expanded={shown.kind === 'text'}
            aria-label={`${label} of ${path}, ${line}`}
            onClick={() => void toggle()}
          >
            {label}
          </Button>
        )}
      </div>
      {hint === null ? null : <span>{hint}</span>}
      {shown.kind === 'failed' ? <span role="alert">{shown.message}</span> : null}
      {shown.kind === 'text' ? (
        <ScrollFade
          fadeFrom="background"
          className="rounded-md bg-background"
          viewportClassName="max-h-48"
        >
          <pre className="whitespace-pre-wrap break-all px-3 py-2 text-code text-foreground">
            {shown.text}
          </pre>
        </ScrollFade>
      ) : null}
    </li>
  );
};
