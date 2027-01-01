const BLUE = 'oklch(0.52 0.2 259)';
const POINTER_IDLE_MS = 5000;
const MOVE_MS = 420;
const OVER_PAGE = 'all:initial;position:fixed;pointer-events:none;z-index:2147483647;';
const ARROW = 'M2 1.5 L2 17.5 L6.4 13.6 L9.3 20 L12.2 18.7 L9.4 12.5 L15 12.2 Z';

const ARROW_BOX = { width: 18, height: 22 };
const TIP_INSET = 6;

const isCalm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const rectOnTopOf = (e) => {
  const r = call(e, 'getBoundingClientRect');
  const rect = { left: r.left, top: r.top, width: r.width, height: r.height };
  for (let frame = frameOf(e); frame; frame = frameOf(frame)) {
    const inside = insideOf(frame);
    rect.left = inside.left + rect.left * inside.scaleX;
    rect.top = inside.top + rect.top * inside.scaleY;
    rect.width *= inside.scaleX;
    rect.height *= inside.scaleY;
  }
  return rect;
};

const layerOf = (child) => {
  const host = call(document, 'createElement', 'div');
  call(host, 'setAttribute', 'aria-hidden', 'true');
  call(host, 'setAttribute', 'popover', 'manual');
  host.attachShadow({ mode: 'closed' }).append(child);
  return host;
};

