// INKBOUND 3D smoke checks: content, counts, offline guarantee.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond?'ok  ':'FAIL'), name); };
const read = p => readFileSync(join(root, p), 'utf8');
const engine = read('game/src/engine.js'), world = read('game/src/world.js');
const main = read('game/src/main.js'), html = read('game/index.html');
const readme = read('README.md');
ok('index loads engine/world/main', ['engine.js','world.js','main.js'].every(s=>html.includes(s)));
ok('real WebGL context', engine.includes("getContext('webgl'"));
ok('perspective camera', engine.includes('persp') && main.includes('M.persp'));
ok('depth buffer on', engine.includes('DEPTH_TEST'));
ok('volumetric cones clipped by cover', engine.includes('visionCone') && engine.includes('rayBox'));
ok('no network references in game', !/https?:\/\//.test((engine+world+main+html).replace(/xmlns='http:\/\/www\.w3\.org\/2000\/svg'/g,'')));
ok('no CDN / library import', !/three|cdn|import\s/.test(engine+main));
ok('3 galleries named', ['Whale Shark Hall','Jellyfish Rotunda','Security Atrium'].every(s=>world.includes(s)));
ok('5 guard patrols', (world.match(/pts:\[/g)||[]).length === 5);
ok('4 CCTV posts', (world.match(/base:/g)||[]).length === 4);
ok('7 kelp hiding beds', (world.match(/\{x:[-\d.]+,z:[\d.]+,r:/g)||[]).length === 7);
ok('guard cone 58deg/8.5m', world.includes('GUARD_RANGE = 8.5') && world.includes('29 * Math.PI/180'));
ok('cctv cone 46deg/9.5m', world.includes('CCTV_RANGE = 9.5') && world.includes('23 * Math.PI/180'));
ok('ink double mechanic', main.includes('inkDouble') && main.includes('ghost'));
ok('kelp hiding + eyes', main.includes('hidden') && main.includes('HIDDEN'));
ok('pearl + exit objective', main.includes('Moon Pearl') && main.includes('EXIT'));
ok('EYE meter HUD', html.includes('eyeFill') && main.includes('S.eye'));
ok('controls WASD/shift/E/space', ['keydown','shift','interact','inkDouble'].every(s=>main.includes(s)));
ok('caught + checkpoint', main.includes('capture()') && world.includes('checkpoint'));
ok('win rating', main.includes('GHOST OF THE REEF'));
ok('4 screenshot stages', [1,2,3,4].every(n=>main.includes(`n === ${n}`)));
ok('README has 4 make.fun badges', (readme.match(/make\.fun\/badge\//g)||[]).length === 4);
ok('README title says 3D', readme.includes('INKBOUND 3D'));
for (const f of ['main.ts','serve.ts','LICENSE','vendor/makefun-game.ts','game/styles.css'])
  ok('exists ' + f, existsSync(join(root, f)));
const shots = ['1-midnight-escape.jpg','2-kelp-hide.jpg','3-ink-double-3d.jpg','4-exit-run.jpg'];
for (const s of shots) {
  const p = join(root, 'screenshots', s);
  ok('screenshot ' + s, existsSync(p) && statSync(p).size > 20000 && statSync(p).size <= 262144);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
