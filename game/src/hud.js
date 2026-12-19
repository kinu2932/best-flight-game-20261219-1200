// HUD and screens: compass strip, big altitude/speed/heading readouts,
// mission card, minimap, lit cockpit instrument panel, banners, and the
// title / help / pause / win / loss screens.
import { VIEW_W, VIEW_H, PALETTE, CONTROLS_TEXT, clamp, headingDeg, compassPoint } from './config.js';
import { VOLCANO, RUNWAY, nearestIslandName } from './world.js';
import { missionHint, bearingTo } from './missions.js';
import { label } from './render.js';

const FONT = 'system-ui, sans-serif';

export function drawHud(ctx, game, time) {
  drawCompassStrip(ctx, game);
  drawBigReadouts(ctx, game);
  drawMissionCard(ctx, game, time);
  drawMinimap(ctx, game, time);
  drawInstrumentPanel(ctx, game, time);
  drawWarnings(ctx, game, time);
  if (game.banner) drawBanner(ctx, game, time);
  if (game.toast) drawToast(ctx, game);
}

function panel(ctx, x, y, w, h, alpha = 0.88) {
  ctx.fillStyle = `rgba(10,18,26,${alpha})`;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCompassStrip(ctx, game) {
  const deg = headingDeg(game.plane.heading);
  panel(ctx, 390, 12, 500, 52, 0.78);
  ctx.save();
  ctx.beginPath(); roundRect(ctx, 398, 16, 484, 44, 9); ctx.clip();
  ctx.font = `bold 19px ${FONT}`; ctx.textAlign = 'center';
  for (let heading = 0; heading < 360; heading += 5) {
    let d = heading - deg;
    d = ((d + 540) % 360) - 180;
    if (Math.abs(d) > 72) continue;
    const x = 640 + d * 3.4;
    if (heading % 45 === 0) {
      ctx.fillStyle = PALETTE.hudAmber;
      ctx.fillText(compassPoint(heading), x, 42);
      ctx.fillRect(x - 1, 46, 2, 9);
    } else if (heading % 15 === 0) {
      ctx.fillStyle = PALETTE.hudDim; ctx.font = `bold 13px ${FONT}`;
      ctx.fillText(String(heading).padStart(3, '0'), x, 40);
      ctx.font = `bold 19px ${FONT}`;
      ctx.fillRect(x - 1, 46, 2, 7);
    } else {
      ctx.fillStyle = 'rgba(159,216,192,0.6)'; ctx.fillRect(x - 0.75, 48, 1.5, 5);
    }
  }
  // Mission bearing bug on the strip.
  const mission = game.missions[game.missionIndex];
  if (mission) {
    let rel = (bearingTo(game.plane, mission) - game.plane.heading) * 180 / Math.PI;
    rel = ((rel + 540) % 360) - 180;
    if (Math.abs(rel) < 72) {
      const x = 640 + rel * 3.4;
      ctx.fillStyle = PALETTE.ringGold;
      ctx.beginPath(); ctx.moveTo(x, 58); ctx.lineTo(x - 8, 46); ctx.lineTo(x + 8, 46);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(640, 8); ctx.lineTo(630, 20); ctx.lineTo(650, 20); ctx.closePath(); ctx.fill();
  label(ctx, `${String(deg).padStart(3, '0')}°`, 640, 86, 21, '#ffffff');
}

function drawBigReadouts(ctx, game) {
  const plane = game.plane;
  const rows = [
    ['ALT', `${Math.round(plane.alt)} m`, plane.alt < 60 ? PALETTE.hudRed : PALETTE.hudInk],
    ['SPD', `${Math.round(plane.speed * 3.6)} km/h`, plane.stalled ? PALETTE.hudRed : PALETTE.hudInk],
    ['HDG', `${String(headingDeg(plane.heading)).padStart(3, '0')}° ${compassPoint(headingDeg(plane.heading))}`, PALETTE.hudInk],
    ['V/S', `${plane.climb >= 0 ? '+' : ''}${plane.climb.toFixed(0)} m/s`, PALETTE.hudDim],
  ];
  panel(ctx, 16, 196, 196, 196, 0.82);
  rows.forEach(([name, value, color], i) => {
    const y = 232 + i * 46;
    ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudDim; ctx.fillText(name, 32, y);
    ctx.font = `bold 27px ${FONT}`; ctx.fillStyle = color;
    ctx.fillText(value, 84, y + 2);
    if (i < 3) { ctx.fillStyle = 'rgba(61,107,90,0.5)'; ctx.fillRect(30, y + 13, 168, 1.5); }
  });
  // Artificial horizon mini-ball under the readouts.
  const cx = 114, cy = 452, r = 46;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-plane.bank * 0.8);
  const pitchOff = clamp(plane.pitchVis, -0.7, 0.7) * 44;
  ctx.fillStyle = '#3a6ea8'; ctx.fillRect(-r - 8, -r - 8 + pitchOff, (r + 8) * 2, r + 8);
  ctx.fillStyle = '#7a5230'; ctx.fillRect(-r - 8, pitchOff, (r + 8) * 2, r + 8);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r - 8, pitchOff - 1.5, (r + 8) * 2, 3);
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = PALETTE.ringGold; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 10, cy); ctx.lineTo(cx, cy + 7);
  ctx.lineTo(cx + 10, cy); ctx.lineTo(cx + 30, cy); ctx.stroke();
  label(ctx, 'ATTITUDE', cx, cy + r + 20, 13, PALETTE.hudDim);
}

