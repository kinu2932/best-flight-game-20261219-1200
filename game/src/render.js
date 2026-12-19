// Pseudo-3D chase renderer: dusk sky, storm sea, volcanic archipelago,
// harbour town, runway, gold mission rings, and the rescue seaplane itself.
// Everything is procedural canvas art — no images, no fonts, no network.
import { VIEW_W, VIEW_H, PALETTE, clamp, seededRandom } from './config.js';
import { VOLCANO, RUNWAY, LIGHTHOUSE, terrainHeight } from './world.js';

const FOCAL = 640;

export function makeCamera(plane, cockpit) {
  const back = cockpit ? 0 : 95;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    z: plane.z - Math.cos(plane.heading) * back,
    alt: plane.alt + (cockpit ? 6 : 30),
    heading: plane.heading,
    horizon: VIEW_H * 0.42 - plane.pitchVis * 85,
  };
}

export function projector(cam) {
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  return function project(x, z, alt = 0) {
    const dx = x - cam.x, dz = z - cam.z;
    const fwd = dx * sinH + dz * cosH;
    if (fwd < 12) return null;
    const right = dx * cosH - dz * sinH;
    const scale = FOCAL / fwd;
    return {
      x: VIEW_W / 2 + right * scale,
      y: cam.horizon + (cam.alt - alt) * scale,
      scale, fwd,
    };
  };
}

export function renderWorld(ctx, game, time) {
  const { plane, world } = game;
  const cam = makeCamera(plane, game.camera === 'cockpit');
  const project = projector(cam);
  drawSky(ctx, cam, time, game.lightning);
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.rotate(-plane.bank * 0.32);
  ctx.translate(-VIEW_W / 2, -VIEW_H / 2);
  drawSea(ctx, cam, project, time);
  drawIslands(ctx, world, project, time);
  drawTownAndTrees(ctx, world, project, plane);
  drawRunway(ctx, project, time);   // strip painted over vegetation, lights on top
  drawShipsAndLighthouse(ctx, world, project, time);
  drawSpires(ctx, world, project);
  drawMissionTargets(ctx, game, project, time);
  drawCrates(ctx, game, project);
  drawBirds(ctx, world, project, time);
  drawParticles(ctx, game, project);
  ctx.restore();
  drawStormClouds(ctx, cam, time, game);
  drawRain(ctx, game, time);
  if (game.lightning > 0.02) {
    ctx.fillStyle = `rgba(220,230,255,${game.lightning * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawLightningBolt(ctx, game.boltSeed);
  }
  if (game.camera === 'cockpit') drawCockpitFrame(ctx, game, time);
  else drawSeaplane(ctx, game, time);
  if (plane.damageFlash > 0) {
    ctx.fillStyle = `rgba(255,40,30,${plane.damageFlash * 0.22})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawSky(ctx, cam, time, lightning) {
  const g = ctx.createLinearGradient(0, 0, 0, cam.horizon + 130);
  g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.45, PALETTE.skyMid);
  g.addColorStop(0.78, PALETTE.skyLow); g.addColorStop(1, PALETTE.skyGlow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Low sun, fixed in the west; slides across the sky as you turn.
  const sunAngle = -2.25 - cam.heading;
  const sunX = VIEW_W / 2 + Math.sin(sunAngle) * 900;
  const sunY = cam.horizon - 46;
  if (sunX > -220 && sunX < VIEW_W + 220) {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 240);
    glow.addColorStop(0, 'rgba(255,220,150,0.95)');
    glow.addColorStop(0.25, 'rgba(255,160,80,0.55)');
    glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow; ctx.fillRect(sunX - 240, sunY - 240, 480, 480);
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(sunX, sunY, 40, 0, Math.PI * 2); ctx.fill();
  }
  // Early stars up top, banded dusk clouds.
  const rnd = seededRandom(77);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 90; i++) {
    const sx = rnd() * VIEW_W, sy = rnd() * cam.horizon * 0.5;
    ctx.fillRect(sx, sy, rnd() < 0.2 ? 2.4 : 1.3, 1.3);
  }
  for (let band = 0; band < 5; band++) {
    const y = 34 + band * 44 + Math.sin(time * 0.05 + band) * 4;
    ctx.fillStyle = band % 2 ? 'rgba(70,44,84,0.55)' : 'rgba(255,150,90,0.28)';
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 263 + band * 140 - cam.heading * 160 + time * (3 + band)) % (VIEW_W + 340)) - 170;
      ellipse(ctx, cx, y, 150 - band * 12, 15 + band * 2);
    }
  }
  if (lightning > 0.4) { ctx.fillStyle = 'rgba(200,215,255,0.18)'; ctx.fillRect(0, 0, VIEW_W, cam.horizon); }
}

function drawSea(ctx, cam, project, time) {
  const g = ctx.createLinearGradient(0, cam.horizon - 4, 0, VIEW_H);
  g.addColorStop(0, '#7a5a7e'); g.addColorStop(0.12, PALETTE.seaMid);
  g.addColorStop(0.55, PALETTE.seaDeep); g.addColorStop(1, '#0a2742');
  ctx.fillStyle = g;
  ctx.fillRect(-260, cam.horizon - 2, VIEW_W + 520, VIEW_H - cam.horizon + 260);
  // Sun glitter path + rolling wave bands.
  ctx.fillStyle = 'rgba(255,190,110,0.20)';
  for (let i = 0; i < 26; i++) {
    const y = cam.horizon + 8 + i * i * 0.62;
    if (y > VIEW_H) break;
    const w = 30 + i * 9 + Math.sin(time * 2 + i * 1.7) * 22;
    ctx.fillRect(VIEW_W / 2 - w / 2 + Math.sin(i * 2.3) * 30, y, w, 2.2);
  }
  ctx.strokeStyle = 'rgba(191,232,239,0.30)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 34; i++) {
    const y = cam.horizon + 14 + ((i * 53 + time * 26) % (VIEW_H - cam.horizon));
    const x = (i * 379) % VIEW_W;
    const len = 18 + (y - cam.horizon) * 0.22;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
  }
  // Whitecaps in the storm wind.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  const rnd = seededRandom(913);
  for (let i = 0; i < 70; i++) {
    const wx = rnd() * VIEW_W;
    const wy = cam.horizon + 20 + rnd() * (VIEW_H - cam.horizon - 30);
    const s = 2 + (wy - cam.horizon) / 46;
    ellipse(ctx, wx + Math.sin(time * 1.4 + i) * 6, wy, s * 2.4, s * 0.55);
  }
  void project;
}

