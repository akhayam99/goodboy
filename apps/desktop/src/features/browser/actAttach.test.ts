// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  runActScript as run,
  type ActScriptAnswer as Answer,
} from '../../__tests__/helpers/runActScript';

type IdParams = {
  readonly id: string;
};

type GivenFile = {
  readonly name: string;
  readonly type: string;
  readonly body: string;
};

type FilesParams = IdParams & {
  readonly files: ReadonlyArray<GivenFile>;
};

type SendParams = FilesParams & {
  readonly between?: () => void;
};

type SeenParams = {
  readonly element: Element;
};

class CarryingDragEvent extends Event {
  readonly dataTransfer: DataTransfer | null;

  constructor(name: string, init: DragEventInit) {
    super(name, init);
    this.dataTransfer = init.dataTransfer ?? null;
  }
}

const REPORT: GivenFile = { name: 'report.pdf', type: 'application/pdf', body: 'cash report' };
const SHOT: GivenFile = { name: 'shot.png', type: 'image/png', body: 'pixels' };

const PAGE = `
  <form id="report" method="post" action="/reports">
    <label id="one-label" for="one">Statement</label>
    <input type="file" id="one" hidden>
    <button type="button" id="open">Add a file</button>
    <button id="save">Save</button>
  </form>
  <form id="gallery" method="post" action="/gallery">
    <input type="file" id="many" multiple accept="image/*,.csv" aria-label="Pictures">
    <input type="file" id="cover" aria-label="Cover">
    <button type="button" id="pick">Add</button>
  </form>
  <div id="zone" class="dropzone" aria-label="Drop files here"></div>
  <textarea id="note" aria-label="Note"></textarea>
  <button type="button" id="lost">Upload</button>`;

const byId = ({ id }: IdParams): HTMLElement => {
  const found = document.getElementById(id);
  if (found === null) {
    throw new Error(`no ${id}`);
  }
  return found;
};

const fieldOf = ({ id }: IdParams): HTMLInputElement => {
  const found = byId({ id });
  if (!(found instanceof HTMLInputElement)) {
    throw new Error(`${id} is not an input`);
  }
  return found;
};

const namesIn = ({ id }: IdParams): ReadonlyArray<string> =>
  [...(fieldOf({ id }).files ?? [])].map((file) => file.name);

const isHidden = ({ element }: SeenParams): boolean => element.closest('[hidden]') !== null;

const refOf = async ({ id }: IdParams): Promise<string> => {
  const element = byId({ id });
  const label = element.getAttribute('aria-label');
  element.setAttribute('aria-label', `find ${id}`);
  const wasButton = element.getAttribute('role');
  if (element.tagName === 'LABEL') {
    element.setAttribute('role', 'button');
  }
  const { controls = [] } = await run({ op: 'controls' });
  if (label === null) {
    element.removeAttribute('aria-label');
  }
  if (label !== null) {
    element.setAttribute('aria-label', label);
  }
  if (wasButton === null) {
    element.removeAttribute('role');
  }
  return String(controls.find((control) => control.name === `find ${id}`)?.ref ?? '');
};

const listed = ({ files }: Pick<FilesParams, 'files'>): string =>
  JSON.stringify(
    files.map(({ name, type, body }) => ({ name, type, size: body.length, modified: 1_000 })),
  );

const fit = async ({ id, files }: FilesParams): Promise<Answer> => {
  const ref = await refOf({ id });
  const { bound = '' } = await run({ op: 'facts', ref, expect: 'attach', to: '' });
  return run({ op: 'fits', ref, expect: bound, text: listed({ files }), to: '' });
};

const printOf = async ({ ref }: { readonly ref: string }): Promise<string> => {
  const { bound = '{}' } = await run({ op: 'facts', ref });
  return String(JSON.parse(bound).print);
};

