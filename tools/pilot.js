// Runs inside the page. A player made of a list: [from this second, push right, push back]. The same pushes a keyboard gives.
window.__pilot = (keys) => (t) => { let k = keys[0]; for (const e of keys) if (t >= e[0]) k = e; return [k[1], k[2]]; };
window.__runs = { film: [[0,0,0],[0.62,-0.57,-0.71],[1.71,0.07,-0.09],[3.12,-0.14,-0.32],[4.48,-0.22,0.91],[6,-0.11,0.24],[8.68,0,0]], idle: [[0, 0, 0]] }; // film: found by tools/scout.mjs --after. Node and the page run it exactly alike: stab at 3.87 s, caught at 9.47 s