function drawMissionCard(ctx, game, time) {
  const mission = game.missions[game.missionIndex];
  panel(ctx, 16, 12, 356, 168, 0.86);
  ctx.textAlign = 'left';
  ctx.font = `bold 15px ${FONT}`; ctx.fillStyle = PALETTE.hudAmber;
  ctx.fillText(`✚ STORMWING · ${game.difficulty.label}`, 32, 38);
  ctx.font = `bold 30px ${FONT}`; ctx.fillStyle = '#ffffff';
  ctx.fillText(`SCORE ${game.score.toLocaleString('en-US')}`, 32, 72);
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = game.combo > 1 ? PALETTE.ringGold : PALETTE.hudDim;
  ctx.fillText(`COMBO x${game.combo}   TIME ${formatTime(game.elapsed)}   LEVEL ${game.level}`, 32, 96);
  if (mission) {
    ctx.fillStyle = 'rgba(61,107,90,0.55)'; ctx.fillRect(30, 106, 328, 1.5);
    ctx.font = `bold 17px ${FONT}`; ctx.fillStyle = PALETTE.ringGold;
    const pulse = Math.sin(time * 4) > 0 ? '▶' : '▷';
    ctx.fillText(`${pulse} MISSION ${game.missionIndex + 1}/${game.missions.length} · ${mission.title}`, 32, 130);
    ctx.font = `15px ${FONT}`; ctx.fillStyle = PALETTE.hudInk;
    ctx.fillText(mission.place, 32, 151);
    ctx.font = `bold 15px ${FONT}`; ctx.fillStyle = '#7dff9a';
    ctx.fillText(missionHint(game.plane, mission), 32, 171);
  }
  // Survivor + crate pips.
  ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'right';
  ctx.fillStyle = game.plane.carrying ? '#7dff9a' : PALETTE.hudDim;
  ctx.fillText(game.plane.carrying ? 'SURVIVOR ABOARD' : 'NO SURVIVOR', 356, 38);
  ctx.fillStyle = PALETTE.hudInk;
  ctx.fillText(`CRATES x${game.plane.crates}`, 356, 62);
  ctx.textAlign = 'left';
}

