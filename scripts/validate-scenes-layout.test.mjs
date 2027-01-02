import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { activityFailures } from './validateScenesActivity.mjs';
import { chatMeasureFailures } from './validateScenesChatMeasure.mjs';
import { headerLineFailures } from './validateScenesHeaderLine.mjs';
import { modelsGridFailures } from './validateScenesModelsGrid.mjs';
import { BOARD_FRAME_PX, pageColumnFailures } from './validateScenesPageColumn.mjs';
import { questionCardFailures } from './validateScenesQuestionCard.mjs';
import { rowAlignFailures } from './validateScenesRowAlign.mjs';
import { runTailFitFailures } from './validateScenesRunTailFit.mjs';
import { titleBandFailures } from './validateScenesTitleBand.mjs';

const HTML_ROOT_PX = 15;
const AT = { scene: 'fixture', width: 1440 };
const checksOf = (failures) => failures.map(({ check }) => check);

describe('activityFailures', () => {
  const measured = {
    marks: [
      { row: 'run', centre: 366 },
      { row: 'fact', centre: 366.4 },
    ],
    opened: [{ row: 'run', isOpen: true, opening: 0, closing: 0.5 }],
  };
  const checks = (change) =>
    checksOf(activityFailures({ scene: 'fixture', zoom: 1, measured: { ...measured, ...change } }));

  it('passes rows that stay put on one rail', () => {
    assert.deepEqual(checks({}), []);
  });

  it('fails a mark off the rail, a row with no mark and a list that measured nothing', () => {
    const off = [...measured.marks, { row: 'late', centre: 372 }];
    assert.deepEqual(checks({ marks: off }), ['the marks of the activity rail share one line']);
    const bare = [...measured.marks, { row: 'bare', centre: null }];
    assert.deepEqual(checks({ marks: bare }), ['every activity row has a mark on the rail']);
    assert.deepEqual(checks({ opened: [] }), ['measured 0 rows that open']);
  });

  it('fails a row that moves and a press that opens nothing', () => {
    const moved = [{ row: 'run', isOpen: true, opening: 24, closing: 0 }];
    assert.deepEqual(checks({ opened: moved }), [
      'an activity row stays under the pointer while it opens and closes',
    ]);
    const shut = [{ row: 'run', isOpen: false, opening: 0, closing: 0 }];
    assert.deepEqual(checks({ opened: shut }), ['a press opens an activity row']);
  });
});

describe('chatMeasureFailures', () => {
  const column = { left: 911, right: 1620 };
  const room = {
    header: column,
    title: { left: 911, right: 1174 },
    lastAction: { left: 1606, right: 1620 },
    messages: column,
    copy: { left: 1600, right: 1620 },
    composer: column,
  };
  const checks = (probe) => checksOf(chatMeasureFailures({ ...AT, probe }));

  it('passes a room whose header, thread and composer share one column', () => {
    assert.deepEqual(checks(room), []);
  });

  it('fails a thread on a wider column and a last action off the edge', () => {
    assert.deepEqual(checks({ ...room, messages: { left: 788, right: 1748 } }), [
      'chat header, thread and composer start on different left edges',
      'chat header, thread and composer end on different right edges',
    ]);
    assert.deepEqual(checks({ ...room, lastAction: { left: 1590, right: 1604 } }), [
      'chat header, thread and composer end on different right edges',
    ]);
  });

  it('fails a room with no thread or a missing control', () => {
    assert.deepEqual(checks(null), ['no chat room to measure']);
    assert.deepEqual(checks({ ...room, lastAction: null }), ['chat room is missing lastAction']);
  });
});

describe('headerLineFailures', () => {
  const checks = (measured) => checksOf(headerLineFailures({ ...AT, measured }));

  it('passes a drawer header centred 24 down and a page head that starts 24 down', () => {
    assert.deepEqual(checks({ drawer: 24, page: 24.5 }), []);
  });

  it('fails either one on a line of its own, and a scene that lacks one', () => {
    assert.deepEqual(checks({ drawer: 20, page: 24 }), [
      'the controls of a drawer header are centred 24 pixels down',
    ]);
    assert.deepEqual(checks({ drawer: 24, page: 8 }), [
      'a page head starts 24 pixels below its page',
    ]);
    assert.deepEqual(checks({ drawer: null, page: 24 }), [
      'the page head and the drawer header are on screen',
    ]);
  });
});

