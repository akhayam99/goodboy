const MAX_FIELD_REFS = 20;
const PRESSED = 'button,a[href],input,select,summary';
const DROP_ZONES =
  '[aria-dropeffect],[ondrop],[ondragover],[data-dropzone],[class*="dropzone" i],[class*="drop-zone" i]';
const LISTED = `${SELECTOR},${DROP_ZONES}`;

const isDropZone = (e) => matches(e, DROP_ZONES);

const labelsOf = (e) => [...(get(e, 'labels') ?? [])];

const boxesOf = (e) => pathOf(e).filter((node) => node !== e && isElement(node));

const isReachable = (e) =>
  isSeen(e) || labelsOf(e).some(isSeen) || boxesOf(e).slice(0, 1).some(isSeen);

const isListable = (e) => {
  if (isFileField(e)) return isReachable(e);
  if (matches(e, SELECTOR)) return isSeen(e);
  return isSeen(e) && !boxesOf(e).some(isDropZone);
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

const fieldsNear = (e) => {
  const inside = fieldsBelow(e);
  if (inside.length > 0) return inside;
  const form = matches(e, `${PRESSED},[role=button]`) ? formOf(e) : null;
  return form ? openFields(elementsOf(form)) : [];
};

const goalOf = (e) => {
  const { subject } = around(e);
  if (isFileField(subject)) return { field: subject };
  if (isEditable(e)) return { zone: e };
  const near = fieldsNear(e);
  if (near.length === 1) return { field: near[0] };
  if (near.length > 1) return noField(near);
  return matches(e, PRESSED) ? noField(fieldsBelow(document).filter(isReachable)) : { zone: e };
};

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
  return goal.error ? goal : { ok: true, goal: refFor(goal.field ?? goal.zone) };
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

const handOver = (zone, data) => {
  const { x, y } = middleOf(zone);
  const o = { bubbles: true, cancelable: true, composed: true };
  const drag = (name) =>
    fire(zone, new DragEvent(name, { ...o, clientX: x, clientY: y, dataTransfer: data }));
  drag('dragenter');
  if (!drag('dragover')) {
    drag('drop');
    return { ok: true, isChanged: true };
  }
  drag('dragleave');
  if (!isEditable(zone)) return { error: 'not_dropped' };
  focusOn(zone);
  const isLeft = fire(zone, new ClipboardEvent('paste', { ...o, clipboardData: data }));
  return isLeft ? { error: 'not_dropped' } : { ok: true, isChanged: true };
};

const attach = (e, files, { key, wanted }) => {
  const built = builtOf(key, files);
  if (!built) return { error: 'changed' };
  const goal = fitOf(e, files);
  if (goal.error) return goal;
  if (refFor(goal.field ?? goal.zone) !== wanted) return { error: 'changed' };
  const data = new DataTransfer();
  built.forEach((file) => data.items.add(file));
  return goal.field ? fillField(goal.field, data, files) : handOver(goal.zone, data);
};
