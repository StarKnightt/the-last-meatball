// Scans and photos that belong to the page (all CC0, listed in CREDITS.md). They are inlined by vite as data, so the page still opens from disk.
//   import wood from '../assets/wood.webp?inline'; const t = picture(wood, { colour: true });
// The texture is there at once (one grey point) and gets its content while the page loads; loaded() waits for all of them.
import * as THREE from 'three';

const waiting = [];
/** colour: a photo in sRGB (the card turns it into linear light); false for normal and roughness maps. */
export function picture(url, { colour = false, repeat = true, aniso = 8, flip = false } = {}) {
  const t = new THREE.Texture(); t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.flipY = flip; if (typeof createImageBitmap === 'undefined') return t;
  waiting.push((async () => { const b = await (await fetch(url)).blob(); t.image = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: flip ? 'flipY' : 'none' }); t.flipY = false; t.needsUpdate = true; })()); return t;
}
/** Anything else that has to be there before the first picture. */
export const wait = (p) => { waiting.push(p); return p; };
export const loaded = async () => { while (waiting.length) await waiting.shift(); };