describe('titleBandFailures', () => {
  const band = {
    rhythm: 'title',
    isUnderTrail: false,
    isPinned: false,
    top: 24,
    row: 32,
    back: 0,
    lines: [],
    bottom: 32,
    tabs: [],
    toolbars: [],
  };
  const sumOf = ({ top, back, row, lines, bottom, tabs, toolbars }) =>
    [top, back, row, ...lines, bottom, ...toolbars, ...tabs.map((height) => height + 8)].reduce(
      (sum, height) => sum + height,
      0,
    );
  const headOf = (change) => ({ height: sumOf({ ...band, ...change }), ...band, ...change });
  const checks = (change) =>
    checksOf(titleBandFailures({ ...AT, measured: change === null ? null : headOf(change) }));

  it('passes the bands the design allows, with a line, a toolbar or tabs', () => {
    for (const change of [
      {},
      { lines: [16] },
      { lines: [24], tabs: [36], rhythm: 'section', bottom: 16 },
      { lines: [16, 16] },
      { toolbars: [36] },
      { isUnderTrail: true, top: 0 },
      { isPinned: true, top: 0, bottom: 0 },
      { isPinned: true, top: 0, bottom: 0, back: 24, lines: [16] },
    ]) {
      assert.deepEqual(checks(change), [], JSON.stringify(change));
    }
  });

  it('fails each part that leaves its token', () => {
    assert.deepEqual(checks({ top: 12 }), ['the title starts 24 pixels down']);
    assert.deepEqual(checks({ row: 36 }), ['the title row is 32 pixels']);
    assert.deepEqual(checks({ lines: [30] }), ['a line under the title is 16 to 24 pixels']);
    assert.deepEqual(checks({ bottom: 16 }), ['the band of a title page ends 32 pixels under it']);
    assert.deepEqual(checks({ toolbars: [44] }), ['a toolbar row is 36 pixels']);
    assert.deepEqual(checks({ tabs: [44] }), ['a tab row is 36 pixels']);
    assert.deepEqual(checks({ back: 32 }), ['a back row is 24 pixels']);
    assert.deepEqual(checks(null), ['the page header and its title row are on screen']);
  });

  it('fails room that no part of the header owns', () => {
    const tall = ['the header is as tall as its parts'];
    assert.deepEqual(checks({ height: 100 }), tall);
    assert.deepEqual(checks({ toolbars: [36], height: 136 }), tall);
    assert.deepEqual(checks({ tabs: [36], height: 124 }), tall);
  });

  it('holds a pinned head to everything but its top and bottom', () => {
    const pinned = { isPinned: true, top: 0, bottom: 0 };
    assert.deepEqual(checks({ ...pinned, row: 40 }), ['the title row is 32 pixels']);
    assert.deepEqual(checks({ ...pinned, lines: [30] }), [
      'a line under the title is 16 to 24 pixels',
    ]);
    assert.deepEqual(checks({ ...pinned, top: 36 }), ['the header is as tall as its parts']);
  });
});

describe('modelsGridFailures', () => {
  const row = { label: 'Claude', left: 352, right: 952, reach: 952, edge: 1336 };
  const grid = {
    providers: [row, { ...row, label: 'Codex' }],
    weights: [
      { ...row, left: 352, right: 661 },
      { ...row, left: 677, right: 986 },
    ],
    models: [row],
    pageOverflow: 0,
  };
  const checks = (change) => checksOf(modelsGridFailures({ ...AT, ...grid, ...change }));

  it('passes rows on shared edges inside their column', () => {
    assert.deepEqual(checks({}), []);
  });

  it('fails a ragged row, an uneven column, a row past its column and a sideways page', () => {
    assert.deepEqual(checks({ providers: [row, { ...row, right: 940 }] }), [
      'the provider rows share both edges',
    ]);
    assert.deepEqual(checks({ weights: [row, { ...row, right: 800 }] }), [
      'the weight columns share one width',
    ]);
    assert.deepEqual(checks({ models: [{ ...row, reach: 1400 }] }), [
      'a model row runs past its column',
    ]);
    assert.deepEqual(checks({ pageOverflow: 24 }), ['the page scrolls sideways']);
  });

  it('fails a page that shows no rows of a kind', () => {
    assert.deepEqual(checks({ weights: [], models: [] }), ['measured no weights, no models']);
  });
});