function drawIslands(ctx, world, project, time) {
  const sorted = world.islands
    .map((isl) => ({ isl, p: project(isl.x, isl.z, 0) }))
    .filter((e) => e.p && e.p.fwd < 7200)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { isl, p } of sorted) {
    const rx = isl.r * p.scale, ry = rx * 0.30;
    if (p.x + rx < -80 || p.x - rx > VIEW_W + 80) continue;
    // Foam ring and sand shore.
    ctx.fillStyle = 'rgba(191,232,239,0.55)'; ellipse(ctx, p.x, p.y, rx * 1.05, ry * 1.12);
    ctx.fillStyle = PALETTE.sand; ellipse(ctx, p.x, p.y - 2 * p.scale, rx, ry);
    if (isl.volcano) { drawVolcano(ctx, isl, p, time); continue; }
    const lift = isl.h * p.scale;
    const g = ctx.createLinearGradient(0, p.y - lift - ry, 0, p.y);
    g.addColorStop(0, '#5da05a'); g.addColorStop(0.6, PALETTE.grass); g.addColorStop(1, PALETTE.grassDark);
    ctx.fillStyle = g;
    ellipse(ctx, p.x, p.y - lift * 0.55, rx * 0.86, ry * 0.95 + lift * 0.5);
    ctx.fillStyle = 'rgba(31,77,46,0.75)';
    ellipse(ctx, p.x - rx * 0.18, p.y - lift * 0.72, rx * 0.52, ry * 0.6 + lift * 0.34);
    ctx.fillStyle = 'rgba(255,230,170,0.20)';
    ellipse(ctx, p.x + rx * 0.3, p.y - lift * 0.4, rx * 0.4, ry * 0.5);
    // A pale river ribbon down to the shore.
    if (rx > 60) {
      ctx.strokeStyle = 'rgba(150,220,235,0.8)'; ctx.lineWidth = Math.max(2, 5 * p.scale);
      ctx.beginPath();
      ctx.moveTo(p.x - rx * 0.1, p.y - lift * 0.95);
      ctx.quadraticCurveTo(p.x + rx * 0.22, p.y - lift * 0.4, p.x + rx * 0.55, p.y + ry * 0.4);
      ctx.stroke();
    }
  }
}

function drawVolcano(ctx, isl, p, time) {
  const rx = isl.r * p.scale, ry = rx * 0.30;
  const peakY = p.y - VOLCANO.peak * p.scale;
  const craterRx = VOLCANO.crater * p.scale * 0.82;
  const g = ctx.createLinearGradient(0, peakY, 0, p.y + ry);
  g.addColorStop(0, '#6e5560'); g.addColorStop(0.45, PALETTE.rock); g.addColorStop(1, '#2f4a34');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(p.x - rx, p.y + ry * 0.5);
  ctx.quadraticCurveTo(p.x - rx * 0.42, peakY + (p.y - peakY) * 0.32, p.x - craterRx, peakY);
  ctx.lineTo(p.x + craterRx, peakY);
  ctx.quadraticCurveTo(p.x + rx * 0.46, peakY + (p.y - peakY) * 0.36, p.x + rx, p.y + ry * 0.5);
  ctx.quadraticCurveTo(p.x, p.y + ry * 1.25, p.x - rx, p.y + ry * 0.5);
  ctx.fill();
  // Ash gullies.
  ctx.strokeStyle = 'rgba(30,24,30,0.45)'; ctx.lineWidth = Math.max(1.5, 4 * p.scale);
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(p.x + i * craterRx * 0.5, peakY + 4);
    ctx.quadraticCurveTo(p.x + i * rx * 0.17, (peakY + p.y) / 2, p.x + i * rx * 0.27, p.y + ry * 0.4);
    ctx.stroke();
  }
  // Glowing lava rivers.
  for (let i = 0; i < 3; i++) {
    const off = (i - 1) * craterRx * 0.62;
    ctx.strokeStyle = PALETTE.lava; ctx.lineWidth = Math.max(2, 6 * p.scale);
    ctx.shadowColor = PALETTE.lava; ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(p.x + off, peakY + 6);
    ctx.quadraticCurveTo(p.x + off * 2.1 + Math.sin(time * 2 + i) * 4, (peakY + p.y) / 2,
      p.x + off * 3.1, p.y + ry * 0.35);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.lavaHot; ctx.lineWidth = Math.max(1, 2.2 * p.scale);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // Crater lake of lava, pulsing.
  const pulse = 0.85 + Math.sin(time * 3.1) * 0.15;
  ctx.fillStyle = PALETTE.lava; ellipse(ctx, p.x, peakY, craterRx, craterRx * 0.30);
  ctx.fillStyle = PALETTE.lavaHot; ellipse(ctx, p.x, peakY, craterRx * 0.66 * pulse, craterRx * 0.19 * pulse);
  ctx.fillStyle = '#fff3c4'; ellipse(ctx, p.x, peakY, craterRx * 0.3, craterRx * 0.09);
  // Smoke plume drifting with the storm wind.
  for (let i = 0; i < 12; i++) {
    const t = ((time * 0.14 + i / 12) % 1);
    const sx = p.x + t * rx * 0.85 + Math.sin(time + i) * 8;
    const sy = peakY - 12 - t * 150 * Math.max(0.35, p.scale);
    const sr = (16 + t * 64) * Math.max(0.3, p.scale * 1.6);
    ctx.fillStyle = `rgba(52,46,60,${0.5 * (1 - t)})`;
    ellipse(ctx, sx, sy, sr, sr * 0.55);
  }
  void isl;
}