const drawMark = (e) => {
  const box = call(document, 'createElement', 'div');
  box.style.cssText = `position:absolute;inset:-2px;outline:2px solid ${BLUE};border-radius:4px;box-sizing:border-box`;
  const host = layerOf(box);
  const place = () => {
    const r = rectOnTopOf(e);
    host.style.cssText = `${OVER_PAGE}left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  };
  return { host, place };
};

const drawArrow = () => {
  const [svg, path] = ['svg', 'path'].map((tag) =>
    call(document, 'createElementNS', 'http://www.w3.org/2000/svg', tag),
  );
  const drawn = { d: ARROW, fill: BLUE, stroke: 'white', 'stroke-width': '1.5' };
  Object.entries(drawn).forEach(([name, value]) => call(path, 'setAttribute', name, value));
  Object.entries({ ...ARROW_BOX, viewBox: '0 0 18 22' }).forEach(([name, value]) =>
    call(svg, 'setAttribute', name, String(value)),
  );
  svg.append(path);
  const host = layerOf(svg);
  const place = ({ x, y }, ms) => {
    const move = ms > 0 ? `transform ${ms}ms cubic-bezier(0.2,0,0,1)` : 'none';
    host.style.cssText = `${OVER_PAGE}left:0;top:0;transition:${move};transform:translate(${x}px,${y}px)`;
  };
  return { host, place };
};

const raise = (host) => {
  try {
    call(host, 'showPopover');
  } catch {
    host.removeAttribute('popover');
  }
};

const middleOf = (e) => {
  const r = call(e, 'getBoundingClientRect');
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

const within = (value, most) => Math.max(0, Math.min(value, most));

const tipOf = (e) => {
  const r = rectOnTopOf(e);
  return {
    x: within(r.left + r.width / 2, innerWidth - ARROW_BOX.width),
    y: within(r.top + r.height - Math.min(TIP_INSET, r.height / 2), innerHeight - ARROW_BOX.height),
  };
};

const leave = () => {
  G.at = G.scene?.at ?? G.at;
  G.scene?.stop();
  G.scene = null;
};

const idle = (scene) => {
  clearTimeout(scene.timer);
  scene.timer = setTimeout(() => {
    if (G.scene === scene) leave();
  }, POINTER_IDLE_MS);
};

const show = (e) => {
  const from = G.scene?.at ?? G.at ?? { x: innerWidth / 2, y: innerHeight };
  leave();
  const [mark, arrow] = [drawMark(e), drawArrow()];
  const scene = { at: tipOf(e), isHeld: false, timer: 0 };
  const follow = () => {
    if (!get(e, 'isConnected')) return;
    mark.place();
    scene.at = tipOf(e);
    arrow.place(scene.at, 0);
  };
  const watch = setInterval(() => {
    if (get(e, 'isConnected')) return;
    if (scene.isHeld) leave();
    mark.host.remove();
  }, 250);
  scene.dropMark = () => mark.host.remove();
  scene.stop = () => {
    clearInterval(watch);
    clearTimeout(scene.timer);
    removeEventListener('scroll', follow, true);
    removeEventListener('resize', follow);
    [mark, arrow].forEach(({ host }) => host.remove());
  };
  mark.place();
  arrow.place(from, 0);
  get(document, 'documentElement').append(mark.host, arrow.host);
  [mark, arrow].forEach(({ host }) => raise(host));
  call(arrow.host, 'getBoundingClientRect');
  arrow.place(scene.at, isCalm() ? 0 : MOVE_MS);
  addEventListener('scroll', follow, true);
  addEventListener('resize', follow);
  G.scene = scene;
  return scene;
};

const outline = async (e) => {
  const scene = show(e);
  await sleep(600);
  if (!isEditable(e)) scene.dropMark();
  idle(scene);
};

const release = () => {
  if (!G.scene?.isHeld) return;
  G.scene.isHeld = false;
  G.scene.dropMark();
  idle(G.scene);
};

const hold = (e) => {
  show(e).isHeld = true;
};

const isFiling =
  ['fits', 'point', 'attach', 'hand', 'paste'].includes(op) ||
  (op === 'facts' && expect === 'attach');

const isLate = () => Number(deadline) > 0 && Date.now() > Number(deadline);
const target = ref ? elementOf(ref) : null;
const judged = target && isFiling ? (goalOf(target).field ?? target) : target;
let approved = null;

const pageStop = () => {
  if (isLate()) return 'late';
  return hasPassword() ? 'sign_in' : '';
};

const differenceOf = () => {
  if (!get(judged, 'isConnected')) return 'changed';
  const now = printOf(judged);
  if (now.sent !== approved.sent) return 'changed';
  if (now.named !== approved.named) return 'changed';
  return now.own === approved.own ? '' : 'reacted';
};

const isPageRead = watched === 'yes';

const hasNewWordsAround = () => {
  if (!['click', 'enter'].includes(op)) return false;
  if (wordsAround(judged) !== approved.around) return true;
  if (approved.dialog !== undefined && dialogPrintOf(signsInDialogs(judged)) !== approved.dialog)
    return true;
  return isPageRead && readingOf(judged).print !== approved.reading;
};

const stopOf = () => {
  const stopped = pageStop();
  if (stopped) return stopped;
  if (differenceOf()) return 'changed';
  if (hasNewWordsAround()) return 'changed';
  if (isFiling) return '';
  return hitOf(target).isClear ? '' : 'covered';
};

const reactionOf = () => {
  const stopped = pageStop() || differenceOf() || (hasNewWordsAround() ? 'changed' : '');
  if (stopped) return stopped;
  return hitOf(target).isClear ? '' : 'reacted';
};

const strictReactionOf = () => {
  const reaction = reactionOf();
  return reaction === 'reacted' ? 'changed' : reaction;
};

const settled = (e, reaction) => {
  if (reaction !== 'reacted') return { error: reaction };
  return asked || needsClick(e) ? { error: 'changed' } : { ok: true, isChanged: true };
};

const fire = (e, event) => call(e, 'dispatchEvent', event);
const focusOn = (e) => call(e, 'focus', { preventScroll: true });
const press = (e) => {
  if (get(e, 'click')) return call(e, 'click');
  return fire(
    e,
    new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window }),
  );
};

const pointAt = (e) => {
  const p = hitOf(e);
  const o = {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: p.x,
    clientY: p.y,
    button: 0,
    view: window,
  };
  fire(
    e,
    new PointerEvent('pointerdown', {
      ...o,
      buttons: 1,
      pointerId: 1,
      isPrimary: true,
      pointerType: 'mouse',
    }),
  );
  if (fire(e, new MouseEvent('mousedown', { ...o, buttons: 1 }))) focusOn(e);
  fire(
    e,
    new PointerEvent('pointerup', { ...o, pointerId: 1, isPrimary: true, pointerType: 'mouse' }),
  );
  fire(e, new MouseEvent('mouseup', o));
};

const click = (e) => {
  pointAt(e);
  const reaction = reactionOf();
  if (reaction) return settled(e, reaction);
  press(e);
  return { ok: true };
};

const activeOf = (e) => {
  let active = get(get(e, 'ownerDocument'), 'activeElement');
  while (active) {
    const deeper = get(active, 'shadowRoot')?.activeElement;
    if (!deeper) break;
    active = deeper;
  }
  return active;
};

const flat = (text) => clean(text, Infinity);

const bare = (text) => text.replace(/\s+/g, '');

const exact = (text) => text.replace(/\r\n?/g, '\n');

const sameFor = (e, to) => {
  if (!get(e, 'isContentEditable')) return exact;
  return to === 'end' ? bare : flat;
};

const readBack = async (e, wanted, read, same) => {
  await sleep(80);
  if (!get(e, 'isConnected')) return { ok: true };
  const text = read(e);
  const isAsTyped = same(text) === same(wanted);
  return { ok: true, field: { text: capped(text), characters: [...text].length, isAsTyped } };
};

const canPlaceCaret = (e, to) => {
  if (get(e, 'isContentEditable')) {
    const selection = call(get(e, 'ownerDocument'), 'getSelection');
    selection.selectAllChildren(e);
    if (to === 'all') return true;
    if (selection.rangeCount === 0) return to === '';
    selection.collapseToEnd();
    return true;
  }
  e.select?.();
  if (to !== 'end') return true;
  try {
    e.setSelectionRange(e.value.length, e.value.length);
    return true;
  } catch {
    return false;
  }
};

const PICKED_TYPES = ['date', 'time', 'datetime-local', 'month', 'week'];

const isPicked = (e) => isTag(e, 'input') && PICKED_TYPES.includes(get(e, 'type'));

const pickMoment = (e, text, to) => {
  if (to === 'end') return { error: 'no_end' };
  const held = e.value;
  e.value = text;
  if (e.value === '' && text !== '') {
    e.value = held;
    return { error: 'wrong_format' };
  }
  fire(e, new Event('input', { bubbles: true, composed: true }));
  fire(e, new Event('change', { bubbles: true }));
  return readBack(e, text, wholeOf, exact);
};

const type = async (e, text, to) => {
  if (!isEditable(e)) return { error: 'not_typable' };
  const held = rawOf(e);
  if ((held.trim() !== '' || holdsMore(e)) && to === '') return { error: 'holds_text' };
  focusOn(e);
  if (activeOf(e) !== e) return { error: 'not_focused' };
  const stopped = strictReactionOf();
  if (stopped) return { error: stopped };
  if (isPicked(e)) return pickMoment(e, text.trim(), to);
  if (!canPlaceCaret(e, to)) return { error: 'no_end' };
  const didType =
    text === ''
      ? call(get(e, 'ownerDocument'), 'execCommand', 'delete')
      : call(get(e, 'ownerDocument'), 'execCommand', 'insertText', false, text);
  if (!didType) return { error: 'not_typable' };
  return readBack(e, to === 'end' ? `${held}${text}` : text, wholeOf, sameFor(e, to));
};

const optionOf = (e, option) => {
  const wanted = clean(option).toLowerCase();
  if (!isTag(e, 'select') || wanted === '') return null;
  const named = [...e.options].map((o) => ({ o, text: clean(o.text).toLowerCase() }));
  const hit =
    named.find(({ text }) => text === wanted) ?? named.find(({ text }) => text.includes(wanted));
  return hit?.o ?? null;
};

const choose = (e, option) => {
  if (!isTag(e, 'select')) return { error: 'not_choosable' };
  const hit = optionOf(e, option);
  if (!hit) return { error: 'no_option' };
  focusOn(e);
  const stopped = strictReactionOf();
  if (stopped) return { error: stopped };
  e.value = hit.value;
  e.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  e.dispatchEvent(new Event('change', { bubbles: true }));
  return readBack(e, hit.text, valueOf, flat);
};

const entered = (e) => {
  const reaction = isEditable(e) ? strictReactionOf() : reactionOf();
  if (reaction) return settled(e, reaction);
  if (!isEditable(e)) {
    press(e);
    return { ok: true };
  }
  const read = readForm(e);
  if (read && isTag(e, 'input')) call(read.form, 'requestSubmit', read.submit ?? undefined);
  return { ok: true };
};

const enter = (e) => {
  focusOn(e);
  const refocused = strictReactionOf();
  if (refocused) return { error: refocused };
  const k = {
    key: 'Enter',
    code: 'Enter',
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true,
    composed: true,
  };
  const isOpen = fire(e, new KeyboardEvent('keydown', k));
  fire(e, new KeyboardEvent('keypress', k));
  const done = isOpen ? entered(e) : { ok: true };
  if (done.error) return done;
  fire(e, new KeyboardEvent('keyup', k));
  return done;
};

const stepOf = (to, height) => ({
  top: (to === 'up' ? -1 : 1) * Math.round(height * 0.8),
  behavior: 'instant',
});

const isScroller = (e) =>
  isElement(e) && ['auto', 'scroll', 'overlay'].includes(getComputedStyle(e).overflowY);

const didMove = (box, to) => {
  const from = get(box, 'scrollTop');
  call(box, 'scrollBy', stepOf(to, get(box, 'clientHeight')));
  return get(box, 'scrollTop') !== from;
};

const scroll = (e, to) => {
  if (e) {
    call(e, 'scrollIntoView', { block: 'center', inline: 'center', behavior: 'instant' });
    return { ok: true };
  }
  const centre = elementAt(innerWidth / 2, innerHeight / 2);
  const hasMoved = pathOf(centre)
    .filter(isScroller)
    .some((box) => didMove(box, to));
  if (hasMoved) return { ok: true, isChanged: true };
  window.scrollBy(stepOf(to, innerHeight));
  return { ok: true };
};

const MAX_LISTED = 200;
const FIRST_LISTED = 40;
const BEHIND = 10;

const keptOf = (seen) => {
  if (seen.length <= MAX_LISTED) return seen;
  const first = seen.slice(0, FIRST_LISTED);
  const rest = seen.slice(FIRST_LISTED);
  const inView = rest.findIndex((e) => rectOnTopOf(e).top + rectOnTopOf(e).height > 0);
  const room = MAX_LISTED - FIRST_LISTED;
  const from = within((inView === -1 ? rest.length : inView) - BEHIND, rest.length - room);
  return [...first, ...rest.slice(from, from + room)];
};

if (!['release', 'leave', 'unstage'].includes(op) && location.origin !== site)
  return json({ error: 'away' });

if (op === 'controls' && ref) {
  if (!target || !isListable(target)) return json({ page: pageOf(), error: 'gone' });
  const facts = { ref, ...factsOf(target, true) };
  const value = capped(wholeOf(target)) || facts.value;
  return json({ page: pageOf(), controls: [{ ...facts, value }] });
}

if (op === 'controls') {
  const seen = rootsOf(document)
    .flatMap((r) => queryAll(r, '*'))
    .filter(isListable);
  const kept = keptOf(seen).map((e) => ({ ref: refFor(e), ...factsOf(e, true) }));
  return json({ page: pageOf(), controls: kept, isCut: seen.length > kept.length });
}

if (op === 'page') return json({ page: pageOf() });

if (op === 'facts') {
  const page = pageOf();
  if (!target) return json({ page, control: null, bound: '' });
  const facts = factsOf(judged);
  const reading = isPageRead ? readingOf(judged) : null;
  const changed = isFiling ? {} : changeOf(target, text, to);
  const control = {
    ref,
    ...facts,
    name: facts.name || nameOf(target),
    whole: capped(wholeOf(judged)),
    picks: clean(optionOf(target, option)?.text),
    ...changed,
    reading: reading?.facts ?? null,
  };
  const print = { ...printOf(judged), reading: reading?.print, dialog: reading?.dialog };
  return json({ page, control, bound: keep(print) });
}

if (op === 'leave') {
  leave();
  return json({ ok: true });
}

if (op === 'release') {
  release();
  return json({ ok: true });
}

if (op === 'unstage') {
  unstage(to);
  return json({ ok: true });
}

if (op === 'landed') return json(landed());

if (ref && !target) return json({ error: 'gone' });

if (op === 'hold') {
  hold(markOf(target));
  return json({ ok: true });
}

const blocked = pageStop();
if (blocked) return json({ error: blocked });

if (op === 'stage') {
  stage(to, option, text);
  return json({ ok: true });
}

if (op !== 'scroll') {
  if (!target) return json({ error: 'gone' });
  const wanted = JSON.parse(expect || '{}');
  if (wanted.href !== location.href) return json({ error: 'moved' });
  approved = G.prints.get(wanted.print) ?? null;
  if (!approved) return json({ error: 'changed' });
  const stopped = stopOf();
  if (stopped) return json({ error: stopped });
}

if (op === 'outline') {
  await outline(target);
  return json({ ok: true });
}

if (op === 'point') {
  const mark = markOf(target);
  call(mark, 'scrollIntoView', { block: 'center', inline: 'center', behavior: 'instant' });
  await outline(mark);
  return json({ ok: true });
}

if (op === 'fits') return json(fits(target, JSON.parse(text)));

const before = pageOf();
const doers = {
  click: () => click(target),
  type: () => type(target, text, to),
  choose: () => choose(target, option),
  enter: () => enter(target),
  scroll: () => scroll(target, to),
  attach: () => attach(target, JSON.parse(text), { key: to, wanted: option }),
  hand: () => hand(target, JSON.parse(text), { key: to }),
};
const run = await doers[op]?.();
if (!run) return json({ error: 'op' });
if (run.error) return json(run);
return json({ ...run, before, after: pageOf() });