describe('pageColumnFailures', () => {
  const column = ({ left = 216, width = 1008, title = left + 24, ...rest } = {}) => ({
    left,
    right: left + width,
    width,
    paneLeft: 0,
    paneRight: 1440,
    gutter: 24,
    title,
    firstLane: null,
    ...rest,
  });
  const checks = ({ kind = 'reading', measured }) =>
    checksOf(pageColumnFailures({ ...AT, kind, measured }));

  it('passes a 960 reading column centred with its title on the column edge', () => {
    assert.deepEqual(checks({ measured: column() }), []);
  });

  it('fails a column flush left, one too wide, a title off its edge and another gutter', () => {
    assert.deepEqual(checks({ measured: column({ left: 0, width: 884 }) }), [
      'a reading column is centred in its pane',
    ]);
    assert.deepEqual(checks({ measured: column({ left: 150, width: 1140, title: 190 }) }), [
      "the title's left edge is the column's left edge",
      'a reading column is at most 1008 pixels',
    ]);
    assert.deepEqual(checks({ measured: column({ gutter: 16, title: 232 }) }), [
      'the column gutter is 24 pixels',
    ]);
    assert.deepEqual(checks({ measured: null }), ['the page column and its title are on screen']);
  });

  it('holds the board to one centred frame with its title on the first lane', () => {
    const board = column({ left: 24, width: 1392, title: 24, firstLane: 24 });
    assert.deepEqual(checks({ kind: 'board', measured: board }), []);
    assert.deepEqual(checks({ kind: 'board', measured: { ...board, firstLane: 40 } }), [
      "the title starts on the first lane's edge",
    ]);
    assert.deepEqual(checks({ kind: 'board', measured: { ...board, right: 1300 } }), [
      'the frame of the board is centred in its pane',
    ]);
  });

  it('fails a board narrower than its room or wider than its cap', () => {
    const boardOf = ({ width, paneRight = 1920 }) => {
      const left = (paneRight - width) / 2;
      return column({ left, width, paneRight, title: left, firstLane: left });
    };
    const isWrong = [`the board fills its pane up to ${BOARD_FRAME_PX} pixels`];
    assert.deepEqual(checks({ kind: 'board', measured: boardOf({ width: 1488 }) }), []);
    assert.deepEqual(checks({ kind: 'board', measured: boardOf({ width: 652 }) }), isWrong);
    assert.deepEqual(checks({ kind: 'board', measured: boardOf({ width: 1872 }) }), isWrong);
    const narrow = boardOf({ width: 1300, paneRight: 1440 });
    assert.deepEqual(checks({ kind: 'board', measured: narrow }), isWrong);
  });

  it('reads the cap of the board the app draws', () => {
    const rhythm = readFileSync(
      new URL('../packages/ui/src/paneRhythm.ts', import.meta.url),
      'utf8',
    );
    const [, rem, gutters] = /maxWidth: 'max-w-\[calc\((\d+)rem\+(\d+)px\)\]'/.exec(rhythm) ?? [];
    assert.equal(Number(rem) * HTML_ROOT_PX + Number(gutters), BOARD_FRAME_PX);
  });
});

describe('questionCardFailures', () => {
  const card = {
    name: 'limit',
    titleInset: 16,
    padding: 16,
    endInset: 16,
    bleed: 0,
    answers: 3,
    emptyBoxes: [],
    overflow: 0,
  };
  const checks = (change) =>
    checksOf(questionCardFailures({ ...AT, measured: [{ ...card, ...change }] }));

  it('passes a card that holds its question and its answers', () => {
    assert.deepEqual(checks({}), []);
  });

  it('fails a card with no question, no answer, an empty box or something past its edge', () => {
    assert.deepEqual(checks({ titleInset: null }), ['a question card shows its question']);
    assert.deepEqual(checks({ answers: 0 }), ['a question card shows an answer']);
    assert.deepEqual(checks({ emptyBoxes: ['div'] }), ['no empty box above the question']);
    assert.deepEqual(checks({ overflow: 2 }), ['nothing leaves the card on the right']);
    assert.deepEqual(checks({ endInset: -12, bleed: 12 }), []);
    assert.deepEqual(checks({ endInset: -12 }), [
      'the answers stay inside the right edge of the card',
    ]);
    assert.deepEqual(checksOf(questionCardFailures({ ...AT, measured: [] })), [
      'the scene shows question cards',
    ]);
  });
});