function drawRunway(ctx, project, time) {
  const dx = Math.sin(RUNWAY.heading), dz = Math.cos(RUNWAY.heading);
  const px = dz, pz = -dx;
  const corner = (along, across) => project(
    RUNWAY.x + dx * along + px * across, RUNWAY.z + dz * along + pz * across, 46);
  const a = corner(-RUNWAY.length / 2, -RUNWAY.width / 2);
  const b = corner(-RUNWAY.length / 2, RUNWAY.width / 2);
  const c = corner(RUNWAY.length / 2, RUNWAY.width / 2);
  const d = corner(RUNWAY.length / 2, -RUNWAY.width / 2);
  if (!a || !b || !c || !d) return;
  ctx.fillStyle = PALETTE.runway;
  poly(ctx, [a, b, c, d]);
  ctx.strokeStyle = PALETTE.runwayLine; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(d.x, d.y);
  ctx.moveTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke();
  // Centreline dashes and threshold bars.
  ctx.fillStyle = PALETTE.runwayLine;
  for (let i = -4; i <= 4; i++) {
    const p1 = corner(i * 56 - 16, 0), p2 = corner(i * 56 + 16, 0);
    if (!p1 || !p2) continue;
    ctx.lineWidth = Math.max(1.5, 4 * p1.scale);
    ctx.strokeStyle = PALETTE.runwayLine;
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  // Edge lights, blinking in sequence toward the threshold.
  for (let i = 0; i <= 10; i++) {
    const along = -RUNWAY.length / 2 + i * (RUNWAY.length / 10);
    for (const side of [-1, 1]) {
      const p = corner(along, side * (RUNWAY.width / 2 + 7));
      if (!p) continue;
      const on = Math.sin(time * 5 - i * 0.8) > -0.2;
      ctx.fillStyle = on ? '#ffe27a' : '#8a6d2f';
      ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = on ? 12 : 0;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 4.5 * p.scale), 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  // Approach beacon tower with a rotating green-white flash.
  const tower = project(RUNWAY.x + 150, RUNWAY.z - 130, 46);
  if (tower) {
    const th = 64 * tower.scale;
    ctx.fillStyle = '#e8e2d2'; ctx.fillRect(tower.x - 3 * tower.scale, tower.y - th, 6 * tower.scale, th);
    ctx.fillStyle = Math.sin(time * 2.4) > 0 ? '#7dff9a' : '#ffffff';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(tower.x, tower.y - th, Math.max(2, 5 * tower.scale), 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawTownAndTrees(ctx, world, project, plane) {
  const items = [];
  for (const house of world.houses) items.push({ kind: 'house', ...house });
  for (const tree of world.trees) items.push({ kind: 'tree', ...tree });
  const drawn = [];
  for (const item of items) {
    const d2 = (item.x - plane.x) ** 2 + (item.z - plane.z) ** 2;
    if (d2 > 2600 * 2600) continue;
    const ground = terrainHeight(world, item.x, item.z);
    const p = project(item.x, item.z, ground);
    if (p && p.x > -60 && p.x < VIEW_W + 60) drawn.push({ item, p });
  }
  drawn.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { item, p } of drawn.slice(0, 420)) {
    if (item.kind === 'tree') {
      const h = 30 * item.s * p.scale;
      if (h < 2) continue;
      ctx.fillStyle = '#4a3521'; ctx.fillRect(p.x - 1.4 * p.scale, p.y - h * 0.35, 2.8 * p.scale, h * 0.35);
      ctx.fillStyle = item.hue > 0.5 ? PALETTE.forest : '#2e6b3a';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h); ctx.lineTo(p.x - h * 0.34, p.y - h * 0.3);
      ctx.lineTo(p.x + h * 0.34, p.y - h * 0.3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(120,200,110,0.5)';
      ctx.beginPath(); ctx.arc(p.x - h * 0.1, p.y - h * 0.62, h * 0.2, 0, Math.PI * 2); ctx.fill();
    } else {
      const w = Math.min(62, item.w * p.scale), h = Math.min(48, item.h * p.scale);
      if (w < 2.5) continue;
      ctx.fillStyle = PALETTE.townWall; ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = PALETTE.townRoof;
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - h); ctx.lineTo(p.x, p.y - h - w * 0.42);
      ctx.lineTo(p.x + w * 0.62, p.y - h); ctx.closePath(); ctx.fill();
      if (w > 9) {
        ctx.fillStyle = item.lit > 0.35 ? '#ffd97a' : '#5a6a72';
        const cols = Math.max(1, Math.floor(w / 11));
        for (let i = 0; i < cols; i++) {
          ctx.fillRect(p.x - w / 2 + 3 + i * 11 * p.scale * 2, p.y - h + 4 * p.scale,
            Math.max(1.6, 4 * p.scale), Math.max(1.6, 5 * p.scale));
        }
      }
    }
  }
}

function drawShipsAndLighthouse(ctx, world, project, time) {
  for (const ship of world.ships) {
    const p = project(ship.x, ship.z, 0);
    if (!p || p.x < -160 || p.x > VIEW_W + 160) continue;
    const s = p.scale, w = 150 * s, bob = Math.sin(time * 1.3 + ship.x) * 2.4 * s;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ellipse(ctx, p.x - w * 0.55, p.y + 3 * s, w * 0.5, 5 * s);   // wake
    ctx.fillStyle = '#31424f';
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, p.y + bob); ctx.lineTo(p.x + w / 2, p.y + bob);
    ctx.lineTo(p.x + w * 0.36, p.y + 16 * s + bob); ctx.lineTo(p.x - w * 0.4, p.y + 16 * s + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c94f38'; ctx.fillRect(p.x - w * 0.42, p.y - 4 * s + bob, w * 0.84, 5 * s);
    ctx.fillStyle = '#f2e3c6'; ctx.fillRect(p.x - w * 0.16, p.y - 30 * s + bob, w * 0.3, 26 * s);
    ctx.fillStyle = '#22303c'; ctx.fillRect(p.x + w * 0.2, p.y - 44 * s + bob, 9 * s, 42 * s);
    ctx.fillStyle = '#ffd97a';
    for (let i = 0; i < 5; i++) ctx.fillRect(p.x - w * 0.36 + i * w * 0.16, p.y - 2 * s + bob, 4 * s, 3.4 * s);
    if (s > 0.16) label(ctx, ship.name, p.x, p.y - 52 * s, 11, 'rgba(234,255,242,0.85)');
  }
  const lp = project(LIGHTHOUSE.x, LIGHTHOUSE.z, 30);
  if (lp && lp.x > -80 && lp.x < VIEW_W + 80) {
    const s = lp.scale, h = 120 * s;
    ctx.fillStyle = '#5a4a52'; ellipse(ctx, lp.x, lp.y, 60 * s, 14 * s);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#e8572a' : '#f7ead2';
      const wBot = (17 - i * 2.4) * s, wTop = (14.6 - i * 2.4) * s;
      ctx.beginPath();
      ctx.moveTo(lp.x - wBot, lp.y - i * h / 4); ctx.lineTo(lp.x + wBot, lp.y - i * h / 4);
      ctx.lineTo(lp.x + wTop, lp.y - (i + 1) * h / 4); ctx.lineTo(lp.x - wTop, lp.y - (i + 1) * h / 4);
      ctx.closePath(); ctx.fill();
    }
    const beamA = time * 0.7;
    const grad = ctx.createLinearGradient(lp.x, lp.y - h, lp.x + Math.cos(beamA) * 420 * s, lp.y - h + Math.sin(beamA) * 60 * s);
    grad.addColorStop(0, 'rgba(255,240,180,0.55)'); grad.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(lp.x, lp.y - h);
    ctx.lineTo(lp.x + Math.cos(beamA) * 430 * s, lp.y - h + Math.sin(beamA) * 70 * s - 26 * s);
    ctx.lineTo(lp.x + Math.cos(beamA) * 430 * s, lp.y - h + Math.sin(beamA) * 70 * s + 26 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.arc(lp.x, lp.y - h, Math.max(2, 7 * s), 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawSpires(ctx, world, project) {
  const sorted = world.spires
    .map((spire) => ({ spire, p: project(spire.x, spire.z, 0) }))
    .filter((e) => e.p && e.p.fwd < 4200)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { spire, p } of sorted) {
    const w = spire.r * p.scale, h = spire.h * p.scale;
    if (p.x + w < -40 || p.x - w > VIEW_W + 40) continue;
    ctx.fillStyle = 'rgba(191,232,239,0.5)'; ellipse(ctx, p.x, p.y, w * 1.5, w * 0.34);
    const g = ctx.createLinearGradient(p.x - w, 0, p.x + w, 0);
    g.addColorStop(0, '#3c3138'); g.addColorStop(0.55, '#6e5a63'); g.addColorStop(1, '#2c242c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y); ctx.lineTo(p.x - w * 0.22, p.y - h);
    ctx.lineTo(p.x + w * 0.3, p.y - h * 0.92); ctx.lineTo(p.x + w, p.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,120,0.35)';
    ctx.beginPath();
    ctx.moveTo(p.x + w * 0.05, p.y - h * 0.96); ctx.lineTo(p.x + w * 0.3, p.y - h * 0.92);
    ctx.lineTo(p.x + w, p.y); ctx.lineTo(p.x + w * 0.3, p.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawMissionTargets(ctx, game, project, time) {
  const mission = game.missions[game.missionIndex];
  // Future gates glimmer faintly so the route reads across the archipelago.
  game.missions.forEach((m, i) => {
    if (i <= game.missionIndex) return;
    if (m.kind !== 'ring' && m.kind !== 'caldera') return;
    const p = project(m.x, m.z, m.alt);
    if (!p) return;
    ctx.strokeStyle = 'rgba(255,210,63,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(4, 62 * p.scale), 0, Math.PI * 2); ctx.stroke();
  });
  if (!mission) return;
  const p = project(mission.x, mission.z, mission.alt);
  if (!p) { drawOffscreenArrow(ctx, game, mission); return; }

  if (mission.kind === 'ring' || mission.kind === 'caldera') {
    drawGoldRing(ctx, p, mission, time, game);
  } else if (mission.kind === 'rescue') {
    drawRescueBeacon(ctx, p, mission, time, project);
  } else if (mission.kind === 'drop') {
    drawDropMarker(ctx, p, mission, time, project);
  } else if (mission.kind === 'deliver') {
    drawLandingGuide(ctx, p, time, project);
  }
  if (p.x < 30 || p.x > VIEW_W - 30 || p.y < 30 || p.y > VIEW_H - 30) drawOffscreenArrow(ctx, game, mission);
}

function drawGoldRing(ctx, p, mission, time, game) {
  const r = Math.max(10, (mission.kind === 'caldera' ? 86 : 78) * p.scale);
  const pulse = 1 + Math.sin(time * 4) * 0.045;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.shadowColor = PALETTE.ringGold; ctx.shadowBlur = 30;
  ctx.strokeStyle = PALETTE.ringGold; ctx.lineWidth = Math.max(3, 11 * p.scale);
  ctx.beginPath(); ctx.ellipse(0, 0, r * pulse, r * 0.92 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = Math.max(1.5, 4 * p.scale);
  ctx.beginPath(); ctx.ellipse(0, 0, r * pulse, r * 0.92 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  // Orbiting sparkles + corner chevrons pointing into the gate.
  for (let i = 0; i < 10; i++) {
    const a = time * 1.8 + i * Math.PI / 5;
    ctx.fillStyle = i % 2 ? '#ffd23f' : '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * pulse, Math.sin(a) * r * 0.92 * pulse, Math.max(1.6, 4 * p.scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ringGold;
  const bob = Math.sin(time * 5) * 4;
  triangle(ctx, 0, -r - 26 + bob, 13, 16, Math.PI);
  triangle(ctx, 0, r + 26 - bob, 13, 16, 0);
  ctx.restore();
  if (r > 26) label(ctx, mission.kind === 'caldera' ? 'CALDERA RING' : 'GOLD GATE', p.x, p.y - r - 44, 17, PALETTE.ringGold);
  void game;
}

function drawRescueBeacon(ctx, p, mission, time, project) {
  const ground = project(mission.x, mission.z, 0);
  if (ground) {
    // Light column, expanding sonar rings, raft and waving survivor.
    const grad = ctx.createLinearGradient(0, ground.y - 260 * ground.scale, 0, ground.y);
    grad.addColorStop(0, 'rgba(125,255,154,0)'); grad.addColorStop(1, 'rgba(125,255,154,0.5)');
    ctx.fillStyle = grad;
    const w = Math.max(8, 46 * ground.scale);
    ctx.fillRect(ground.x - w / 2, ground.y - 280 * ground.scale, w, 280 * ground.scale);
    for (let i = 0; i < 3; i++) {
      const t = ((time * 0.55 + i / 3) % 1);
      ctx.strokeStyle = `rgba(125,255,154,${0.8 * (1 - t)})`; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(ground.x, ground.y, (30 + t * 170) * ground.scale, (9 + t * 48) * ground.scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const s = ground.scale, bob = Math.sin(time * 2.2) * 3 * s;
    ctx.fillStyle = '#e8572a'; ellipse(ctx, ground.x, ground.y + bob, 52 * s, 13 * s);
    ctx.fillStyle = '#f7ead2'; ellipse(ctx, ground.x, ground.y - 3 * s + bob, 42 * s, 10 * s);
    ctx.fillStyle = '#22303c';
    ctx.beginPath(); ctx.arc(ground.x, ground.y - 26 * s + bob, 8 * s, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#22303c'; ctx.lineWidth = Math.max(2, 5 * s);
    ctx.beginPath(); ctx.moveTo(ground.x, ground.y - 18 * s + bob); ctx.lineTo(ground.x, ground.y - 4 * s + bob); ctx.stroke();
    const wave = Math.sin(time * 7) * 0.7;
    ctx.beginPath();
    ctx.moveTo(ground.x, ground.y - 15 * s + bob);
    ctx.lineTo(ground.x + Math.sin(wave) * 20 * s, ground.y - 34 * s + bob);
    ctx.stroke();
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath();
    ctx.moveTo(ground.x + Math.sin(wave) * 20 * s, ground.y - 34 * s + bob);
    ctx.lineTo(ground.x + Math.sin(wave) * 20 * s + 18 * s, ground.y - 28 * s + bob);
    ctx.lineTo(ground.x + Math.sin(wave) * 20 * s, ground.y - 21 * s + bob);
    ctx.closePath(); ctx.fill();
  }
  label(ctx, 'SURVIVOR — FLY LOW + SLOW', p.x, p.y - 120 * Math.max(0.4, p.scale), 17, '#7dff9a');
}

function drawDropMarker(ctx, p, mission, time, project) {
  const ground = project(mission.x, mission.z, 120);
  if (!ground) return;
  const r = Math.max(16, 150 * ground.scale);
  ctx.strokeStyle = '#7dd8ff'; ctx.lineWidth = 4; ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -time * 40;
  ctx.beginPath(); ctx.ellipse(ground.x, ground.y, r, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#7dd8ff';
  triangle(ctx, ground.x, ground.y - r * 0.34 - 30 + Math.sin(time * 5) * 5, 14, 18, Math.PI);
  label(ctx, 'DROP ZONE — SPACE', ground.x, ground.y - r * 0.34 - 58, 17, '#7dd8ff');
  void p; void mission;
}

function drawLandingGuide(ctx, p, time, project) {
  // Glide-slope hoops down to the runway threshold.
  for (let i = 0; i < 4; i++) {
    const back = 260 + i * 240;
    const x = RUNWAY.x - Math.sin(RUNWAY.heading) * back;
    const z = RUNWAY.z - Math.cos(RUNWAY.heading) * back;
    const hoop = project(x, z, 52 + i * 42);
    if (!hoop) continue;
    ctx.strokeStyle = `rgba(125,255,154,${0.62 - i * 0.11})`;
    ctx.lineWidth = Math.max(2, 4 * hoop.scale);
    ctx.beginPath();
    ctx.ellipse(hoop.x, hoop.y, Math.max(8, 30 * hoop.scale), Math.max(7, 25 * hoop.scale), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  label(ctx, 'LAND ON THE LIT RUNWAY', p.x, p.y - 130 * Math.max(0.35, p.scale) + Math.sin(time * 3) * 3, 17, '#7dff9a');
}

function drawOffscreenArrow(ctx, game, mission) {
  const rel = Math.atan2(mission.x - game.plane.x, mission.z - game.plane.z) - game.plane.heading;
  const cx = VIEW_W / 2 + Math.sin(rel) * 430;
  const cy = 330 - Math.cos(rel) * 150;
  ctx.save(); ctx.translate(clamp(cx, 70, VIEW_W - 70), clamp(cy, 120, 520)); ctx.rotate(rel);
  ctx.fillStyle = PALETTE.ringGold; ctx.shadowColor = PALETTE.ringGold; ctx.shadowBlur = 14;
  triangle(ctx, 0, -18, 20, 34, 0);
  ctx.restore();
}

function drawCrates(ctx, game, project) {
  for (const crate of game.cratesFalling) {
    const p = project(crate.x, crate.z, crate.alt);
    if (!p) continue;
    const s = Math.max(0.25, p.scale);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x - 20 * s, p.y - 30 * s); ctx.lineTo(p.x, p.y);
    ctx.lineTo(p.x + 20 * s, p.y - 30 * s); ctx.stroke();
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath(); ctx.arc(p.x, p.y - 32 * s, 22 * s, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(p.x - 11 * s, p.y - 2 * s, 22 * s, 18 * s);
    ctx.strokeStyle = '#5f3d20'; ctx.strokeRect(p.x - 11 * s, p.y - 2 * s, 22 * s, 18 * s);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x - 2 * s, p.y - 2 * s, 4 * s, 18 * s);
  }
}

function drawBirds(ctx, world, project, time) {
  ctx.strokeStyle = 'rgba(30,28,44,0.85)'; ctx.lineWidth = 2.4;
  for (const bird of world.birds) {
    const p = project(bird.x, bird.z, bird.alt);
    if (!p || p.fwd > 2400 || p.x < 0 || p.x > VIEW_W) continue;
    const s = Math.max(0.4, p.scale), flap = Math.sin(time * 9 + bird.phase) * 7 * s;
    ctx.beginPath();
    ctx.moveTo(p.x - 14 * s, p.y + flap);
    ctx.quadraticCurveTo(p.x - 5 * s, p.y - 4 * s, p.x, p.y);
    ctx.quadraticCurveTo(p.x + 5 * s, p.y - 4 * s, p.x + 14 * s, p.y + flap);
    ctx.stroke();
  }
}

function drawParticles(ctx, game, project) {
  for (const part of game.particles) {
    const p = project(part.x, part.z, part.alt);
    if (!p) continue;
    const a = clamp(part.life / part.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = part.color;
    const r = Math.max(1.2, part.size * p.scale * (part.grow ? (1.6 - a) : 1));
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStormClouds(ctx, cam, time, game) {
  const rnd = seededRandom(4242);
  for (let i = 0; i < 16; i++) {
    const baseX = rnd() * (VIEW_W + 500) - 250;
    const drift = ((baseX - cam.heading * 220 - time * (14 + i * 2)) % (VIEW_W + 500) + VIEW_W + 500) % (VIEW_W + 500) - 250;
    const y = 8 + rnd() * 150;
    const w = 150 + rnd() * 190;
    const dark = game.plane && Math.sin(i * 7.3) > -0.2;
    ctx.fillStyle = dark ? 'rgba(38,34,58,0.82)' : 'rgba(84,58,92,0.75)';
    ellipse(ctx, drift, y, w, w * 0.20);
    ellipse(ctx, drift - w * 0.4, y + 14, w * 0.62, w * 0.16);
    ellipse(ctx, drift + w * 0.42, y + 10, w * 0.7, w * 0.17);
    ctx.fillStyle = 'rgba(255,150,90,0.20)';
    ellipse(ctx, drift, y + w * 0.16, w * 0.9, w * 0.07);
  }
}

function drawRain(ctx, game, time) {
  const intensity = game.stormNow ? 130 : 55;
  ctx.strokeStyle = 'rgba(190,225,255,0.42)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  const rnd = seededRandom(31);
  for (let i = 0; i < intensity; i++) {
    const rx = rnd() * VIEW_W, ry = rnd() * VIEW_H;
    const fall = (ry + time * 780 * (0.7 + rnd() * 0.6)) % VIEW_H;
    const slant = -14 - game.plane.bank * 26;
    ctx.moveTo(rx, fall); ctx.lineTo(rx + slant * 0.24, fall + 17);
  }
  ctx.stroke();
  // Wind streaks past the wings at speed.
  if (game.plane.speed > 62) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 22; i++) {
      const side = i % 2 ? 1 : -1;
      const y = 180 + ((i * 97 + time * 900) % 380);
      const x = VIEW_W / 2 + side * (300 + (i * 53) % 300);
      ctx.moveTo(x, y); ctx.lineTo(x + side * 54, y + 8);
    }
    ctx.stroke();
  }
}

function drawLightningBolt(ctx, seed) {
  const rnd = seededRandom(seed || 7);
  let x = 180 + rnd() * 900, y = 30;
  ctx.strokeStyle = 'rgba(255,255,230,0.95)'; ctx.lineWidth = 3.4;
  ctx.shadowColor = '#cfe0ff'; ctx.shadowBlur = 22;
  ctx.beginPath(); ctx.moveTo(x, y);
  while (y < 330) { x += (rnd() - 0.5) * 74; y += 34 + rnd() * 42; ctx.lineTo(x, y); }
  ctx.stroke(); ctx.shadowBlur = 0;
}

// The hero: a big rescue seaplane seen from behind-above, banking with input.
export function drawSeaplane(ctx, game, time) {
  const plane = game.plane;
  const shakeX = Math.sin(time * 31) * plane.shake * 3.2;
  const shakeY = Math.cos(time * 27) * plane.shake * 2.6;
  const cx = VIEW_W / 2 + shakeX;
  const cy = 448 + shakeY - plane.pitchVis * 26;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.62);
  const squash = 1 - Math.abs(plane.bank) * 0.10;
  ctx.scale(squash, 1);

  // Wake of spray when skimming water, exhaust puffs handled by particles.
  // Tail fin + horizontal stabiliser.
  ctx.fillStyle = PALETTE.planeTeal;
  ctx.beginPath();
  ctx.moveTo(-8, -38); ctx.lineTo(0, -104); ctx.lineTo(16, -100); ctx.lineTo(14, -34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.planeCream;
  ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('✚', 3, -66);
  wingShape(ctx, -118, 118, -30, 30, PALETTE.planeTeal, PALETTE.planeCream);
  // Main wing sits behind the fuselage so the canopy stays readable.
  wingShape(ctx, -252, 252, -58, 44, PALETTE.planeBody, PALETTE.planeCream);

  // Fuselage, seen from behind: cream top, rescue-orange belly band.
  const body = ctx.createLinearGradient(0, -70, 0, 66);
  body.addColorStop(0, PALETTE.planeCream); body.addColorStop(0.55, '#f3d9ae');
  body.addColorStop(0.78, PALETTE.planeBody); body.addColorStop(1, '#b23c17');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.bezierCurveTo(40, -72, 52, -26, 48, 22);
  ctx.bezierCurveTo(44, 58, 24, 74, 0, 74);
  ctx.bezierCurveTo(-24, 74, -44, 58, -48, 22);
  ctx.bezierCurveTo(-52, -26, -40, -72, 0, -78);
  ctx.fill();
  ctx.strokeStyle = 'rgba(34,48,60,0.55)'; ctx.lineWidth = 2.4; ctx.stroke();
  // Rescue stripe + registration.
  ctx.fillStyle = PALETTE.planeTeal; ctx.fillRect(-47, 26, 94, 13);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('RESCUE · SW-07', 0, 37);
  // Canopy glass with dusk reflection and two helmeted crew silhouettes.
  const glass = ctx.createLinearGradient(0, -74, 0, -18);
  glass.addColorStop(0, '#bfe8ef'); glass.addColorStop(0.5, '#2e6f8e'); glass.addColorStop(1, '#17384d');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-30, -20);
  ctx.bezierCurveTo(-30, -58, -14, -74, 0, -74);
  ctx.bezierCurveTo(14, -74, 30, -58, 30, -20);
  ctx.quadraticCurveTo(0, -8, -30, -20);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,26,36,0.85)';
  ctx.beginPath(); ctx.arc(-13, -34, 9, 0, Math.PI * 2); ctx.arc(13, -34, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.arc(-13, -40, 9, Math.PI, 0); ctx.arc(13, -40, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-12, -58, 13, 6, -0.5, 0, Math.PI * 2); ctx.fill();

  // Tail fin redrawn over the wing root, rescue cross on top.
  ctx.fillStyle = PALETTE.planeTeal;
  ctx.beginPath();
  ctx.moveTo(-7, -52); ctx.lineTo(1, -106); ctx.lineTo(17, -101); ctx.lineTo(13, -48);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(34,48,60,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.planeCream;
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('✚', 4, -72);
  // Wing tips, rescue crosses and aileron lines over the wing.
  ctx.fillStyle = PALETTE.planeTeal;
  ctx.fillRect(-252, -58, 34, 40); ctx.fillRect(218, -58, 34, 40);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('✚', -235, -32); ctx.fillText('✚', 235, -32);
  // Aileron hinge lines.
  ctx.strokeStyle = 'rgba(34,48,60,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-214, -16); ctx.lineTo(-70, -12); ctx.moveTo(214, -16); ctx.lineTo(70, -12);
  ctx.stroke();

  // Twin engine nacelles with spinning propellers.
  for (const side of [-1, 1]) {
    const ex = side * 128;
    ctx.fillStyle = PALETTE.planeDark;
    ctx.beginPath(); ctx.ellipse(ex, -34, 25, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.planeCream;
    ctx.beginPath(); ctx.ellipse(ex, -52, 19, 17, 0, 0, Math.PI * 2); ctx.fill();
    const propR = 56;
    ctx.fillStyle = 'rgba(220,235,245,0.20)';
    ctx.beginPath(); ctx.ellipse(ex, -34, propR, propR * 0.94, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(240,248,255,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(ex, -34, propR, propR * 0.94, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.save(); ctx.translate(ex, -34); ctx.rotate(plane.propAngle * (side > 0 ? 1 : -1));
    ctx.fillStyle = 'rgba(34,48,60,0.9)';
    for (let b = 0; b < 3; b++) {
      ctx.rotate(Math.PI * 2 / 3);
      ctx.beginPath(); ctx.ellipse(0, -30, 7, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(-6, -56, 12, 9);
      ctx.fillStyle = 'rgba(34,48,60,0.9)';
    }
    ctx.restore();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(ex, -34, 8, 0, Math.PI * 2); ctx.fill();
  }

  // Floats + struts.
  for (const side of [-1, 1]) {
    const fx = side * 92;
    ctx.strokeStyle = PALETTE.planeDark; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side * 34, 52); ctx.lineTo(fx, 96);
    ctx.moveTo(side * 120, -6); ctx.lineTo(fx, 92);
    ctx.stroke();
    const floatGrad = ctx.createLinearGradient(0, 88, 0, 122);
    floatGrad.addColorStop(0, PALETTE.planeCream); floatGrad.addColorStop(1, PALETTE.planeTeal);
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(fx - 62, 104);
    ctx.quadraticCurveTo(fx - 20, 88, fx + 44, 94);
    ctx.quadraticCurveTo(fx + 70, 98, fx + 58, 112);
    ctx.quadraticCurveTo(fx, 126, fx - 48, 118);
    ctx.quadraticCurveTo(fx - 68, 114, fx - 62, 104);
    ctx.fill();
    ctx.strokeStyle = 'rgba(34,48,60,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  }

  // Navigation lights: red port, green starboard, white tail strobe.
  navLight(ctx, -252, -40, '#ff4040', time, 0);
  navLight(ctx, 252, -40, '#40ff70', time, 0.5);
  if (Math.sin(time * 6) > 0.72) navLight(ctx, 0, 74, '#ffffff', time, 0);
  // Landing light beam when low.
  if (plane.alt < 170) {
    const beam = ctx.createRadialGradient(0, 60, 6, 0, 190, 210);
    beam.addColorStop(0, 'rgba(255,244,190,0.4)'); beam.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(-26, 58); ctx.lineTo(26, 58); ctx.lineTo(120, 240); ctx.lineTo(-120, 240);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Soft shadow on the ground far below sells the altitude.
  const groundAlt = terrainHeight(game.world, plane.x, plane.z);
  const heightAbove = clamp(plane.alt - groundAlt, 0, 520);
  const shadowScale = clamp(1.15 - heightAbove / 620, 0.3, 1.1);
  ctx.fillStyle = `rgba(6,16,26,${0.34 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(cx + heightAbove * 0.16, cy + 150 + heightAbove * 0.1,
    215 * shadowScale, 30 * shadowScale, plane.bank * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

function wingShape(ctx, x1, x2, yTop, depth, main, tip) {
  const g = ctx.createLinearGradient(0, yTop, 0, yTop + depth);
  g.addColorStop(0, main); g.addColorStop(1, shade(main, -34));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x1, yTop + 8);
  ctx.quadraticCurveTo(0, yTop - 12, x2, yTop + 8);
  ctx.lineTo(x2 - 6, yTop + depth);
  ctx.quadraticCurveTo(0, yTop + depth - 14, x1 + 6, yTop + depth);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(34,48,60,0.55)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = tip;
  ctx.fillRect(x1 + 38, yTop + 4, 26, depth - 12);
  ctx.fillRect(x2 - 64, yTop + 4, 26, depth - 12);
}

function navLight(ctx, x, y, color, time, phase) {
  const on = Math.sin(time * 4.4 + phase * Math.PI * 2) > -0.35;
  ctx.fillStyle = color;
  ctx.shadowColor = color; ctx.shadowBlur = on ? 22 : 4;
  ctx.beginPath(); ctx.arc(x, y, on ? 7 : 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
}

function drawCockpitFrame(ctx, game, time) {
  // Window pillars, glareshield and a yoke that turns with your bank.
  ctx.fillStyle = '#141c24';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(230, 470); ctx.lineTo(0, 560);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(VIEW_W, 0); ctx.lineTo(VIEW_W - 150, 0); ctx.lineTo(VIEW_W - 230, 470); ctx.lineTo(VIEW_W, 560);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, VIEW_W, 44);
  ctx.fillStyle = '#1d2833';
  ctx.beginPath();
  ctx.moveTo(150, 560); ctx.quadraticCurveTo(640, 470, VIEW_W - 150, 560);
  ctx.lineTo(VIEW_W, VIEW_H); ctx.lineTo(0, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3d6b5a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(150, 560); ctx.quadraticCurveTo(640, 470, VIEW_W - 150, 560); ctx.stroke();
  // Nose + prop arc in the middle distance.
  ctx.fillStyle = PALETTE.planeBody;
  ctx.beginPath(); ctx.ellipse(640, 548, 120, 42, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(230,242,250,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(640, 500, 150, 128, 0, 0, Math.PI * 2); ctx.stroke();
  // Yoke.
  ctx.save(); ctx.translate(640, 660); ctx.rotate(game.plane.bank * 0.8);
  ctx.strokeStyle = '#0c1218'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.arc(0, 0, 62, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.fillStyle = '#0c1218'; ctx.fillRect(-13, -8, 26, 62);
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 6, 10, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Rain beads on the glass.
  ctx.fillStyle = 'rgba(200,230,255,0.5)';
  const rnd = seededRandom(55);
  for (let i = 0; i < 46; i++) {
    const x = 190 + rnd() * 900, y = 60 + ((rnd() * 430 + time * 60) % 430);
    ctx.beginPath(); ctx.arc(x, y, 1.6 + rnd() * 2.2, 0, Math.PI * 2); ctx.fill();
  }
}

export function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); ctx.fill();
}
function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
}
function triangle(ctx, x, y, w, h, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(-w / 2, h / 2); ctx.lineTo(w / 2, h / 2);
  ctx.closePath(); ctx.fill(); ctx.restore();
}
export function label(ctx, text, x, y, size, color) {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,14,20,0.75)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp((n >> 8 & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}
