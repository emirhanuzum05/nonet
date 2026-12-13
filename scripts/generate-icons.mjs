import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';

const svgPath = resolve('public/icon.svg');
const outDir = resolve('public/icons');

await mkdir(outDir, { recursive: true });

await sharp(svgPath).resize(192, 192).png().toFile(resolve(outDir, 'icon-192.png'));
await sharp(svgPath).resize(512, 512).png().toFile(resolve(outDir, 'icon-512.png'));
await sharp(svgPath).resize(180, 180).png().toFile(resolve(outDir, 'apple-touch-icon-180.png'));

const innerMaskable = await sharp(svgPath).resize(410, 410).png().toBuffer();
await sharp({
  create: {
    width: 512,
    height: 512,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 1 },
  },
})
  .composite([{ input: innerMaskable, gravity: 'center' }])
  .png()
  .toFile(resolve(outDir, 'icon-512-maskable.png'));

console.log('NONET ikonlari uretildi: public/icons/');