describe('the title of a question card', () => {
  it('starts at the padding of the card, not before it and not after it', () => {
    const card = { name: 'limit', endInset: 16, bleed: 0, answers: 3, emptyBoxes: [], overflow: 0 };
    const checks = ({ titleInset, padding }) =>
      checksOf(questionCardFailures({ ...AT, measured: [{ ...card, titleInset, padding }] }));
    const isOff = ['the question starts at the padding of the card'];
    assert.deepEqual(checks({ titleInset: 0, padding: 0 }), []);
    assert.deepEqual(checks({ titleInset: 16.5, padding: 16 }), []);
    assert.deepEqual(checks({ titleInset: 28, padding: 16 }), isOff);
    assert.deepEqual(checks({ titleInset: 56, padding: 16 }), isOff);
    assert.deepEqual(checks({ titleInset: -12, padding: 0 }), isOff);
  });
});

describe('rowAlignFailures', () => {
  const row = { label: 'Approve', left: 40, right: 640, bottom: 284, reach: 640 };
  const measured = {
    card: { left: 16, right: 664, bottom: 469 },
    frame: { left: 0, right: 680, bottom: 940 },
    rows: [row, { ...row, label: 'Permission', bottom: 445 }],
  };
  const checks = (change) =>
    checksOf(rowAlignFailures({ ...AT, measured: { ...measured, ...change } }));

  it('passes rows on the same two edges inside their card', () => {
    assert.deepEqual(checks({}), []);
  });

  it('fails an indented row, a lopsided card, a button past the edge and a cut frame', () => {
    assert.deepEqual(checks({ rows: [row, { ...row, left: 56 }] }), [
      'the rows of Needs you share one left edge',
    ]);
    assert.deepEqual(checks({ card: { ...measured.card, right: 680 } }), [
      'the card of Needs you keeps one inset on both sides',
    ]);
    assert.deepEqual(checks({ rows: [row, { ...row, reach: 652 }] }), [
      'nothing in a row of Needs you passes its right edge',
    ]);
    assert.deepEqual(checks({ frame: { ...measured.frame, bottom: 200 } }), [
      'the frame holds the last row of Needs you',
    ]);
    assert.deepEqual(checks({ rows: [row] }), ['no two rows of Needs you to compare']);
  });
});

describe('runTailFitFailures', () => {
  const measured = {
    title: 'The run reached its limit of $50.00. Raise it?',
    card: { top: 546, bottom: 800 },
    composer: { top: 868, bottom: 946 },
    lastBottom: 784,
    clippers: [{ name: 'reader', top: 41, bottom: 868 }],
  };
  const checks = (change) =>
    checksOf(runTailFitFailures({ ...AT, measured: { ...measured, ...change } }));

  it('passes a card that shows whole above the composer and says why the run stopped', () => {
    assert.deepEqual(checks({}), []);
  });

  it('fails a card that is covered, clipped, too short or silent, and a scene without one', () => {
    assert.deepEqual(checks({ composer: { top: 760, bottom: 840 } }), [
      'the composer does not cover the card',
    ]);
    assert.deepEqual(checks({ clippers: [{ name: 'reader', top: 41, bottom: 701 }] }), [
      'no container clips the card',
    ]);
    assert.deepEqual(checks({ lastBottom: 820 }), ['the card holds its last button']);
    assert.deepEqual(checks({ title: 'Raise it?' }), ['the card says why the run stopped']);
    assert.deepEqual(checksOf(runTailFitFailures({ ...AT, measured: null })), [
      'the end of a stopped run shows its card over the composer',
    ]);
  });
});
