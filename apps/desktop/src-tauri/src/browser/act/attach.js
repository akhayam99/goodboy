const MAX_FIELD_REFS = 20;
const PRESSED = 'button,a[href],input,select,summary';
const DROP_ZONES =
  '[aria-dropeffect],[ondrop],[ondragover],[data-dropzone],[class*="dropzone" i],[class*="drop-zone" i]';
const MAX_POINTED_NAME = 160;
const PART_LEVELS = 4;
const PRESSABLE = 'button,[role=button],[role=menuitem],input[type=button]';
const STAYS_HERE = 'a:not([href]),a[href=""],a[href="#"],a[href^="javascript:" i]';
const FILE_WORDS =
  'file files photo photos picture pictures image images attach attachment attachments upload document documents allega allegato allegati carica immagine immagini foto documento documenti datei dateien bild bilder anhang anhange hochladen fichier fichiers joindre televerser archivo archivos adjuntar subir imagen imagenes arquivo arquivos ficheiro ficheiros anexar anexo imagem imagens bestand bestanden bijlage'.split(
    ' ',
  );

const isDropZone = (e) => matches(e, DROP_ZONES);

const labelsOf = (e) => [...(get(e, 'labels') ?? [])];

const boxesOf = (e) => pathOf(e).filter((node) => node !== e && isElement(node));

const isReachable = (e) =>
  isSeen(e) || labelsOf(e).some(isSeen) || boxesOf(e).slice(0, 1).some(isSeen);

const isPointer = (e) => !!e && getComputedStyle(e).cursor === 'pointer';

const isPointed = (e) => {
  if (!isPointer(e) || !isSeen(e)) return false;
  const boxes = boxesOf(e);
  if (isPointer(boxes[0]) || boxes.some((box) => matches(box, `label,${SELECTOR}`))) return false;
  if (matches(e, 'label,option,area') || queryAll(e, `label,${SELECTOR}`).length > 0) return false;
  const name = nameOf(e);
  return name !== '' && name.length <= MAX_POINTED_NAME;
};

const isListable = (e) => {
  if (isFileField(e)) return isReachable(e);
  if (matches(e, SELECTOR)) return isSeen(e);
  if (isDropZone(e)) return isSeen(e) && !boxesOf(e).some(isDropZone);
  return isPointed(e);
};

const markOf = (e) => {
  if (!isFileField(e) || isSeen(e)) return e;
  return labelsOf(e).find(isSeen) ?? boxesOf(e).find(isSeen) ?? e;
};

const openFields = (nodes) => nodes.filter((e) => isFileField(e) && !matches(e, ':disabled'));

const fieldsBelow = (root) => openFields(rootsOf(root).flatMap((r) => queryAll(r, 'input')));

const noField = (fields) => ({
  error: 'no_file_field',
  refs: fields.slice(0, MAX_FIELD_REFS).map(refFor),
});

const editorsBelow = (box) =>
  rootsOf(box)
    .flatMap((r) => queryAll(r, PRINTED_FIELDS))
    .filter((f) => isEditable(f) && isSeen(f));

const partsOf = (e) => {
  const boxes = boxesOf(e)
    .filter((node) => !['html', 'body'].includes(localOf(node)))
    .slice(0, PART_LEVELS);
  const end = boxes.findIndex((box) => editorsBelow(box).length > 1);
  return end === -1 ? boxes : boxes.slice(0, end);
};

const ownedBy = (e) => {
  const root = call(e, 'getRootNode');
  const owned = ['for', 'aria-controls', 'aria-owns']
    .flatMap((name) => (attr(e, name) ?? '').split(/\s+/))
    .filter(Boolean)
    .map((id) => call(root, 'getElementById', id));
  return openFields(owned.filter(Boolean));
};

const fieldsInParts = (e) =>
  partsOf(e)
    .map(fieldsBelow)
    .find((fields) => fields.length > 0) ?? [];

