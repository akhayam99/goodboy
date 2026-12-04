const HEADER_BYTES = 6;
const ENTRY_BYTES = 16;
const ICON_TYPE = 1;
const COLOR_PLANES = 1;
const BITS_PER_PIXEL = 32;
const FULL_BYTE_SIZE = 256;

export const createIco = ({ images }) => {
  const header = Buffer.alloc(HEADER_BYTES);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(ICON_TYPE, 2);
  header.writeUInt16LE(images.length, 4);
  const firstOffset = HEADER_BYTES + ENTRY_BYTES * images.length;
  const offsets = images.reduce(
    (list, image, index) => [
      ...list,
      index === 0 ? firstOffset : list[index - 1] + images[index - 1].png.length,
    ],
    [],
  );
  const entries = images.map(({ size, png }, index) => {
    const entry = Buffer.alloc(ENTRY_BYTES);
    const byteSize = size >= FULL_BYTE_SIZE ? 0 : size;
    entry.writeUInt8(byteSize, 0);
    entry.writeUInt8(byteSize, 1);
    entry.writeUInt16LE(COLOR_PLANES, 4);
    entry.writeUInt16LE(BITS_PER_PIXEL, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offsets[index], 12);
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map(({ png }) => png)]);
};
