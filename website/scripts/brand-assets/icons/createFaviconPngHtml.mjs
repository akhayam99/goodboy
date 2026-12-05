export const createFaviconPngHtml = ({ svgSource, size }) => `<!doctype html>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0 }
  html, body { width: ${size}px; height: ${size}px; background: transparent; overflow: hidden }
  img { display: block; width: ${size}px; height: ${size}px }
</style>
<body><img alt="" src="data:image/svg+xml;base64,${Buffer.from(svgSource).toString('base64')}"></body>`;
