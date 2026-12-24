const drawOutline = (e) => {
  const host = document.createElement('div');
  const box = document.createElement('div');
  box.style.cssText =
    'position:absolute;inset:-2px;outline:2px solid #1a73e8;border-radius:4px;box-sizing:border-box';
  host.attachShadow({ mode: 'closed' }).append(box);
  const place = () => {
    const r = e.getBoundingClientRect();
    host.style.cssText = `all:initial;position:fixed;pointer-events:none;z-index:2147483647;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  };
  place();
  document.documentElement.append(host);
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
    if (!e.isConnected) release();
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
let approved = '';

const pageStop = () => {
  if (isLate()) return 'late';
  return hasPassword() ? 'sign_in' : '';
};

const stopOf = () => {
  const stopped = pageStop();
  if (stopped) return stopped;
  if (!target.isConnected || rawPrintOf(target) !== approved) return 'changed';
  return hitOf(target).isClear ? '' : 'covered';
};

const reactionOf = () => {
  const stopped = stopOf();
  return stopped === 'covered' ? 'changed' : stopped;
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
  e.dispatchEvent(
    new PointerEvent('pointerdown', {
      ...o,
      buttons: 1,
      pointerId: 1,
      isPrimary: true,
      pointerType: 'mouse',
    }),
  );
  e.dispatchEvent(new MouseEvent('mousedown', { ...o, buttons: 1 }));
  e.focus?.({ preventScroll: true });
  e.dispatchEvent(
    new PointerEvent('pointerup', { ...o, pointerId: 1, isPrimary: true, pointerType: 'mouse' }),
  );
  e.dispatchEvent(new MouseEvent('mouseup', o));
  const stopped = reactionOf();
  if (stopped) return { error: stopped };
  e.click();
  return { ok: true };
};

const activeOf = () => {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
};

const type = (e, text) => {
  if (!isEditable(e)) return { error: 'not_typable' };
  e.focus({ preventScroll: true });
  if (activeOf() !== e) return { error: 'not_focused' };
  const stopped = reactionOf();
  if (stopped) return { error: stopped };
  if (e.isContentEditable) getSelection().selectAllChildren(e);
  else e.select?.();
  const didType = document.execCommand('insertText', false, text);
  return didType ? { ok: true } : { error: 'not_typable' };
};

const choose = (e, option) => {
  if (e.tagName !== 'SELECT') return { error: 'not_choosable' };
  const wanted = clean(option).toLowerCase();
  const hit =
    [...e.options].find((o) => clean(o.text).toLowerCase() === wanted) ??
    [...e.options].find((o) => clean(o.text).toLowerCase().includes(wanted));
  if (!hit || wanted === '') return { error: 'no_option' };
  e.focus({ preventScroll: true });
  const stopped = reactionOf();
  if (stopped) return { error: stopped };
  e.value = hit.value;
  e.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  e.dispatchEvent(new Event('change', { bubbles: true }));
  return { ok: true };
};

const enter = (e) => {
  e.focus?.({ preventScroll: true });
  const refocused = reactionOf();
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
  const isOpen = e.dispatchEvent(new KeyboardEvent('keydown', k));
  e.dispatchEvent(new KeyboardEvent('keypress', k));
  if (isOpen) {
    const stopped = reactionOf();
    if (stopped) return { error: stopped };
    const read = readForm(e);
    if (isEditable(e) && !e.isContentEditable && e.tagName !== 'TEXTAREA' && read)
      read.form.requestSubmit(read.submit ?? undefined);
    else if (!isEditable(e)) e.click();
  }
  e.dispatchEvent(new KeyboardEvent('keyup', k));
  return { ok: true };
};

const scroll = (e, to) => {
  if (e) e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  else
    window.scrollBy({
      top: (to === 'up' ? -1 : 1) * Math.round(innerHeight * 0.8),
      behavior: 'instant',
    });
  return { ok: true };
};

if (op === 'controls') {
  const seen = rootsOf(document)
    .flatMap((r) => [...r.querySelectorAll(SELECTOR)])
    .filter(isSeen);
  const kept = seen.slice(0, 200).map((e) => ({ ref: refFor(e), ...factsOf(e, false) }));
  return json({ page: pageOf(), controls: kept, isCut: seen.length > kept.length });
}

if (op === 'page') return json({ page: pageOf() });

if (op === 'facts') {
  const page = pageOf();
  if (!target) return json({ page, control: null, bound: '' });
  const control = { ref, ...factsOf(target) };
  return json({ page, control, bound: await boundOf(rawPrintOf(target)) });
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
  approved = rawPrintOf(target);
  const wanted = JSON.parse(expect || '{}');
  const bound = await boundOf(approved);
  if (wanted.href !== location.href) return json({ error: 'moved' });
  if (bound !== expect) return json({ error: 'changed' });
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
  type: () => type(target, text),
  choose: () => choose(target, option),
  enter: () => enter(target),
  scroll: () => scroll(target, to),
};
const run = doers[op]?.();
if (!run) return json({ error: 'op' });
if (run.error) return json(run);
return json({ ...run, before, after: pageOf() });
