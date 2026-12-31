const drawOutline = (e) => {
  const [host, box] = ['div', 'div'].map((tag) => call(document, 'createElement', tag));
  box.style.cssText =
    'position:absolute;inset:-2px;outline:2px solid #1a73e8;border-radius:4px;box-sizing:border-box';
  host.attachShadow({ mode: 'closed' }).append(box);
  const place = () => {
    const r = call(e, 'getBoundingClientRect');
    host.style.cssText = `all:initial;position:fixed;pointer-events:none;z-index:2147483647;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  };
  place();
  get(document, 'documentElement').append(host);
  return { host, place };
};

const outline = async (e) => {
  const { host } = drawOutline(e);
  await sleep(600);
  host.remove();
};

const release = () => {
  G.held?.stop();
  G.held = null;
};

const hold = (e) => {
  release();
  const { host, place } = drawOutline(e);
  addEventListener('scroll', place, true);
  addEventListener('resize', place);
  const watch = setInterval(() => {
    if (!get(e, 'isConnected')) release();
  }, 250);
  G.held = {
    stop: () => {
      clearInterval(watch);
      removeEventListener('scroll', place, true);
      removeEventListener('resize', place);
      host.remove();
    },
  };
};

const isLate = () => Number(deadline) > 0 && Date.now() > Number(deadline);
const target = ref ? elementOf(ref) : null;
let approved = null;

const pageStop = () => {
  if (isLate()) return 'late';
  return hasPassword() ? 'sign_in' : '';
};

const differenceOf = () => {
  if (!get(target, 'isConnected')) return 'changed';
  const now = printOf(target);
  if (now.sent !== approved.sent) return 'changed';
  if (now.named !== approved.named) return 'changed';
  return now.own === approved.own ? '' : 'reacted';
};

const stopOf = () => {
  const stopped = pageStop();
  if (stopped) return stopped;
  if (differenceOf()) return 'changed';
  return hitOf(target).isClear ? '' : 'covered';
};

const reactionOf = () => {
  const stopped = pageStop() || differenceOf();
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

const click = (e) => {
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
  const reaction = reactionOf();
  if (reaction) return settled(e, reaction);
  press(e);
  return { ok: true };
};

const activeOf = () => {
  let active = get(document, 'activeElement');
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
    getSelection().selectAllChildren(e);
    if (to === 'all') return true;
    if (getSelection().rangeCount === 0) return to === '';
    getSelection().collapseToEnd();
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

const type = async (e, text, to) => {
  if (!isEditable(e)) return { error: 'not_typable' };
  const held = rawOf(e);
  if ((held.trim() !== '' || holdsMore(e)) && to === '') return { error: 'holds_text' };
  focusOn(e);
  if (activeOf() !== e) return { error: 'not_focused' };
  const stopped = strictReactionOf();
  if (stopped) return { error: stopped };
  if (!canPlaceCaret(e, to)) return { error: 'no_end' };
  const didType =
    text === ''
      ? call(document, 'execCommand', 'delete')
      : call(document, 'execCommand', 'insertText', false, text);
  if (!didType) return { error: 'not_typable' };
  return readBack(e, to === 'end' ? `${held}${text}` : text, wholeOf, sameFor(e, to));
};

const choose = (e, option) => {
  if (!isTag(e, 'select')) return { error: 'not_choosable' };
  const wanted = clean(option).toLowerCase();
  const hit =
    [...e.options].find((o) => clean(o.text).toLowerCase() === wanted) ??
    [...e.options].find((o) => clean(o.text).toLowerCase().includes(wanted));
  if (!hit || wanted === '') return { error: 'no_option' };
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

if (op !== 'release' && location.origin !== site) return json({ error: 'away' });

if (op === 'controls' && ref) {
  if (!target || !isSeen(target)) return json({ page: pageOf(), error: 'gone' });
  const facts = { ref, ...factsOf(target, true) };
  const value = capped(wholeOf(target)) || facts.value;
  return json({ page: pageOf(), controls: [{ ...facts, value }] });
}

if (op === 'controls') {
  const seen = rootsOf(document)
    .flatMap((r) => queryAll(r, SELECTOR))
    .filter(isSeen);
  const kept = seen.slice(0, 200).map((e) => ({ ref: refFor(e), ...factsOf(e, true) }));
  return json({ page: pageOf(), controls: kept, isCut: seen.length > kept.length });
}

if (op === 'page') return json({ page: pageOf() });

if (op === 'facts') {
  const page = pageOf();
  if (!target) return json({ page, control: null, bound: '' });
  const control = { ref, ...factsOf(target), whole: capped(wholeOf(target)) };
  return json({ page, control, bound: keep(printOf(target)) });
}

if (op === 'release') {
  release();
  return json({ ok: true });
}

if (ref && !target) return json({ error: 'gone' });

if (op === 'hold') {
  hold(target);
  return json({ ok: true });
}

const blocked = pageStop();
if (blocked) return json({ error: blocked });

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

const before = pageOf();
const doers = {
  click: () => click(target),
  type: () => type(target, text, to),
  choose: () => choose(target, option),
  enter: () => enter(target),
  scroll: () => scroll(target, to),
};
const run = await doers[op]?.();
if (!run) return json({ error: 'op' });
if (run.error) return json(run);
return json({ ...run, before, after: pageOf() });
