const MAX_LOOKED_AT = 200_000;
const MARK_REACH = 80;
const SPINNERS = '[aria-busy=true],progress,[role=progressbar]';
const COMPLAINTS = '[role=alert],[aria-live=assertive],[class*="error" i]';
const SAYS_UPLOADING =
  /(uploading|sending|processing|caricamento|invio in corso|hochgeladen|hochladen|televerse|envoi en cours|subiendo|cargando|enviando|carregando|uploaden)/i;
const ADDRESSES = /\]\([^)\s]+\)|<(?:img|video|a)\s[^>]*(?:src|href)=/gi;
const EMPTY_ADDRESS = /^[^\]\n]*\]\(\s*\)/;

const belowOf = (box, selector) => rootsOf(box).flatMap((r) => queryAll(r, selector));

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
  const lineStart = text.lastIndexOf('\n', at - 1) + 1;
  const before = text.slice(Math.max(lineStart, at - MARK_REACH), at);
  const after = text.slice(at + name.length, at + name.length + MARK_REACH).split('\n')[0];
  if (before.lastIndexOf('<!--') > before.lastIndexOf('-->')) return true;
  if (before.includes('[') && EMPTY_ADDRESS.test(after)) return true;
  const plain = `${before} ${after}`.normalize('NFD').replace(/\p{M}/gu, '');
  return SAYS_UPLOADING.test(plain);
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
    before: { box: glanceAt(box, names), page: glanceAt(page, names) },
    said: new Set(complaintsNow()),
  };
};

const grown = (now, before) => Math.max(0, now - before);

const isHeldIn = (box, names) =>
  belowOf(box, 'input[type=file]').some((field) => {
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
  const shown = Math.max(
    named,
    grown(now.addresses, before.addresses),
    grown(now.pictures, before.pictures),
  );
  const message = complaintsNow().find((text) => !watch.said.has(text)) ?? '';
  return {
    ok: true,
    landed: {
      pending,
      busy: grown(now.spinners, before.spinners),
      shown: Math.min(shown, watch.names.length),
      isHeld: isHeldIn(box, watch.names),
      isTouched: now.text !== before.text || now.pictures !== before.pictures,
      message,
      print: `${now.text.length} ${now.names} ${now.addresses} ${now.pictures} ${now.spinners}`,
    },
  };
};