function drawMinimap(ctx, game, time) {
  const x = VIEW_W - 216, y = 12, size = 200;
  panel(ctx, x - 8, y - 4, size + 16, size + 40, 0.86);
  ctx.save();
  ctx.beginPath(); roundRect(ctx, x, y, size, size, 9); ctx.clip();
  ctx.fillStyle = '#123a5c'; ctx.fillRect(x, y, size, size);
  const toMap = (wx, wz) => [x + wx / 5200 * size, y + size - wz / 5200 * size];
  for (const isl of game.world.islands) {
    const [mx, my] = toMap(isl.x, isl.z);
    const r = isl.r / 5200 * size;
    ctx.fillStyle = isl.volcano ? '#6e4a52' : '#3f7d44';
    ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isl.volcano ? '#ff5a1f' : '#2c5c33';
    ctx.beginPath(); ctx.arc(mx, my, isl.volcano ? r * 0.22 : r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
  // Storm cells swirl.
  for (const cell of game.world.stormCells) {
    const [mx, my] = toMap(cell.x, cell.z);
    ctx.strokeStyle = 'rgba(200,215,255,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx, my, cell.r / 5200 * size, time * 0.6, time * 0.6 + 4.2); ctx.stroke();
  }
  const [rx, ry] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(rx - 7, ry - 2, 14, 4);
  label(ctx, 'RWY', rx, ry - 7, 10, '#ffffff');
  const mission = game.missions[game.missionIndex];
  if (mission) {
    const [mx, my] = toMap(mission.x, mission.z);
    const pulse = 6 + Math.sin(time * 5) * 2.4;
    ctx.strokeStyle = PALETTE.ringGold; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(mx, my, pulse + 4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = PALETTE.ringGold;
    ctx.beginPath(); ctx.arc(mx, my, 4, 0, Math.PI * 2); ctx.fill();
  }
  const [px, py] = toMap(game.plane.x, game.plane.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(game.plane.heading);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#e8572a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.font = `bold 14px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(nearestIslandName(game.world, game.plane.x, game.plane.z), x + size / 2, y + size + 26);
  ctx.textAlign = 'left';
}

function drawInstrumentPanel(ctx, game, time) {
  const plane = game.plane;
  const y = VIEW_H - 122;
  const grad = ctx.createLinearGradient(0, y, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(16,26,36,0.94)'); grad.addColorStop(1, 'rgba(6,10,16,0.97)');
  ctx.fillStyle = grad; ctx.fillRect(0, y, VIEW_W, 122);
  ctx.fillStyle = PALETTE.panelEdge; ctx.fillRect(0, y, VIEW_W, 3);
  // Panel screws + labels.
  ctx.fillStyle = '#5a7a6a';
  for (const sx of [22, VIEW_W - 22]) { ctx.beginPath(); ctx.arc(sx, y + 16, 5, 0, Math.PI * 2); ctx.fill(); }

  gauge(ctx, 128, y + 54, 42, plane.alt / 650, 'ALTIMETER', `${Math.round(plane.alt)} m`, '#7dd8ff');
  gauge(ctx, 262, y + 54, 42, plane.speed / 130, 'AIRSPEED', `${Math.round(plane.speed * 3.6)} km/h`,
    plane.stalled ? PALETTE.hudRed : '#7dff9a');
  drawCompassDial(ctx, 396, y + 54, 42, plane.heading);
  gauge(ctx, 884, y + 54, 42, plane.throttle, 'THROTTLE', `${Math.round(plane.throttle * 100)}%`,
    plane.boost ? PALETTE.ringGold : PALETTE.hudAmber);

  barMeter(ctx, 478, y + 26, 330, 'FUEL', plane.fuel / plane.fuelMax,
    plane.fuel / plane.fuelMax < 0.22 ? PALETTE.hudRed : '#ffb347',
    `${Math.round(plane.fuel)} / ${plane.fuelMax}`);
  barMeter(ctx, 478, y + 66, 330, 'HULL', plane.hull / plane.hullMax,
    plane.hull / plane.hullMax < 0.3 ? PALETTE.hudRed : '#7dff9a',
    `${Math.round(plane.hull)} / ${plane.hullMax}`);

  // Annunciator lamps.
  const lamps = [
    ['STALL', plane.stalled, PALETTE.hudRed],
    ['BOOST', plane.boost, PALETTE.ringGold],
    ['BRAKE', plane.brake, '#7dd8ff'],
    ['STORM', game.stormNow, '#c8d7ff'],
    ['GEAR·FLOAT', plane.alt < 90, '#7dff9a'],
  ];
  lamps.forEach(([name, on, color], i) => {
    const lx = 968 + (i % 3) * 96, ly = y + 24 + Math.floor(i / 3) * 46;
    ctx.fillStyle = on && Math.sin(time * 8) > -0.6 ? color : 'rgba(70,90,84,0.5)';
    if (on) { ctx.shadowColor = color; ctx.shadowBlur = 13; }
    roundRect(ctx, lx, ly, 86, 30, 6); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.font = `bold 12px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillStyle = on ? '#10131f' : '#9fd8c0';
    ctx.fillText(name, lx + 43, ly + 20);
  });
  ctx.textAlign = 'left';
}

function gauge(ctx, cx, cy, r, frac, name, value, color) {
  ctx.fillStyle = '#0a141e';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4a6a5c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = i >= 9 ? PALETTE.hudRed : PALETTE.hudDim; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.shadowColor = color; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * (r - 13), cy + Math.sin(a) * (r - 13)); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eafff2'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  label(ctx, name, cx, cy + r + 17, 12, PALETTE.hudDim);
  label(ctx, value, cx, cy + 24, 14, color);
}

function drawCompassDial(ctx, cx, cy, r, heading) {
  ctx.fillStyle = '#0a141e';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4a6a5c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center';
  const pts = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
  for (const [letter, deg] of pts) {
    const a = (deg - headingDeg(heading)) * Math.PI / 180 - Math.PI / 2;
    ctx.fillStyle = letter === 'N' ? PALETTE.hudRed : PALETTE.hudInk;
    ctx.fillText(letter, cx + Math.cos(a) * (r - 15), cy + Math.sin(a) * (r - 15) + 5);
  }
  ctx.fillStyle = PALETTE.ringGold;
  ctx.beginPath(); ctx.moveTo(cx, cy - r + 4); ctx.lineTo(cx - 7, cy - r + 17); ctx.lineTo(cx + 7, cy - r + 17);
  ctx.closePath(); ctx.fill();
  label(ctx, 'COMPASS', cx, cy + r + 17, 12, PALETTE.hudDim);
  label(ctx, `${String(headingDeg(heading)).padStart(3, '0')}°`, cx, cy + 6, 16, '#ffffff');
}

function barMeter(ctx, x, y, w, name, frac, color, value) {
  ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(name, x, y + 5);
  ctx.textAlign = 'right'; ctx.fillStyle = color; ctx.fillText(value, x + w, y + 5);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y + 12, w, 15, 7); ctx.fill();
  ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 9;
  if (frac > 0.01) { roundRect(ctx, x, y + 12, Math.max(14, w * clamp(frac, 0, 1)), 15, 7); ctx.fill(); }
  ctx.shadowBlur = 0;
  ctx.textAlign = 'left';
}

function drawWarnings(ctx, game, time) {
  const plane = game.plane;
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — NOSE DOWN, ADD THROTTLE', PALETTE.hudRed]);
  if (plane.fuel <= 0) warnings.push(['ENGINE DEAD — GLIDE TO WATER OR RUNWAY', PALETTE.hudRed]);
  else if (plane.fuel / plane.fuelMax < 0.18) warnings.push(['LOW FUEL — LAND AT PORT EMBER', PALETTE.hudAmber]);
  if (plane.hull / plane.hullMax < 0.3) warnings.push(['HULL CRITICAL — LAND TO REPAIR', PALETTE.hudRed]);
  if (game.stormNow) warnings.push(['STORM CELL — TURBULENCE', '#c8d7ff']);
  warnings.slice(0, 2).forEach(([text, color], i) => {
    if (Math.sin(time * 6 + i) < -0.75) return;
    const w = 520, x = (VIEW_W - w) / 2, y = 104 + i * 40;
    ctx.fillStyle = 'rgba(20,8,8,0.82)';
    roundRect(ctx, x, y, w, 34, 9); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2; roundRect(ctx, x, y, w, 34, 9); ctx.stroke();
    label(ctx, text, VIEW_W / 2, y + 23, 17, color);
  });
  if (plane.landed) {
    label(ctx, 'ON THE SURFACE — THROTTLE UP TO TAKE OFF · REFUELLING AT RUNWAY',
      VIEW_W / 2, VIEW_H - 142, 17, '#7dff9a');
  }
}

function drawBanner(ctx, game, time) {
  const banner = game.banner;
  const age = time - banner.since;
  const scale = age < 0.22 ? 0.6 + age / 0.22 * 0.48 : 1.08 - Math.min(0.08, (age - 0.22) * 0.1);
  const alpha = clamp(1 - Math.max(0, age - banner.duration + 0.5) / 0.5, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(VIEW_W / 2, 204); ctx.scale(scale, scale);
  ctx.font = `900 52px ${FONT}`; ctx.textAlign = 'center';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,14,24,0.9)';
  ctx.strokeText(banner.title, 0, 0);
  const g = ctx.createLinearGradient(0, -48, 0, 8);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(0.55, PALETTE.ringGold); g.addColorStop(1, '#ff8c42');
  ctx.fillStyle = g; ctx.fillText(banner.title, 0, 0);
  if (banner.sub) {
    ctx.font = `bold 22px ${FONT}`;
    ctx.lineWidth = 6; ctx.strokeText(banner.sub, 0, 38);
    ctx.fillStyle = '#eafff2'; ctx.fillText(banner.sub, 0, 38);
  }
  ctx.restore();
}

function drawToast(ctx, game) {
  ctx.font = `bold 19px ${FONT}`;
  const w = ctx.measureText(game.toast.text).width + 44;
  panel(ctx, (VIEW_W - w) / 2, 540, w, 40, 0.9);
  label(ctx, game.toast.text, VIEW_W / 2, 567, 19, game.toast.color || PALETTE.hudInk);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- screens
export function drawTitleScreen(ctx, game, time) {
  ctx.fillStyle = 'rgba(8,10,22,0.42)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  label(ctx, '✚  S T O R M W I N G  ✚', VIEW_W / 2, 108, 30, PALETTE.hudAmber);
  ctx.font = `900 92px ${FONT}`; ctx.textAlign = 'center';
  ctx.lineWidth = 13; ctx.strokeStyle = 'rgba(10,14,24,0.92)';
  ctx.strokeText('STORMWING RESCUE', VIEW_W / 2, 196);
  const g = ctx.createLinearGradient(0, 118, 0, 200);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(0.55, '#ffb347'); g.addColorStop(1, '#e8572a');
  ctx.fillStyle = g; ctx.fillText('STORMWING RESCUE', VIEW_W / 2, 196);
  label(ctx, 'One seaplane. One erupting volcano. A dusk storm full of people who need you.',
    VIEW_W / 2, 234, 21, '#eafff2');

  panel(ctx, 250, 262, 780, 300, 0.9);
  ctx.textAlign = 'left';
  ctx.font = `bold 19px ${FONT}`; ctx.fillStyle = PALETTE.ringGold;
  ctx.fillText('THE SORTIE', 292, 300);
  ctx.font = `17px ${FONT}`; ctx.fillStyle = PALETTE.hudInk;
  const lines = [
    '◉  Thread gold gates over the islands to prove the storm route',
    '✚  Winch survivors from rafts — fly low and slow over the beacon',
    '▶  Land on Port Ember runway to deliver, refuel and repair',
    '▣  Drop supply crates on cut-off villages (SPACE)',
    '▲  Finish through the CALDERA RING over the erupting crater',
    '◆  Fuel and hull are decisions: boost and crashes cost both',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 292, 332 + i * 30));
  ctx.font = `bold 17px ${FONT}`; ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('W/S throttle · Arrows/A,D fly · Mouse steer · B boost · X brake · C camera · H help', 292, 532);

  game.difficulties.forEach((diff, i) => {
    const x = 250 + i * 268, y = 584, w = 244, h = 92;
    const selected = game.difficultyIndex === i;
    ctx.fillStyle = selected ? 'rgba(232,87,42,0.92)' : 'rgba(10,18,26,0.88)';
    roundRect(ctx, x, y, w, h, 13); ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.ringGold : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 4 : 2; roundRect(ctx, x, y, w, h, 13); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `900 25px ${FONT}`; ctx.fillStyle = '#ffffff';
    ctx.fillText(`${i + 1} · ${diff.label}`, x + w / 2, y + 36);
    ctx.font = `14px ${FONT}`; ctx.fillStyle = selected ? '#ffe9d2' : PALETTE.hudDim;
    wrapText(ctx, diff.blurb, x + w / 2, y + 60, w - 26, 17);
  });
  if (Math.sin(time * 3.4) > -0.55) {
    label(ctx, 'PRESS ENTER OR CLICK TO FLY', VIEW_W / 2, 704, 20, '#ffffff');
  }
  ctx.textAlign = 'left';
}

export function drawHelpOverlay(ctx) {
  ctx.fillStyle = 'rgba(6,10,18,0.78)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 340, 72, 600, 592, 0.96);
  label(ctx, 'PILOT HANDBOOK', VIEW_W / 2, 146, 32, PALETTE.ringGold);
  ctx.font = `17px ${FONT}`; ctx.textAlign = 'left';
  CONTROLS_TEXT.forEach(([key, what], i) => {
    const y = 196 + i * 34;
    ctx.fillStyle = PALETTE.hudAmber; ctx.font = `bold 17px ${FONT}`;
    ctx.fillText(key, 392, y);
    ctx.fillStyle = PALETTE.hudInk; ctx.font = `17px ${FONT}`;
    ctx.fillText(what, 640, y);
  });
  ctx.font = `16px ${FONT}`; ctx.fillStyle = PALETTE.hudDim;
  const tips = [
    'Stall below 94 km/h: nose down and add throttle.',
    'Land slow on the lit runway, or settle gently on open water.',
    'Gold arrow on the compass points at your mission.',
    'Press H or Esc to close.',
  ];
  tips.forEach((tip, i) => ctx.fillText(tip, 392, 584 + i * 24));
  ctx.textAlign = 'left';
}

export function drawPauseScreen(ctx) {
  ctx.fillStyle = 'rgba(6,10,18,0.66)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  label(ctx, 'PAUSED', VIEW_W / 2, 330, 54, '#ffffff');
  label(ctx, 'The storm waits for no one — except you. Press P to fly on.', VIEW_W / 2, 376, 20, PALETTE.hudDim);
}

export function drawEndScreen(ctx, game, won) {
  ctx.fillStyle = won ? 'rgba(10,26,18,0.62)' : 'rgba(30,8,10,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 320, 120, 640, 452, 0.94);
  label(ctx, won ? 'SORTIE COMPLETE!' : 'SORTIE LOST', VIEW_W / 2, 196, 46,
    won ? PALETTE.ringGold : PALETTE.hudRed);
  label(ctx, won
    ? 'Every survivor home, every village fed, caldera threaded.'
    : game.loseReason || 'The storm took the seaplane.',
    VIEW_W / 2, 238, 19, PALETTE.hudInk);
  const stats = [
    ['FINAL SCORE', game.score.toLocaleString('en-US')],
    ['MISSIONS FLOWN', `${game.missionsDone} / ${game.missions.length}`],
    ['SURVIVORS DELIVERED', String(game.survivorsDelivered)],
    ['GATES THREADED', String(game.gatesThreaded)],
    ['BEST COMBO', `x${game.bestCombo}`],
    ['FLIGHT TIME', formatTime(game.elapsed)],
    ['DIFFICULTY', game.difficulty.label],
  ];
  stats.forEach(([name, value], i) => {
    const y = 292 + i * 38;
    ctx.font = `bold 17px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(name, 430, y);
    ctx.textAlign = 'right'; ctx.font = `bold 21px ${FONT}`; ctx.fillStyle = '#ffffff';
    ctx.fillText(value, 850, y);
    ctx.fillStyle = 'rgba(61,107,90,0.45)'; ctx.fillRect(430, y + 10, 420, 1.4);
  });
  label(ctx, 'PRESS ENTER TO FLY AGAIN · T FOR TITLE', VIEW_W / 2, 614, 20, '#ffffff');
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, yy); line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

export { VOLCANO };
