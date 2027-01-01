const MAX_LOOKED_AT = 200_000;
const MARK_REACH = 80;
const FAR_BAR_HOLDS_MS = 10_000;
const SPINNERS = '[aria-busy=true],progress,[role=progressbar]';
const COMPLAINTS = '[role=alert],[aria-live=assertive],[class*="error" i]';
const SAYS_UPLOADING =
  /(uploading|sending|processing|caricamento|invio in corso|hochgeladen|hochladen|televerse|envoi en cours|subiendo|cargando|enviando|carregando|uploaden)/i;
const ADDRESSES = /\]\([^)\]\s]+\)|<(?:img|video|a)\s[^<>]*(?:src|href)=/gi;
const EMPTY_ADDRESS = /^[^\]\n]*\]\(\s*\)/;

const FAILS =
  /(fail|erro|could ?n.?t|could not|unable|impossib(ile|le)|no se (pud|ha podido)|nao foi possivel|(konnten?|kann) +nicht|k[ao]n niet|too (large|big)|not (supported|allowed|accepted)|rejected|retry|try again|non riuscit|fallit|riprova|troppo grande|rifiutat|fehlgeschlagen|erneut versuchen|zu gross|echec|echoue|reessayer|erreur|trop (grand|lourd|volumineu)|fallo|reintentar|demasiado|rechazad|falhou|falha|tentar novamente|muito grande|mislukt|opnieuw)/i;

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

const leadOf = (text, at, names) => {
  const reach = text.slice(Math.max(0, at - MARK_REACH), at);
  const line = reach.slice(reach.lastIndexOf('\n') + 1);
  const ends = names
    .filter((other) => line.includes(other))
    .map((other) => line.lastIndexOf(other) + other.length);
  return line.slice(Math.max(0, ...ends));
};

const tailOf = (text, at, names) => {
  const after = text.slice(at, at + MARK_REACH);
  const starts = names.map((other) => after.indexOf(other)).filter((start) => start !== -1);
  if (starts.length === 0) return after;
  const said = after.slice(0, Math.min(...starts));
  return said.includes('\n') ? said.slice(0, said.lastIndexOf('\n')) : said;
};

const failureNextTo = (text, names) => {
  for (const name of names) {
    for (const at of placesOf(text, name)) {
      const lead = leadOf(text, at, names);
      const said = tailOf(text, at + name.length, names);
      if (FAILS.test(plainOf(clean(`${lead} ${said}`)))) return clean(`${lead}${name} ${said}`);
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
  const outer = new WeakSet([...pathOf(box), page].filter(Boolean));
  G.watch = {
    names,
    box: new WeakRef(box),
    outer,
    at: performance.now(),
    before: {
      box: glanceAt(box, names),
      page: glanceAt(page, names),
      far: farIn(page, { names, outer }),
    },
    said: new Set(complaintsNow()),
  };
};

const wordsOf = (e) =>
  [get(e, 'innerText'), ...['alt', 'title', 'aria-label'].map((name) => attr(e, name))]
    .filter(Boolean)
    .join('\n');

const isBesideName = (e, { names, outer }) => {
  const boxes = boxesOf(e).slice(0, PART_LEVELS);
  const end = boxes.findIndex((box) => outer.has(box));
  const near = [e, ...(end === -1 ? boxes : boxes.slice(0, end))].map(wordsOf);
  return near.some((words) => names.some((name) => name !== '' && words.includes(name)));
};

const filledOf = (bar) => Number(attr(bar, 'aria-valuenow') ?? attr(bar, 'value') ?? 0);

const isFinished = (bar) => {
  const most = attr(bar, 'aria-valuemax') ?? attr(bar, 'max');
  return filledOf(bar) >= Number(most ?? (localOf(bar) === 'progress' ? 1 : 100));
};

const farIn = (page, near) => {
  const below = (selector) => (page ? belowOf(page, selector).filter(isSeen) : []);
  const bars = below(SPINNERS).filter((bar) => !isFinished(bar));
  const beside = bars.filter((bar) => isBesideName(bar, near));
  return {
    previews: below('img[src^="blob:"]').filter((picture) => isBesideName(picture, near)).length,
    bars: bars.length,
    beside: beside.length,
    values: beside.map(filledOf).join(' '),
  };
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
  const far = farIn(page, watch);
  const isEarly = performance.now() - watch.at < FAR_BAR_HOLDS_MS;
  const farBusy = Math.max(
    grown(far.beside, watch.before.far.beside),
    isEarly ? grown(far.bars, watch.before.far.bars) : 0,
  );
  const shown = Math.max(
    named,
    wideNamed,
    grown(far.previews, watch.before.far.previews),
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
      busy: Math.max(grown(now.spinners, before.spinners), farBusy),
      shown: Math.min(shown, watch.names.length),
      isHeld: holders.length > 0,
      isOnView: holders.some(isSeen),
      isTouched,
      message: (isComplaint ? complaint : '') || nextTo,
      print: `${now.text.length} ${now.names} ${wide.names} ${wide.marks} ${now.addresses} ${now.pictures} ${now.spinners} ${far.values}`,
    },
  };
};
