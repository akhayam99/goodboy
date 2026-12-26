import { describe, expect, it } from 'vitest';
import { isEmptyExplanation } from './isEmptyExplanation';

const REAL_TEXT = 'The guard lives until the end of the block. Drop it before the await.';

type Case = readonly [topic: string, title: string, text: string];

const EMPTY: ReadonlyArray<Case> = [
  ['SEO', 'No SEO explanation in the PR text', 'The turn only rewrote the PR text.'],
  ['Rust', 'No explanation of Rust', 'The turn lists two files.'],
  ['Rust', 'Rust not discussed', 'Only the copy changed.'],
  ['Database migrations', 'Database migrations were not covered', 'Only the copy changed.'],
  ['SEO', 'SEO: not addressed in this turn', 'Only the copy changed.'],
  ['SEO', 'Nothing about SEO', 'Only the copy changed.'],
  ['SEO', 'No information on SEO', 'Only the copy changed.'],
  ['SEO', 'No SEO content', 'Only the copy changed.'],
  ['SEO', 'SEO work done without explanation', 'The title tag was changed.'],
  ['SEO', 'N/A', 'Only the copy changed.'],
  ['SEO', 'SEO in the pull request', "The agent didn't explain any SEO concept in this turn."],
  ['SEO', 'SEO in the pull request', 'The turn does not address SEO.'],
  ['SEO', 'SEO in the pull request', 'There is no mention of SEO in the answer.'],
  ['SEO', 'SEO in the pull request', 'No concrete explanation was given.'],
  ['SEO', 'No SEO-related findings in the review', 'The report lists four naming notes.'],
  ['SSR', 'No server-side rendering content', 'Only the copy changed.'],
  ['SSR', 'Retry banner copy', 'The review does not mention server-side rendering at all.'],
  ['SSR', 'Retry banner copy', 'The turn never discusses SSR. It covers button order only.'],
  ['SEO', 'Why nothing here touched SEO', 'The report does not touch SEO.'],
  ['SEO', 'Titoli della pagina rate', 'Il turno non tocca SEO, parla solo di testi.'],
  ['AI', 'AI not explained', 'Only the copy changed.'],
  ['AI', 'No AI content', 'Only the copy changed.'],
  ['SEO', 'Nessuna spiegazione sulla SEO', 'Il turno ha cambiato solo il testo.'],
  ['SEO', 'SEO non trattata', 'Il turno ha cambiato solo il testo.'],
  ['SEO', 'SEO nella pull request', 'L’agente non ha spiegato la SEO in questo turno.'],
];

const REAL: ReadonlyArray<Case> = [
  ['Rust', 'Why the borrow checker rejects holding the queue across an await', REAL_TEXT],
  ['Rust', 'Why no explanation is printed when the build fails', 'The runner drops the output.'],
  ['Rust', 'No lock is needed around the counter', 'An atomic add is a single step.'],
  ['Database migrations', 'No downtime while the column is added', 'The default is not written.'],
  ['Database', 'Rows not covered by the unique index', 'A null never equals another null.'],
  ['SEO', 'No SEO impact from the noindex pages', 'Crawlers skip them, so titles are free.'],
  ['HTTP', 'No content type on a 204', 'A 204 has no body, so the header means nothing.'],
  ['Rust', 'Not every error is retried', 'A 4xx is final, so the client does not try again.'],
  ['Rust', 'The driver retries twice', 'The manual does not mention it, but the pool retries.'],
  ['Rust', 'Null rows', 'The agent did not cover null rows because the column is required.'],
  ['SQL', 'Timeout not explained by the lock wait', 'The agent says the pool was already full.'],
  [
    'SSR',
    'Header hidden: SSR not involved',
    'The agent does not discuss SSR because a client hook hides it.',
  ],
  ['SEO', 'No SEO impact behind the login', 'Crawlers never reach the ledger page.'],
  ['SSR', 'Banner fades in CSS', 'Only the color fades. The turn does not explain SSR directly.'],
  [
    'SEO',
    'Rate pages stay out of the index',
    'The report does not mention it by name, but noindex is set.',
  ],
  ['Rust', 'Perché select! perde una richiesta', 'Il ramo che non vince viene annullato.'],
];

describe('isEmptyExplanation', () => {
  it.each(EMPTY)('drops, on %s: %s', (topic, title, text) => {
    expect(isEmptyExplanation({ topic, title, text })).toBe(true);
  });

  it.each(REAL)('keeps, on %s: %s', (topic, title, text) => {
    expect(isEmptyExplanation({ topic, title, text })).toBe(false);
  });

  it('reads a row that has no topic', () => {
    expect(isEmptyExplanation({ topic: null, title: 'Not explained', text: REAL_TEXT })).toBe(true);
    expect(isEmptyExplanation({ topic: null, title: 'Drop the guard', text: REAL_TEXT })).toBe(
      false,
    );
  });
});
