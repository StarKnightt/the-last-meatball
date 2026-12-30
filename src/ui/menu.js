// The words on the table: the start menu inside the plate, the pause menu, and the settings on the right side. One list is alive at a time.
// It works with the mouse, the arrow keys and Enter, a finger and a gamepad, and what is chosen can always be seen.
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
export class Menu {
  /** on: { move(entry, was), choose(entry) } so that the table can answer. */
  constructor(on = {}) { this.on = on; this.box = { plate: document.getElementById('plate-menu'), pause: document.getElementById('pause-menu'), side: document.getElementById('side-menu') }; this.open = []; this.at = 0; }
  get live() { return this.open.length > 0; }
  get top() { return this.open.at(-1); }
  /** where: 'plate', 'pause' or 'side'. items: { text, note, do, on (is this one set?), back }. text and note may be functions, they are asked again after every choice. */
  show(where, title, items, back = null) {
    const box = this.box[where], nav = el('nav'); box.replaceChildren(); if (title) box.append(el('h2', '', title)); const list = { where, box, items, back, at: 0, b: items.map((it, i) => { if (it.words) { const p = el('p', 'words'); for (const [a, b] of it.words) p.append(el('b', '', a), el('span', '', b)); nav.append(p); return null; } const b = el('button', 'it'); b.type = 'button'; b.append(el('i', 'drop'), el('span', 't'), el('small')); b.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch' && this.top === list) this.pick(i); }); b.addEventListener('click', (e) => { e.stopPropagation(); if (this.top !== list) { if (where === 'side') return; this.back(); } this.pick(i, true); this.choose(); }); nav.append(b); return b; }) };
    box.append(nav); this.open.push(list); document.body.classList.add('in-' + where); list.at = Math.max(0, items.findIndex((it) => it.on?.())); this.fresh(); this.pick(list.at, true); return list;
  }
  /** Writes the words again: something has changed. */
  fresh() { for (const l of this.open) l.items.forEach((it, i) => { const b = l.b[i]; if (!b) return; const say = (v) => (typeof v === 'function' ? v() : v) ?? ''; b.children[1].textContent = say(it.text); b.children[2].textContent = say(it.note); b.classList.toggle('set', !!it.on?.()); b.setAttribute('aria-pressed', it.on ? String(!!it.on()) : 'false'); if (!it.on) b.removeAttribute('aria-pressed'); }); }
  pick(i, quiet = false) { const l = this.top; if (!l) return; while (i < l.b.length && !l.b[i]) i++; if (!l.b[i]) return; const was = l.b[l.at]; if (was === l.b[i] && was?.classList.contains('on') && !quiet) return; l.at = i; for (const b of l.b) b?.classList.toggle('on', b === l.b[i]); l.b[i].focus({ preventScroll: true }); this.on.move?.(l.b[i], was, l.where, quiet); }
  step(d) { const l = this.top, can = l.b.map((b, i) => (b ? i : -1)).filter((i) => i >= 0), k = can.indexOf(l.at); if (can.length) this.pick(can[(k + d + can.length) % can.length]); }
  choose() { const l = this.top, it = l?.items[l.at]; if (!it?.do && !it?.back) return; this.on.choose?.(l.b[l.at], l.where); if (it.back) { this.back(); return; } it.do(); this.fresh(); }
  /** One list less. Returns false if there was nothing to go back from. */
  back() { const l = this.top; if (!l) return false; if (l.where !== 'side') { if (l.back) { l.back(); return true; } return false; } this.drop(); this.fresh(); this.pick(this.top?.at ?? 0, true); return true; }
  drop() { const l = this.open.pop(); if (!l) return; if (!this.open.some((o) => o.where === l.where)) { document.body.classList.remove('in-' + l.where); const b = l.box, k = [...b.children]; setTimeout(() => { if (b.children[0] === k[0] && !this.open.some((o) => o.box === b)) b.replaceChildren(); }, 300); } }
  close() { while (this.open.length) this.drop(); document.activeElement?.blur?.(); }
  /** Returns true if the key was for the menu. */
  key(code) { if (!this.live) return false; const d = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[code]; if (d) { this.step(d); return true; } if (code === 'Enter' || code === 'Space') { this.choose(); return true; } if (code === 'Escape' || code === 'Backspace' || code === 'ArrowLeft' && this.top.where === 'side') return this.back(); if (code === 'ArrowRight' && this.top.items[this.top.at]?.opens) { this.choose(); return true; } return code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Tab'; }
}