const fieldsNear = (e) => {
  const own = get(e, 'shadowRoot');
  const inside = [...ownedBy(e), ...fieldsBelow(e), ...(own ? fieldsBelow(own) : [])];
  if (inside.length > 0) return inside;
  const form = matches(e, `${PRESSED},[role=button]`) ? formOf(e) : null;
  const sent = form ? openFields(elementsOf(form)) : [];
  return sent.length > 0 ? sent : fieldsInParts(e);
};

const isChooser = (e) =>
  matches(e, PRESSABLE) && !matches(e, ':disabled') && !(isSubmitControl(e) && !!formOf(e));

const isSoftChooser = (e) =>
  !isDropZone(e) &&
  saysFile(e) &&
  (matches(e, STAYS_HERE) || (!matches(e, PRESSED) && isPointed(e)));

const saysFile = (e) => tokensOf(nameOf(e)).some((word) => FILE_WORDS.includes(word));

const chooserNear = (e) => {
  for (const box of partsOf(e)) {
    const found = rootsOf(box)
      .flatMap((r) => queryAll(r, PRESSABLE))
      .filter((node) => isChooser(node) && isSeen(node) && saysFile(node));
    if (found.length > 0) return found.length === 1 ? found[0] : null;
  }
  return null;
};

const goalOfEditor = (e) => {
  const fields = fieldsInParts(e);
  if (fields.length === 1) return { field: fields[0] };
  const chooser = fields.length === 0 ? chooserNear(e) : null;
  return chooser ? { chooser } : { zone: e };
};

const goalOf = (e) => {
  const { subject } = around(e);
  if (isFileField(subject)) return { field: subject };
  if (isEditable(e)) return goalOfEditor(e);
  const near = fieldsNear(e);
  if (near.length === 1) return { field: near[0] };
  if (near.length > 1) return noField(near);
  if (isSoftChooser(e)) return { chooser: e, isSoft: true };
  const others = fieldsBelow(document).filter(isReachable);
  if (isChooser(e) && (saysFile(e) || others.length === 0)) return { chooser: e };
  return matches(e, PRESSED) ? noField(others) : { zone: e };
};

const placeOfGoal = (goal) => goal.field ?? goal.chooser ?? goal.zone;

const wayOf = (goal) => ['field', 'chooser', 'zone'].find((way) => goal[way]);

const isTaken = (accept, { name, type }) => {
  const wanted = accept
    .toLowerCase()
    .split(',')
    .map((one) => one.trim())
    .filter(Boolean);
  const [low, kind] = [name.toLowerCase(), type.toLowerCase()];
  return (
    wanted.length === 0 ||
    wanted.some((one) => {
      if (one === '*/*' || one === '*') return true;
      if (one.startsWith('.')) return low.endsWith(one);
      return one.endsWith('/*') ? kind.startsWith(one.slice(0, -1)) : kind === one;
    })
  );
};

const fitOf = (e, files) => {
  const goal = goalOf(e);
  if (goal.error || !goal.field) return goal;
  if (files.length > 1 && !get(goal.field, 'multiple')) return { error: 'too_many' };
  const odd = files.find((file) => !isTaken(attr(goal.field, 'accept') ?? '', file));
  return odd ? { error: 'not_accepted', name: odd.name } : goal;
};

const fits = (e, files) => {
  const goal = fitOf(e, files);
  if (goal.error) return goal;
  return { ok: true, goal: refFor(placeOfGoal(goal)), way: goal.isSoft ? 'either' : wayOf(goal) };
};

const stage = (key, at, piece) => {
  if (G.staged?.key !== key) G.staged = { key, parts: new Map() };
  const bytes = Uint8Array.from(atob(piece), (letter) => letter.charCodeAt(0));
  G.staged.parts.set(at, [...(G.staged.parts.get(at) ?? []), bytes]);
};

const unstage = (key) => {
  if (G.staged?.key === key) G.staged = null;
};

const builtOf = (key, files) => {
  const staged = G.staged;
  if (staged?.key !== key) return null;
  G.staged = null;
  const built = files.map(
    ({ name, type, modified }, at) =>
      new File(staged.parts.get(String(at)) ?? [], name, { type, lastModified: modified }),
  );
  return built.every((file, at) => file.size === files[at].size) ? built : null;
};

