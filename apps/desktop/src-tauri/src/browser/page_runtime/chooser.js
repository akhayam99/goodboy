const CHOOSER_SLOTS = 8;
const CHOOSER_MS = 600000;
const FIELD_TAG = '[object HTMLInputElement]';
const chosenFields = [];
const later = window.setTimeout;
const notLater = window.clearTimeout;
const applyTo = Reflect.apply;
const ownOf = Object.getOwnPropertyDescriptor;
let nextSlot = 0;

const typeGetter = window.HTMLInputElement && ownOf(window.HTMLInputElement.prototype, 'type');
const listen = window.EventTarget && window.EventTarget.prototype.addEventListener;
const unlisten = window.EventTarget && window.EventTarget.prototype.removeEventListener;

const slotOf = (field) => {
  for (let slot = 0; slot < CHOOSER_SLOTS; slot += 1) {
    if (chosenFields[slot] != null && chosenFields[slot].field === field) {
      return slot;
    }
  }
  return -1;
};

const emptySlot = (slot) => {
  const held = chosenFields[slot];
  if (held == null) {
    return;
  }
  chosenFields[slot] = null;
  applyTo(notLater, window, [held.timer]);
  applyTo(unlisten, held.field, ['change', held.end, true]);
  applyTo(unlisten, held.field, ['cancel', held.end, true]);
};

const holdField = (field) => {
  if (tagOf.call(field) !== FIELD_TAG || applyTo(typeGetter.get, field, []) !== 'file') {
    return;
  }
  emptySlot(slotOf(field));
  const slot = nextSlot;
  nextSlot = (slot + 1) % CHOOSER_SLOTS;
  emptySlot(slot);
  const letGo = () => quietly(() => emptySlot(slotOf(field)));
  const end = (event) => {
    if (event.isTrusted) {
      letGo();
    }
  };
  chosenFields[slot] = { field, end, timer: applyTo(later, window, [letGo, CHOOSER_MS]) };
  applyTo(listen, field, ['change', end, true]);
  applyTo(listen, field, ['cancel', end, true]);
};

const holdWhile = (proto, key) =>
  quietly(() => {
    const native = proto[key];
    if (typeof native !== 'function') {
      return;
    }
    proto[key] = new Proxy(native, {
      apply(target, self, args) {
        quietly(() => holdField(self));
        return applyTo(target, self, args);
      },
    });
  });

if (typeGetter != null && typeof Proxy === 'function') {
  holdWhile(window.HTMLElement.prototype, 'click');
  holdWhile(window.HTMLInputElement.prototype, 'showPicker');
}
