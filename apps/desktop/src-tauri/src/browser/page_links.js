(function () {
  try {
    const HEADING = 'h1,h2,h3,h4,h5,h6,[role="heading"]';
    const MAX = 400;
    const TITLE = 300;
    const words = (value) => (value || '').replace(/\s+/g, ' ').trim().slice(0, TITLE);
    const height = window.innerHeight;
    const found = [];
    const anchors = document.querySelectorAll('a[href]');
    for (let index = 0; index < anchors.length && found.length < MAX; index += 1) {
      const anchor = anchors[index];
      const box = anchor.getBoundingClientRect();
      const heading = anchor.closest(HEADING) || anchor.querySelector(HEADING);
      const title =
        words(heading === null ? anchor.innerText : heading.innerText) ||
        words(anchor.getAttribute('aria-label')) ||
        words(anchor.getAttribute('title'));
      const isDrawn = box.width > 1 && box.height > 1;
      if (isDrawn && title !== '' && getComputedStyle(anchor).visibility !== 'hidden') {
        found.push({
          title,
          url: anchor.href,
          isHeading: heading !== null,
          isInView: box.bottom > 0 && box.top < height,
        });
      }
    }
    return JSON.stringify({ url: location.href, links: found });
  } catch (error) {
    return '';
  }
})();