const fillField = async (field, data, files) => {
  field.files = data.files;
  const wanted = files.map(({ name }) => name).join('\n');
  if (fileNamesOf(field).join('\n') !== wanted) return { error: 'not_dropped' };
  fire(field, new Event('input', { bubbles: true, composed: true }));
  fire(field, new Event('change', { bubbles: true }));
  await sleep(80);
  const held = get(field, 'isConnected') ? fileNamesOf(field) : [];
  if (held.length === 0) return { ok: true, isChanged: true };
  const text = held.join('\n');
  return { ok: true, field: { text, characters: [...text].length, isAsTyped: text === wanted } };
};

const pasteInto = (zone, data) => {
  if (!isEditable(zone)) return { error: 'not_dropped' };
  focusOn(zone);
  const o = { bubbles: true, cancelable: true, composed: true };
  const isLeft = fire(zone, new ClipboardEvent('paste', { ...o, clipboardData: data }));
  return isLeft ? { error: 'not_dropped' } : { ok: true, isChanged: true, way: 'paste' };
};

const dropMarkOf = (zone, data) =>
  json([refFor(zone), [...data.files].map(({ name, size }) => [name, size])]);

const handOver = (zone, data) => {
  const mark = dropMarkOf(zone, data);
  const hadNoEffect = G.dropped === mark;
  G.dropped = '';
  if (hadNoEffect) {
    const pasted = pasteInto(zone, data);
    if (pasted.ok) return pasted;
  }
  const { x, y } = middleOf(zone);
  const o = { bubbles: true, cancelable: true, composed: true };
  const drag = (name) =>
    fire(zone, new DragEvent(name, { ...o, clientX: x, clientY: y, dataTransfer: data }));
  drag('dragenter');
  if (!drag('dragover')) {
    drag('drop');
    G.dropped = mark;
    return { ok: true, isChanged: true, way: 'drop' };
  }
  drag('dragleave');
  return pasteInto(zone, data);
};

const isAsJudged = (e, judged) => {
  if (!judged || !get(e, 'isConnected')) return false;
  const now = printOf(e);
  return now.sent === judged.sent && now.named === judged.named && now.around === judged.around;
};

const keepPicker = () => {
  G.keeping?.abort();
  G.keeping = new AbortController();
  G.picker = null;
  const keep = (event) => {
    const [first] = event.composedPath();
    if (isFileField(first)) G.picker = first;
  };
  window.addEventListener('click', keep, { capture: true, signal: G.keeping.signal });
};

const openChooser = (e, judged) => {
  if (!isAsJudged(e, judged) || printOf(e).own !== judged.own) return { error: 'changed' };
  if (!hitOf(e).isClear) return { error: 'covered' };
  pointAt(e);
  if (!isAsJudged(e, judged)) return { error: 'changed' };
  keepPicker();
  press(e);
  return { ok: true, isChanged: true, way: 'chooser' };
};

const carrying = (built) => {
  const data = new DataTransfer();
  built.forEach((file) => data.items.add(file));
  return data;
};

const attach = (e, files, { key, wanted }) => {
  const goal = fitOf(e, files);
  if (goal.error) return goal;
  const [place, wayIn] = wanted.split(' ');
  if (refFor(placeOfGoal(goal)) !== place) return { error: 'changed' };
  if (goal.chooser) {
    beginWatch(goal.chooser, files);
    return openChooser(goal.chooser, G.prints.get(wayIn));
  }
  const built = builtOf(key, files);
  if (!built) return { error: 'changed' };
  beginWatch(placeOfGoal(goal), files);
  const data = carrying(built);
  return goal.field ? fillField(goal.field, data, files) : handOver(goal.zone, data);
};

const hand = (e, files, { key }) => {
  const built = builtOf(key, files);
  if (!built) return { error: 'changed' };
  beginWatch(e, files);
  return handOver(e, carrying(built));
};
