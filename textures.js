// The hand-painted surfaces (tex/*.webp). They are near white, so the colour underneath still counts. If one fails to load, the simple drawn version stays
// One boot in ten, every blob is purple. Nobody knows why. (Add #purple or #green to the address to choose)
export const PURPLE = /purple/.test(location.hash) || (!/green/.test(location.hash) && Math.random() < .1);
// And one boot in twenty they are... rounder at the back. (#caked to choose)
export const CAKED = /caked/.test(location.hash) || Math.random() < .05;
// the blob greens with green and blue swapped, which makes a purple just as bright
export const gooHex = h => PURPLE ? '#' + h.slice(1, 3) + h.slice(5, 7) + h.slice(3, 5) : h, gooOut = PURPLE ? 'gl_FragColor=vec4(c.rbg,1.);' : 'gl_FragColor=vec4(c,1.);';
if (PURPLE) document.querySelectorAll('#count svg path').forEach(p => p.setAttribute('fill', gooHex(p.getAttribute('fill'))));
const names = ['rock', 'grass', 'plant', 'wood', 'iron', 'card', 'plaster', 'armor', 'tape', 'space', 'planet', 'moon'], pics = {};
await Promise.all(names.map(async n => { const i = new Image(); i.src = new URL(`./tex/${n}.webp`, import.meta.url).href; try { await i.decode(); pics[n] = i; } catch { /* keep the simple one */ } }));
// cover a whole canvas with one of them
export const cover = (g, n, W, H) => { if (pics[n]) g.drawImage(pics[n], 0, 0, W, H); };
// lay one over what is already painted: px = how wide the whole picture is, dx/dy move it, turn makes the grain run sideways
export const skin = (g, n, x, y, w, h, { px = 512, dx = 0, dy = 0, turn = false, a = 1 } = {}) => { if (!pics[n]) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = a; const p = g.createPattern(pics[n], 'repeat'), m = new DOMMatrix().translateSelf(x + dx, y + dy); if (turn) m.rotateSelf(90); m.scaleSelf(px / pics[n].width); p.setTransform(m); g.fillStyle = p; g.fillRect(x, y, w, h); g.restore(); };
export const hasPics = () => !!pics.plaster;
export const picture = n => pics[n];
