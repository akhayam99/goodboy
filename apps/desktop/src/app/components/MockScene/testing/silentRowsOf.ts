import { labelOf, rightClick } from '../../../../test/rightClickRow';

const ROWS_PER_SCENE = 8;

const ROW_MARKERS = [
  '[data-row]:not([data-row=""])',
  '[data-session-row]',
  '[data-select-id]',
  '[data-list-grid-row]:not([data-row-key="show-all"])',
  '[data-run-head]',
  '[data-week-block]',
  '[data-week-all-day]',
].join(', ');

const ROWS_WITH_NO_VERB_IN_SOME_STATE =
  '[data-week-block], [data-week-all-day], [data-meeting-row], [data-run-head], [data-overview-row] *, [data-workspace-row] *';

type Params = {
  readonly countOpens: () => number;
};

export const silentRowsOf = ({ countOpens }: Params): ReadonlyArray<string> => {
  const silent: Array<string> = [];
  for (const row of Array.from(document.querySelectorAll(ROW_MARKERS)).slice(0, ROWS_PER_SCENE)) {
    if (row.matches(ROWS_WITH_NO_VERB_IN_SOME_STATE)) {
      continue;
    }
    const before = countOpens();
    document.querySelectorAll('[data-menu-open]').forEach((opener) => {
      opener.removeAttribute('data-menu-open');
    });
    rightClick({ target: labelOf({ row }) });
    if (countOpens() === before && document.querySelector('[data-menu-open]') === null) {
      silent.push(
        `${row.tagName.toLowerCase()} ${row.getAttributeNames().join(' ')}: ${(row.textContent ?? '').slice(0, 40)}`,
      );
    }
  }
  return silent;
};
