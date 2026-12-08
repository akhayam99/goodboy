import { Crosshair, X } from '@goodboy/ui/icons';
import { Button, Chip, ICON_SIZE, Kbd, SegmentedTabs } from '@goodboy/ui';
import type { WireframeChangeScope } from '../../buildWireframeChangeRequest';
import type { WireframeIteration } from '../../hooks/useWireframeIteration';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { AgentComposer } from '../../../../shared/components/AgentComposer';

const SCOPE_OPTIONS = [
  { value: 'screen', label: 'This screen' },
  { value: 'all', label: 'All screens' },
] satisfies ReadonlyArray<{ readonly value: WireframeChangeScope; readonly label: string }>;

type Props = {
  readonly iteration: WireframeIteration;
  readonly screenTitle: string | null;
  readonly modelLabel: string | null;
  readonly isBusy: boolean;
};

export const ChangeComposer = ({ iteration, screenTitle, modelLabel, isBusy }: Props) => {
  const { ask, picked, isPicking, scope, send } = iteration;
  const canSend = !isBusy && ask.trim().length > 0;
  const prompt = screenTitle === null ? 'Ask for a change' : `Ask for a change to ${screenTitle}`;
  return (
    <section
      aria-label="Ask for a change"
      data-testid="wireframe-change-composer"
      className="flex min-w-0 flex-col gap-tight rounded-lg border border-border-soft bg-subtle p-default"
    >
      {picked.length === 0 ? null : (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {picked.map((node) => (
            <Chip
              key={node.nodeId}
              tone="neutral"
              kind="state"
              label={screenTitle === null ? node.label : `${screenTitle} › ${node.label}`}
              trailing={<X size={ICON_SIZE.row} aria-hidden />}
              as="button"
              ariaLabel={`Remove ${node.label}`}
              onClick={() => iteration.unpick(node.nodeId)}
              testId="wireframe-picked-chip"
            />
          ))}
        </div>
      )}
      <AgentComposer
        kind="document"
        label="Ask for a change"
        placeholder={prompt}
        text={ask}
        onTextChange={iteration.setAsk}
        attach="files"
        files={iteration.files}
        onSubmit={send}
        isSubmitBlocked={!canSend}
        isDisabled={isBusy}
        minRows={2}
        maxRows={8}
        className="bg-background"
        textClassName="text-body"
      />
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => iteration.setIsPicking(!isPicking)}
          aria-pressed={isPicking}
          disabled={isBusy}
          data-testid="wireframe-pick"
          title={isPicking ? 'Picking. Press Esc to stop' : 'Pick an element on the page'}
        >
          <Crosshair size={ICON_SIZE.row} aria-hidden />
          {isPicking ? 'Picking' : 'Pick'}
        </Button>
        <SegmentedTabs
          ariaLabel="Scope"
          options={SCOPE_OPTIONS}
          value={scope}
          onChange={iteration.setScope}
          size="sm"
        />
        <span className="ml-auto flex min-w-0 items-center gap-2">
          {modelLabel === null ? null : (
            <span className="truncate text-meta text-muted-foreground">{modelLabel}</span>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={send}
            disabled={!canSend}
            isBusy={isBusy}
            data-testid="wireframe-change-send"
          >
            Ask
            <Kbd look="inline">{shortcutGlyphs('composer.submit')}</Kbd>
          </Button>
        </span>
      </div>
    </section>
  );
};
