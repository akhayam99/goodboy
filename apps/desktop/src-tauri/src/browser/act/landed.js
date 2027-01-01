const MAX_LOOKED_AT = 200_000;
const MARK_REACH = 80;
const SPINNERS = '[aria-busy=true],progress,[role=progressbar]';
const COMPLAINTS = '[role=alert],[aria-live=assertive],[class*="error" i]';
const SAYS_UPLOADING =
  /(uploading|sending|processing|caricamento|invio in corso|hochgeladen|hochladen|televerse|envoi en cours|subiendo|cargando|enviando|carregando|uploaden)/i;
const ADDRESSES = /\]\([^)\]\s]+\)|<(?:img|video|a)\s[^<>]*(?:src|href)=/gi;
const EMPTY_ADDRESS = /^[^\]\n]*\]\(\s*\)/;

const FAILS =
  /(fail|erro|could ?n.?t|could not|unable|too (large|big)|not (supported|allowed|accepted)|rejected|retry|try again|non riuscit|fallit|riprova|troppo grande|rifiutat|fehlgeschlagen|erneut versuchen|zu gross|echec|echoue|reessayer|erreur|trop (grand|lourd|volumineu)|fallo|reintentar|demasiado|rechazad|falhou|falha|tentar novamente|muito grande|mislukt|opnieuw)/i;

const plainOf = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');

const lookedAt = (box) => {
  const fields = belowOf(box, PRINTED_FIELDS)
    .filter((f) => !get(f, 'isContentEditable') && holdsText(f))
    .map(rawOf);
  return [get(box, 'innerText') ?? '', ...fields].join('\n').slice(0, MAX_LOOKED_AT);
};

const placesOf = (text, name) => {
  const places = [];
  let at = text.indexOf(name);
  while (at !== -1 && name !== '') {
    places.push(at);
    at = text.indexOf(name, at + name.length);
  }
  return places;
};

const isMarkAt = (text, at, name) => {
  const reach = text.slice(Math.max(0, at - MARK_REACH), at);
  const before = reach.slice(reach.lastIndexOf('\n') + 1);
  const after = text.slice(at + name.length, at + name.length + MARK_REACH).split('\n')[0];
  if (before.lastIndexOf('<!--') > before.lastIndexOf('-->')) return true;
  if (before.includes('[') && EMPTY_ADDRESS.test(after)) return true;
  return SAYS_UPLOADING.test(plainOf(`${before} ${after}`));
};

const failureNextTo = (text, names) => {
  for (const name of names) {
    for (const at of placesOf(text, name)) {
      const after = text.slice(at + name.length, at + name.length + MARK_REACH);
      const ends = names.map((other) => after.indexOf(other)).filter((end) => end !== -1);
      const said = after.slice(0, Math.min(after.length, ...ends));
      if (FAILS.test(plainOf(said))) return clean(`${name} ${said}`);
    }
  }
  return '';
};

const glanceAt = (box, names) => {
  const text = lookedAt(box);
  const places = names.map((name) => placesOf(text, name));
  return {
    text,
    marks: names.map((name, i) => places[i].filter((at) => isMarkAt(text, at, name)).length),
    names: places.map((found) => found.length),
    addresses: [...text.matchAll(ADDRESSES)].length,
    pictures: belowOf(box, 'img[src],video[src]').filter(isSeen).length,
    spinners: belowOf(box, SPINNERS).filter(isSeen).length,
  };
};

const complaintsNow = () =>
  belowOf(document, COMPLAINTS)
    .filter(isSeen)
    .map((e) => clean(get(e, 'innerText')))
    .filter(Boolean);

const sceneOf = (e) => {
  const boxes = boxesOf(e).filter((node) => !['html', 'body'].includes(localOf(node)));
  return boxes.find((node) => matches(node, AROUND)) ?? boxes[Math.min(3, boxes.length - 1)] ?? e;
};

const beginWatch = (e, files) => {
  const names = files.map(({ name }) => name);
  const box = sceneOf(e);
  const page = get(document, 'body');
  G.watch = {
    names,
    box: new WeakRef(box),
    before: { box: glanceAt(box, names), page: glanceAt(page, names), previews: previewsIn(page) },
    said: new Set(complaintsNow()),
  };
};

const previewsIn = (body) => {
  const all = body ? belowOf(body, 'img[src^="blob:"]') : [];
  return all.filter(isSeen).length;
};

const grown = (now, before) => Math.max(0, now - before);

const holdersIn = (box, names) =>
  belowOf(box, 'input[type=file]').filter((field) => {
    const held = fileNamesOf(field);
    return names.length > 0 && names.every((name) => held.includes(name));
  });

const landed = () => {
  const watch = G.watch;
  if (!watch) return { error: 'gone' };
  const kept = watch.box.deref();
  const isKept = !!kept && get(kept, 'isConnected');
  const box = isKept ? kept : get(document, 'body');
  const before = isKept ? watch.before.box : watch.before.page;
  const now = glanceAt(box, watch.names);
  const pending = watch.names.filter((_, i) => now.marks[i] > before.marks[i]).length;
  const named = watch.names.filter(
    (_, i) => now.names[i] - now.marks[i] > before.names[i] - before.marks[i],
  ).length;
  const page = get(document, 'body');
  const wide = isKept ? glanceAt(page, watch.names) : now;
  const wideMarks = watch.names.filter((_, i) => wide.marks[i] > watch.before.page.marks[i]);
  const wideNamed = watch.names.filter(
    (_, i) =>
      wide.names[i] - wide.marks[i] > watch.before.page.names[i] - watch.before.page.marks[i],
  ).length;
  const holders = holdersIn(box, watch.names);
  const shown = Math.max(
    named,
    wideNamed,
    grown(previewsIn(page), watch.before.previews),
    grown(now.addresses, before.addresses),
    grown(now.pictures, before.pictures),
  );
  const complaint = complaintsNow().find((text) => !watch.said.has(text)) ?? '';
  const isAllShown = shown >= watch.names.length;
  const isComplaint = !isAllShown || FAILS.test(plainOf(complaint));
  const newFailureIn = (text, earlier) => {
    const found = failureNextTo(text, watch.names);
    return found === failureNextTo(earlier, watch.names) ? '' : found;
  };
  const nextTo =
    newFailureIn(now.text, before.text) || newFailureIn(wide.text, watch.before.page.text);
  const isTouched = now.text !== before.text || now.pictures !== before.pictures;
  if (isTouched || shown > 0) G.dropped = '';
  return {
    ok: true,
    landed: {
      pending: Math.max(pending, wideMarks.length),
      busy: grown(now.spinners, before.spinners),
      shown: Math.min(shown, watch.names.length),
      isHeld: holders.length > 0,
      isOnView: holders.some(isSeen),
      isTouched,
      message: (isComplaint ? complaint : '') || nextTo,
      print: `${now.text.length} ${now.names} ${wide.names} ${wide.marks} ${now.addresses} ${now.pictures} ${now.spinners}`,
    },
  };
};
