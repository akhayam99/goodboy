import { useAppStore } from '../../../../store';
import { NOT_UNDERSTOOD } from '../../historyOutcomeOf';

const UNHEARD = 'I did not catch that. Hold the key and try again.';

export const HeardLine = () => {
  const verdict = useAppStore((state) => state.voiceHeard?.verdict ?? 'idle');
  const said = useAppStore((state) => state.voiceHeard?.said ?? '');
  const error = useAppStore((state) => state.voiceHeard?.error ?? null);
  if (verdict === 'notUnderstood') {
    return (
      <p role="status" className="text-ui text-muted-foreground">
        {`“${said}”: ${NOT_UNDERSTOOD}.`}
      </p>
    );
  }
  if (verdict === 'unheard') {
    return (
      <p role="status" className="text-ui text-muted-foreground">
        {UNHEARD}
      </p>
    );
  }
  if (verdict === 'failed' && error !== null) {
    return (
      <p role="alert" className="text-ui text-danger">
        {error}
      </p>
    );
  }
  return null;
};
