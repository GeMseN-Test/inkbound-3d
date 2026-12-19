// INKBOUND 3D world: one continuous midnight aquarium, 24 x 42 metres,
// three galleries. Layout and detection numbers follow the Codex design;
// palette and the near-miss cover peek follow the ChatGPT concept image.
'use strict';
const PAL = {
  hall:'#082535', wall:'#0d3a52', wallTrim:'#00d9f5', floor:'#0a2e42',
  water:'#00d9f5', glass:'#35c8e8', octopus:'#ff681c', octoLight:'#ffb18a',
  mask:'#171421', guard:'#23376b', guardTrim:'#375979', gold:'#ffc34d',
  flash:'#ffd45a', cctv:'#ff3657', exit:'#35ff96', ink:'#ad54ff',
  pearl:'#fff6e8', coral:'#ff7fa5', coral2:'#ff9a3d', kelp:'#1fae6b',
  rock:'#31556b', sand:'#c9b083', skin:'#f2b98a', white:'#f4fbff',
};
// Solid cover: blocks movement, sight and the rendered cone alike.
// {x,z centre, hw/hd half extents, h height, kind for drawing}
const BLOCKERS = [
  // Gallery 1 — Whale Shark Hall (z 0..14): big tank left, kiosks right
  {x:-8.2,z:7, hw:3.4,hd:5.5,h:4.6,kind:'sharkTank'},
  {x:4.6,z:5.5, hw:1.6,hd:0.9,h:2.3,kind:'kiosk'},
  {x:8.2,z:10, hw:1.6,hd:0.9,h:2.3,kind:'kiosk'},
  {x:-1.5,z:11.5, hw:1.1,hd:0.8,h:1.5,kind:'rock'},
  {x:10.4,z:3.5, hw:1.0,hd:1.6,h:3.4,kind:'tankSmall'},
  // Gallery 2 — Jellyfish Rotunda (z 14..28): round tank in the middle
  {x:0,z:21, hw:3.1,hd:3.1,h:4.0,kind:'jellyTank'},
  {x:-8.6,z:17, hw:1.7,hd:0.9,h:2.3,kind:'kiosk'},
  {x:8.6,z:25, hw:1.7,hd:0.9,h:2.3,kind:'kiosk'},
  {x:-8.8,z:26.5, hw:1.2,hd:1.2,h:1.6,kind:'rock'},
  {x:9.2,z:16.5, hw:1.1,hd:1.8,h:3.4,kind:'tankSmall'},
  // Gallery 3 — Security Atrium (z 28..42): plinths, pearl vault, exit
  {x:-4.5,z:33, hw:1.3,hd:1.3,h:1.7,kind:'plinth'},
  {x:4.5,z:33, hw:1.3,hd:1.3,h:1.7,kind:'plinth'},
  {x:0,z:36.5, hw:1.8,hd:1.1,h:1.25,kind:'pearlVault'},
  {x:-8.8,z:38.5, hw:1.5,hd:0.9,h:2.3,kind:'kiosk'},
  {x:8.8,z:30.5, hw:1.5,hd:0.9,h:2.3,kind:'kiosk'},
  {x:-9.5,z:30, hw:1.0,hd:1.6,h:3.4,kind:'tankSmall'},
];
// Kelp beds: press E inside to hide, eyes peeking out.
const KELP = [
  {x:-3.4,z:4.2,r:1.7},{x:7.6,z:13.2,r:1.7},{x:-6.8,z:15.8,r:1.8},
  {x:6.4,z:20.5,r:1.7},{x:-7.2,z:24.8,r:1.8},{x:7.4,z:35.5,r:1.8},
  {x:-6.6,z:40.2,r:1.6},
];
const PEARL = { x: 0, z: 36.5 };
const EXIT = { x: 0, z: 41.6 };
const GALLERIES = [
  { until: 14, name: 'Whale Shark Hall' },
  { until: 28, name: 'Jellyfish Rotunda' },
  { until: 99, name: 'Security Atrium' },
];
// Guard patrols (waypoint loops), CCTV sweep posts.
function makeGuards() {
  return [
    { pts:[[-2.5,10.5],[6,10.5],[6,7.5],[-2.5,7.5]], i:0, x:-2.5,z:10.5, a:Math.PI/2, state:'patrol', wait:0, tx:0,tz:0, seen:0 },
    { pts:[[-7.5,20],[-7.5,25.5],[-4.8,25.5],[-4.8,20]], i:0, x:-7.5,z:20, a:0, state:'patrol', wait:0, tx:0,tz:0, seen:0 },
    { pts:[[7.5,18],[4.9,18],[4.9,23.5],[7.5,23.5]], i:0, x:7.5,z:18, a:-Math.PI/2, state:'patrol', wait:0, tx:0,tz:0, seen:0 },
    { pts:[[-6,36.5],[-6,31.5],[6,31.5],[6,36.5]], i:0, x:-6,z:36.5, a:0, state:'patrol', wait:0, tx:0,tz:0, seen:0 },
    { pts:[[3.4,39.8],[-3.4,39.8]], i:0, x:3.4,z:39.8, a:-Math.PI/2, state:'patrol', wait:0, tx:0,tz:0, seen:0 },
  ];
}
function makeCctv() {
  return [
    { x:-11.2,z:12.5, base:2.55, phase:0.0 },
    { x:11.2,z:20.5, base:-1.85, phase:2.1 },
    { x:-11.2,z:34, base:2.35, phase:4.0 },
    { x:11.2,z:38, base:-2.35, phase:1.2 },
  ].map(c => ({ ...c, a:c.base, seen:0 }));
}
const GUARD_RANGE = 8.5, GUARD_HALF = 29 * Math.PI/180;   // 58 degree cone
const CCTV_RANGE = 9.5, CCTV_HALF = 23 * Math.PI/180;     // 46 degree cone

