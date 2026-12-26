const SMOOTH_ATTRIBUTE = 'data-smooth';

const turnOn = () => {
  requestAnimationFrame(() => document.documentElement.setAttribute(SMOOTH_ATTRIBUTE, ''));
};

export const startSmoothScroll = () => {
  if (document.readyState === 'complete') {
    turnOn();
    return;
  }
  window.addEventListener('load', turnOn, { once: true });
};