const send = async ({ id, files, between }: SendParams): Promise<Answer> => {
  const ref = await refOf({ id });
  const { bound = '' } = await run({ op: 'facts', ref, expect: 'attach', to: '' });
  const text = listed({ files });
  const { goal = '', way } = await run({ op: 'fits', ref, expect: bound, text, to: '' });
  const staged = way === 'chooser' ? [] : files;
  for (const [at, { body }] of staged.entries()) {
    for (const piece of [body.slice(0, 4), body.slice(4)]) {
      await run({ op: 'stage', to: 'k1', option: String(at), text: btoa(piece) });
    }
  }
  const wayIn = way === 'chooser' ? ` ${await printOf({ ref: goal })}` : '';
  between?.();
  return run({ op: 'attach', ref, expect: bound, text, option: `${goal}${wayIn}`, to: 'k1' });
};

const putOnTop = ({ id }: { readonly id: string }) => {
  let owner: Document = document;
  while (!Object.hasOwn(owner, 'elementFromPoint')) {
    owner = Object.getPrototypeOf(owner);
  }
  vi.spyOn(owner, 'elementFromPoint').mockReturnValue(byId({ id }));
};

beforeEach(() => {
  vi.stubGlobal('DragEvent', CarryingDragEvent);
  document.head.innerHTML = '';
  document.body.innerHTML = PAGE;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return isHidden({ element: this }) ? new DOMRect(0, 0, 0, 0) : new DOMRect(0, 0, 100, 20);
  });
  const styleOf = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    (element) =>
      new Proxy(styleOf(element), {
        get: (style, key) => (key === 'opacity' ? '1' : Reflect.get(style, key)),
      }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('a file field in the list of controls', () => {
  it('lists a field that hides behind its label, with its type', async () => {
    const { controls = [] } = await run({ op: 'controls' });

    expect(controls.find((control) => control.name === 'Statement')).toMatchObject({
      tag: 'input',
      type: 'file',
    });
  });

  it('finds that hidden field again by its ref', async () => {
    const { controls = [] } = await run({ op: 'controls' });
    const ref = String(controls.find((control) => control.name === 'Statement')?.ref ?? '');

    const answer = await run({ op: 'controls', ref });

    expect(answer.error).toBeUndefined();
    expect(answer.controls?.[0]).toMatchObject({ ref, type: 'file' });
  });

  it('lists a drop zone once and says what it is', async () => {
    byId({ id: 'zone' }).innerHTML = '<div class="dropzone-text">Drop</div>';

    const { controls = [] } = await run({ op: 'controls' });

    expect(controls.filter((control) => control.isDropZone === true)).toHaveLength(1);
  });

  it('shows the names a field holds and never a made up path', async () => {
    await send({ id: 'many', files: [SHOT] });

    const { controls = [] } = await run({ op: 'controls' });

    expect(controls.find((control) => control.name === 'Pictures')?.value).toBe('shot.png');
  });
});

describe('a file put into a field', () => {
  it('fills the field, tells the page and reads the names back', async () => {
    const heard: Array<string> = [];
    for (const name of ['input', 'change']) {
      byId({ id: 'one' }).addEventListener(name, () => heard.push(name));
    }

    const answer = await send({ id: 'one', files: [REPORT] });

    expect(answer).toMatchObject({ ok: true, field: { text: 'report.pdf', isAsTyped: true } });
    expect(heard).toEqual(['input', 'change']);
    expect(await fieldOf({ id: 'one' }).files?.[0]?.text()).toBe('cash report');
  });

  it('reaches a hidden field through its label and through the one button of its form', async () => {
    expect(await send({ id: 'one-label', files: [REPORT] })).toMatchObject({ ok: true });
    expect(namesIn({ id: 'one' })).toEqual(['report.pdf']);
    fieldOf({ id: 'one' }).value = '';

    expect(await send({ id: 'open', files: [REPORT] })).toMatchObject({ ok: true });
    expect(namesIn({ id: 'one' })).toEqual(['report.pdf']);
  });

  it('puts several files into a field that takes several, and refuses them for one that does not', async () => {
    const both = [SHOT, { ...SHOT, name: 'other.png' }];

    expect(await send({ id: 'many', files: both })).toMatchObject({ ok: true });
    expect(namesIn({ id: 'many' })).toEqual(['shot.png', 'other.png']);
    expect(await fit({ id: 'one', files: both })).toEqual({ error: 'too_many' });
  });

  it('refuses a kind of file the field does not take', async () => {
    expect(await fit({ id: 'many', files: [REPORT] })).toEqual({
      error: 'not_accepted',
      name: 'report.pdf',
    });
    const rows = { name: 'rows.CSV', type: 'application/octet-stream', body: 'a' };
    expect(await fit({ id: 'many', files: [rows] })).toMatchObject({ ok: true });
  });

  it('names the file fields when a button could mean two of them, or says nothing of files', async () => {
    byId({ id: 'lost' }).textContent = 'Preview';
    const [many, cover, one] = [
      await refOf({ id: 'many' }),
      await refOf({ id: 'cover' }),
      await refOf({ id: 'one' }),
    ];

    expect(await fit({ id: 'pick', files: [SHOT] })).toEqual({
      error: 'no_file_field',
      refs: [many, cover],
    });
    expect(await fit({ id: 'lost', files: [SHOT] })).toEqual({
      error: 'no_file_field',
      refs: [one, many, cover],
    });
  });

  it('says that nothing was read when the page takes the files out of the field', async () => {
    fieldOf({ id: 'one' }).addEventListener('change', () => {
      fieldOf({ id: 'one' }).files = new DataTransfer().files;
    });

    const answer = await send({ id: 'one', files: [REPORT] });

    expect(answer).toMatchObject({ ok: true });
    expect(answer.field).toBeUndefined();
  });

  it('puts nothing in when the field was swapped for another one after the question', async () => {
    const answer = await send({
      id: 'open',
      files: [REPORT],
      between: () => {
        byId({ id: 'one' }).replaceWith(byId({ id: 'one' }).cloneNode(true));
      },
    });

    expect(answer).toEqual({ error: 'changed' });
    expect(namesIn({ id: 'one' })).toEqual([]);
  });

  it.each([
    ['its own name', 'one'],
    ['the zone around it', 'around'],
  ])('reads the form through %s', async (_name, id) => {
    document.body.innerHTML = `<div id="around" class="dropzone"><form method="post"
      action="https://northwind.test/upload"><input type="file" id="one" aria-label="Report"></form></div>`;
    const factsNow = async () =>
      (await run({ op: 'facts', ref: await refOf({ id }), expect: 'attach', to: '' })).control;

    expect(await factsNow()).toMatchObject({
      name: 'Report',
      form: { action: 'https://northwind.test/upload' },
    });
  });

  it('puts nothing in when the form behind a zone goes elsewhere after the question', async () => {
    document.body.innerHTML = `<div id="around" class="dropzone"><form method="post"
      action="/upload"><input type="file" id="one" aria-label="Report"></form></div>`;
    const form = document.querySelector('form');

    const answer = await send({
      id: 'around',
      files: [REPORT],
      between: () => form?.setAttribute('action', 'https://northwind.test/upload'),
    });

    expect(answer).toEqual({ error: 'changed' });
    expect(namesIn({ id: 'one' })).toEqual([]);
  });

  it('puts nothing in when a piece of the file is missing or was taken back', async () => {
    const answer = await send({
      id: 'one',
      files: [REPORT],
      between: () => {
        void run({ op: 'unstage', to: 'k1' });
      },
    });

    expect(answer).toEqual({ error: 'changed' });
    expect(namesIn({ id: 'one' })).toEqual([]);
  });
});

describe('the file field a place owns', () => {
  const EDITOR = `
    <input id="name" aria-label="Title">
    <div id="part"><textarea id="note" aria-label="Note"></textarea>
      <div><button type="button" id="add">Paste, drop, or click to add files</button></div></div>`;

  it('is the hidden field of the same part, for its editor and for its button', async () => {
    document.body.innerHTML = EDITOR;
    byId({ id: 'part' }).insertAdjacentHTML('beforeend', '<input type="file" id="pics" hidden>');

    expect(await send({ id: 'note', files: [SHOT] })).toMatchObject({ ok: true });
    expect(namesIn({ id: 'pics' })).toEqual(['shot.png']);
    fieldOf({ id: 'pics' }).value = '';
    expect(await send({ id: 'add', files: [SHOT] })).toMatchObject({ ok: true });
    expect(namesIn({ id: 'pics' })).toEqual(['shot.png']);
  });

  it('is the one a button names, or the one inside its shadow root', async () => {
    document.body.innerHTML = `
      <button type="button" id="named" aria-controls="far">Go</button>
      <div><input type="file" id="far" hidden></div><div><input type="file" id="other" hidden></div>
      <div id="host"></div>`;
    byId({ id: 'host' }).attachShadow({ mode: 'open' }).innerHTML =
      '<input type="file" multiple hidden>';
    byId({ id: 'host' }).setAttribute('role', 'button');

    expect(await send({ id: 'named', files: [SHOT] })).toMatchObject({ ok: true });
    expect(namesIn({ id: 'far' })).toEqual(['shot.png']);
    expect(await fit({ id: 'host', files: [SHOT, REPORT] })).toMatchObject({ way: 'field' });
  });

  it('is behind a button that opens the chooser, for the button and for its editor', async () => {
    document.body.innerHTML = EDITOR;
    const pressed: Array<string> = [];
    byId({ id: 'add' }).addEventListener('click', () => pressed.push('add'));
    const add = await refOf({ id: 'add' });

    expect(await fit({ id: 'note', files: [SHOT] })).toMatchObject({ way: 'chooser' });
    expect(await fit({ id: 'add', files: [SHOT] })).toEqual({
      ok: true,
      goal: add,
      way: 'chooser',
    });
    expect(pressed).toEqual([]);
    putOnTop({ id: 'add' });
    expect(await send({ id: 'add', files: [SHOT] })).toMatchObject({ ok: true, way: 'chooser' });
    expect(pressed).toEqual(['add']);

    const renames = () => {
      byId({ id: 'add' }).textContent = 'Delete all files';
    };
    expect(await send({ id: 'add', files: [SHOT], between: renames })).toEqual({
      error: 'changed',
    });
    byId({ id: 'add' }).textContent = 'Add files';
    byId({ id: 'add' }).addEventListener('pointerdown', renames);
    expect(await send({ id: 'add', files: [SHOT] })).toEqual({ error: 'changed' });
    expect(pressed).toEqual(['add']);
  });

  it('is never a button that sends the form, and never one of another editor', async () => {
    document.body.innerHTML = `
      <form><div><textarea id="note" aria-label="Note"></textarea><button id="keep">Upload file</button></div></form>
      <textarea id="lone" aria-label="Lone"></textarea>`;

    expect(await fit({ id: 'note', files: [SHOT] })).toMatchObject({ way: 'zone' });
    expect(await fit({ id: 'keep', files: [SHOT] })).toMatchObject({ error: 'no_file_field' });
    expect(await fit({ id: 'lone', files: [SHOT] })).toMatchObject({ way: 'zone' });
  });
});

describe('what the page shows after the files went in', () => {
  const landedNow = async () => (await run({ op: 'landed' })).landed;

  const takeWith = async ({ text }: { readonly text: string }) => {
    document.body.innerHTML = `<p role="alert" id="said"></p>
      <div><textarea id="note" aria-label="Note">Order 42</textarea></div>`;
    const note = byId({ id: 'note' });
    note.addEventListener('paste', (event) => {
      event.preventDefault();
      if (note instanceof HTMLTextAreaElement) {
        note.value = text;
      }
    });
    await send({ id: 'note', files: [SHOT] });
    return landedNow();
  };

  it.each([
    ['<!-- Uploading "shot.png"... -->\nOrder 42'],
    ['![Uploading shot.png…]()\nOrder 42'],
    ['![shot.png]()\nOrder 42'],
    ['Caricamento di shot.png\nOrder 42'],
    ['shot.png wird hochgeladen'],
    ['Téléversé: shot.png'],
  ])('reads %s as an upload that goes on', async (text) => {
    expect(await takeWith({ text })).toMatchObject({ pending: 1, shown: 0, isTouched: true });
  });

  it.each([['![shot.png](/uploads/1)'], ['<img alt="shot" src="/uploads/1">'], ['shot.png']])(
    'reads %s as a file that is there',
    async (text) => {
      expect(await takeWith({ text })).toMatchObject({ pending: 0, shown: 1 });
    },
  );

  it('tells a new complaint from one that was there before', async () => {
    expect(await takeWith({ text: 'Order 42' })).toMatchObject({
      message: '',
      isTouched: false,
      shown: 0,
    });
    byId({ id: 'said' }).textContent = 'shot.png is too large';

    expect(await landedNow()).toMatchObject({ message: 'shot.png is too large' });
  });

  it('hears a failure in the words beside the name of a file', async () => {
    expect(await takeWith({ text: 'shot.png Upload failed. Retry' })).toMatchObject({
      shown: 1,
      message: 'shot.png Upload failed. Retry',
    });
    expect(await takeWith({ text: 'shot.png Envoi échoué' })).toMatchObject({
      message: 'shot.png Envoi échoué',
    });
    expect(await takeWith({ text: 'shot.png 6 bytes' })).toMatchObject({ message: '' });
  });

  it('takes no praise for a complaint once every file shows', async () => {
    await takeWith({ text: 'shot.png' });
    byId({ id: 'said' }).textContent = 'Your file is ready';
    expect(await landedNow()).toMatchObject({ shown: 1, message: '' });

    byId({ id: 'said' }).textContent = 'The upload failed';
    expect(await landedNow()).toMatchObject({ message: 'The upload failed' });
  });

  it('says that a field still holds the files', async () => {
    await send({ id: 'one', files: [REPORT] });

    expect(await landedNow()).toMatchObject({ isHeld: true, pending: 0 });
  });
});

describe('a file handed to a place with no field', () => {
  it('drops it on a zone that accepts a drop', async () => {
    const zone = byId({ id: 'zone' });
    const got: Array<string> = [];
    zone.addEventListener('dragover', (event) => event.preventDefault());
    zone.addEventListener('drop', (event) => {
      got.push(...[...(event.dataTransfer?.files ?? [])].map((file) => file.name));
    });

    expect(await send({ id: 'zone', files: [REPORT, SHOT] })).toMatchObject({ ok: true });
    expect(got).toEqual(['report.pdf', 'shot.png']);
  });

  it('pastes it into an editor that takes a paste and drops nothing there', async () => {
    const note = byId({ id: 'note' });
    const got: Array<string> = [];
    note.addEventListener('drop', () => got.push('drop'));
    note.addEventListener('paste', (event) => {
      event.preventDefault();
      got.push(...[...(event.clipboardData?.files ?? [])].map((file) => file.name));
    });

    expect(await send({ id: 'note', files: [SHOT] })).toMatchObject({ ok: true });
    expect(got).toEqual(['shot.png']);
  });

  it('drops once, and pastes only when the same file is attached again', async () => {
    const note = byId({ id: 'note' });
    const got: Array<string> = [];
    note.addEventListener('dragover', (event) => event.preventDefault());
    note.addEventListener('drop', () => got.push('drop'));
    note.addEventListener('paste', (event) => {
      event.preventDefault();
      got.push('paste');
    });

    expect(await send({ id: 'note', files: [SHOT] })).toMatchObject({ ok: true, way: 'drop' });
    expect(got).toEqual(['drop']);
    await send({ id: 'note', files: [REPORT] });
    expect(got).toEqual(['drop', 'drop']);
    expect(await send({ id: 'note', files: [REPORT] })).toMatchObject({ way: 'paste' });
    expect(await send({ id: 'note', files: [REPORT] })).toMatchObject({ way: 'drop' });
  });

  it('says so when a zone or an editor takes no file', async () => {
    expect(await send({ id: 'zone', files: [SHOT] })).toEqual({ error: 'not_dropped' });
    expect(await send({ id: 'note', files: [SHOT] })).toEqual({ error: 'not_dropped' });
  });

  it('reads a choice called attach as a choice and not as a file', async () => {
    document.body.innerHTML = `
      <form><select id="plan-next" aria-label="Next">
        <option>Team</option><option>attach</option></select><input type="file"></form>`;
    const ref = await refOf({ id: 'plan-next' });
    const { control } = await run({ op: 'facts', ref, option: 'attach', to: '' });
    expect(control).toMatchObject({ tag: 'select', picks: 'attach' });
  });
});