const S = {};
function resetGame(keepStats) {
  S.player = { x:-1.8, z:2.6, a:0.35, vx:0, vz:0, hidden:false, kelp:-1,
               sneak:false, moving:false, blink:0, carry:false };
  S.guards = makeGuards(); S.cctv = makeCctv();
  S.eye = 0; S.eyeIdle = 0; S.alarm = false; S.caught = 0;
  S.ink = 2; S.inkTimer = 0; S.decoy = null; S.pearlTaken = false;
  S.checkpoint = { x:-1.8, z:2.6, gallery:0 };
  S.time = keepStats ? S.time : 0;
  S.captures = keepStats ? S.captures : 0;
  S.doubles = keepStats ? S.doubles : 0;
  S.won = false; S.paused = false; S.help = false; S.msg = ''; S.msgT = 0;
  S.shake = 0; S.flashRed = 0;
}
resetGame(false);
function galleryOf(z) { return GALLERIES.findIndex(g => z < g.until); }
function collide(x, z, r) {
  x = clamp(x, -11.3 + r, 11.3 - r); z = clamp(z, 0.7 + r, 41.9 - r);
  for (const b of BLOCKERS) {
    const dx = x - clamp(x, b.x-b.hw, b.x+b.hw);
    const dz = z - clamp(z, b.z-b.hd, b.z+b.hd);
    const d2 = dx*dx + dz*dz;
    if (d2 < r*r) {
      if (d2 > 1e-6) { const d = Math.sqrt(d2); x += dx/d*(r-d); z += dz/d*(r-d); }
      else z = b.z + b.hd + r;
    }
  }
  return [x, z];
}
function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI*2);
  if (d > Math.PI) d -= Math.PI*2; if (d < -Math.PI) d += Math.PI*2;
  return a + d * clamp(t, 0, 1);
}
function angleDiff(a, b) {
  let d = Math.abs((a - b) % (Math.PI*2));
  return d > Math.PI ? Math.PI*2 - d : d;
}
// How strongly an observer at (ox,oz) facing a sees point (px,pz):
// 0 = unseen, otherwise a fill rate per second for the EYE meter.
function sightRate(ox, oz, a, range, half, baseFill, px, pz, sneak) {
  const dx = px-ox, dz = pz-oz, dist = Math.hypot(dx, dz);
  if (dist > range) return 0;
  if (angleDiff(Math.atan2(dx, dz), a) > half) return 0;
  if (losBlocked(ox, oz, px, pz, BLOCKERS)) return 0;
  let rate = baseFill * (1.25 - 0.55 * dist / range);
  if (dist < 3) rate *= 1.5;
  if (sneak) rate *= 0.6;
  return rate;
}
