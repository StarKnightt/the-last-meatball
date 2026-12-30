// The recorded sounds, inlined, and how to cut them apart. MP3 because it is the only format that Chrome, Firefox and every Safari unpack
// (Ogg needs Safari 18.4, AAC is missing in free builds of Chromium). Browsers disagree by a few milliseconds where an MP3 begins,
// so each tape starts with a short click: everything is counted from there.
import near from '../assets/sound-near.mp3?inline';
import wide from '../assets/sound-wide.mp3?inline';
import list from '../assets/sound-list.js';

const bytes = (url) => { const s = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return b.buffer; };
/** Unpacks both tapes (the browser does it on another thread) and hands over (name, buffer). */
export async function unroll(c, put) {
  await Promise.all([[near, list.near], [wide, list.wide]].map(async ([url, names]) => {
    const tape = await new Promise((ok, no) => { const p = c.decodeAudioData(bytes(url), ok, no); p?.catch?.(no); }), sr = tape.sampleRate, chs = Array.from({ length: tape.numberOfChannels }, (_, i) => tape.getChannelData(i)); let click = 0, m = 0; for (let i = 0; i < sr * .2; i++) { const a = Math.abs(chs[0][i]); if (a > m) { m = a; click = i; } }
    for (const n in names) for (const [at, len, g] of names[n]) { const a = click + Math.round(at * sr), k = Math.round(len * sr), b = c.createBuffer(chs.length, k, sr); chs.forEach((x, i) => { const y = b.getChannelData(i), s = x.subarray(a, a + k); for (let j = 0; j < s.length; j++) y[j] = s[j] * g; }); put(n, b); }
  }));
}
