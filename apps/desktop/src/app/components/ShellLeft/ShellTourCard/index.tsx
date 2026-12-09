import { Button, FieldError } from '@goodboy/ui';
import { useShellTour } from '../../../hooks/useShellTour';

const UNREAD_LINE = "Goodboy couldn't read your saved layout, so it started the default one.";

const LINES: ReadonlyArray<string> = [
  'Pinned sessions are in the sidebar.',
  'Search and the tools are in the header.',
  'Home shows when nothing is open.',
];

export const ShellTourCard = () => {
  const tour = useShellTour();
  if (!tour.isVisible) {
    return null;
  }
  return (
    <section
      aria-label="What moved in this update"
      data-shell-tour=""
      className="flex min-w-0 flex-col gap-tight rounded-lg bg-subtle p-default"
    >
      <h2 className="text-heading text-foreground">What moved in this update</h2>
      <ul className="flex min-w-0 flex-col gap-tight text-meta text-muted-foreground">
        {(tour.isLayoutUnread ? [UNREAD_LINE, ...LINES] : LINES).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {tour.error === null ? null : <FieldError id="shell-tour-error" error={tour.error} />}
      <div className="flex justify-end">
        <Button size="sm" variant="secondary" onClick={tour.dismiss}>
          {tour.error === null ? 'Close this note' : 'Try again'}
        </Button>
      </div>
    </section>
  );
};
