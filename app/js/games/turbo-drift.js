// Turbo Drift — 1-10 player shared-screen top-down party racing with 3 tracks, drift, boost pads, and items.

const W = 1920;
const H = 1080;
const TOTAL_LAPS = 3;
const SAMPLES = 180;

const TRACKS = {
  winter: {
    name: 'Winter Circuit',
    bg: '#1b3554',
    snow: true,
    road: '#334155',
    kerbA: '#ef4444',
    kerbB: '#f8fafc',
    roadHalf: 112,
    points: [
      [420, 230], [920, 195], [1460, 235], [1660, 420],
      [1560, 620], [1220, 580], [1160, 750], [1500, 860],
      [980, 910], [420, 875], [240, 660], [260, 390],
    ],
  },
  speedway: {
    name: 'Classic Speedway',
    bg: '#1c4532',
    snow: false,
    road: '#2d3748',
    kerbA: '#f59e0b',
    kerbB: '#ffffff',
    roadHalf: 122,
    points: [
      [420, 240], [960, 200], [1500, 240], [1670, 540],
      [1500, 850], [960, 890], [420, 850], [250, 540],
    ],
  },
  chaos: {
    name: 'Ribbon Grand Prix',
    bg: '#231942',
    snow: false,
    road: '#312e4b',
    kerbA: '#06b6d4',
    kerbB: '#f472b6',
    roadHalf: 108,
    points: [
      [300, 300], [720, 210], [1020, 420], [1340, 210],
      [1640, 340], [1600, 760], [1260, 880], [960, 660],
      [660, 880], [290, 760],
    ],
  },
};

function catmullRom(pts, samples) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < samples; i++) {
    const u = (i / samples) * n;
    const seg = Math.floor(u) % n;
    const t = u - Math.floor(u);
    const p0 = pts[(seg - 1 + n) % n];
    const p1 = pts[seg];
    const p2 = pts[(seg + 1) % n];
    const p3 = pts[(seg + 2) % n];
    const t2 = t * t, t3 = t2 * t;
    const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
    const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
    out.push({ x, y });
  }
  return out;
}

const ITEMS = ['TURBO', 'SNOWBALL', 'SHIELD'];
const ITEM_EMOJI = { TURBO: '🚀', SNOWBALL: '❄️', SHIELD: '🛡️' };

export default {
  id: 'turbo-drift',
  title: 'Turbo Drift',
  genre: 'Racing',
  icon: '🏎️',
  colors: ['#3b82f6', '#06b6d4'],
  tagline: '10-kart top-down racing with auto-gas, drift, nitro & items!',
  description: 'Steer left/right on the D-pad — acceleration is automatic! Hit boost pads, grab mystery item boxes, fire snowballs, and finish 3 laps first.',
  controlHint: 'D-Pad Steer + NITRO + ITEM',
  phoneTip: 'Auto-Gas ON · Steer Left/Right · Tap NITRO & ITEM!',
  botFillTarget: 6,
  options: [
    { value: 'winter', label: '❄️ Winter Circuit' },
    { value: 'speedway', label: '🏁 Classic Speedway' },
    { value: 'chaos', label: '🌀 Ribbon GP' },
  ],
  layout: {
    stick: 'dpad',
    orientation: 'landscape',
    arrangement: 'arc',
    buttons: [
      { id: 'nitro', label: 'NITRO', color: '#f59e0b', size: 'large' },
      { id: 'item', label: 'ITEM', color: '#06b6d4' },
    ],
  },

  create(api) {
    const trk = TRACKS[api.option] || TRACKS.winter;
    const spline = catmullRom(trk.points, SAMPLES);
    const roadHalf = trk.roadHalf;

    // Precompute boost pads and item boxes along track
    const boostIndices = [28, 86, 138];
    const boosts = boostIndices.map((idx) => {
      const p = spline[idx];
      const next = spline[(idx + 2) % SAMPLES];
      return { x: p.x, y: p.y, ang: Math.atan2(next.y - p.y, next.x - p.x) };
    });
    const itemIndices = [48, 108, 158];
    const itemBoxes = itemIndices.flatMap((idx) => {
      const p = spline[idx];
      const next = spline[(idx + 2) % SAMPLES];
      const ang = Math.atan2(next.y - p.y, next.x - p.x);
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      return [-36, 36].map((off) => ({ x: p.x + nx * off, y: p.y + ny * off, respawn: 0 }));
    });

    // Decorative props safely outside road
    const props = [];
    for (let i = 0; i < 42; i++) {
      const px = 60 + Math.random() * (W - 120);
      const py = 90 + Math.random() * (H - 160);
      const near = nearestPoint(px, py);
      if (near.dist > roadHalf + 48) props.push({ x: px, y: py, s: 14 + Math.random() * 14 });
    }

    // Spawn karts in a 2x5 staggered grid following the actual track spline behind start line (index 0)
    const startP = spline[0];
    const nextP = spline[2];
    const startAng = Math.atan2(nextP.y - startP.y, nextP.x - startP.x);

    const karts = api.participants.map((p, i) => {
      const row = Math.floor(i / 2);
      const col = (i % 2) === 0 ? -1 : 1;
      const wpIdx = (SAMPLES - 2 - row * 3) % SAMPLES;
      const wpP = spline[wpIdx];
      const wpNext = spline[(wpIdx + 2) % SAMPLES];
      const ang = Math.atan2(wpNext.y - wpP.y, wpNext.x - wpP.x);
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      const side = col * 36;
      return {
        ...p,
        x: wpP.x + nx * side,
        y: wpP.y + ny * side,
        ang,
        speed: 0,
        nitro: 1.0, // 0..1 bar
        boostTimer: 0,
        shieldTimer: 0,
        spinTimer: 0,
        item: null,
        lap: 0,
        wp: 0,
        progress: -row * 0.01,
        finishedAt: null,
        botLane: (Math.random() - 0.5) * roadHalf * 0.75,
        botSkill: 0.92 + Math.random() * 0.14,
        lastUiKey: '',
      };
    });

    const shots = [];
    const particles = [];
    let countdown = 3.0;
    let lastBeep = 4;
    let raceTime = 0;
    let firstFinishTime = null;
    let finished = false;
    let scoreTick = 0;

    function nearestPoint(x, y) {
      let bestIdx = 0;
      let bestD2 = Infinity;
      for (let i = 0; i < SAMPLES; i++) {
        const dx = spline[i].x - x;
        const dy = spline[i].y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
      }
      return { idx: bestIdx, dist: Math.sqrt(bestD2) };
    }

    function spawnSmoke(x, y, color, r = 8) {
      particles.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, r, color, life: 0.35, max: 0.35 });
    }

    function computeBotInput(k) {
      const lookIdx = (k.wp + 9) % SAMPLES;
      const tgt = spline[lookIdx];
      const next = spline[(lookIdx + 2) % SAMPLES];
      const tang = Math.atan2(next.y - tgt.y, next.x - tgt.x);
      const tx = tgt.x - Math.sin(tang) * k.botLane;
      const ty = tgt.y + Math.cos(tang) * k.botLane;
      const desired = Math.atan2(ty - k.y, tx - k.x);
      let diff = desired - k.ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return {
        x: diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0,
        y: 0,
        buttons: { nitro: Math.abs(diff) < 0.25 && k.nitro > 0.55 },
        pressed: { item: Boolean(k.item) && Math.random() < 0.04 },
      };
    }

    function sortedKarts() {
      return [...karts].sort((a, b) => {
        if (a.finishedAt !== null && b.finishedAt !== null) return a.finishedAt - b.finishedAt;
        if (a.finishedAt !== null) return -1;
        if (b.finishedAt !== null) return 1;
        return b.progress - a.progress;
      });
    }

    function finishRace() {
      if (finished) return;
      finished = true;
      const ranked = sortedKarts().map((k, idx) => ({
        slot: k.slot,
        name: k.name,
        color: k.color,
        emoji: k.emoji,
        isBot: k.isBot,
        scoreLabel: k.finishedAt !== null ? `${k.finishedAt.toFixed(1)}s` : `Lap ${Math.min(TOTAL_LAPS, k.lap + 1)}/${TOTAL_LAPS}`,
      }));
      api.finish(ranked, `🏁 ${ranked[0]?.name} Takes the Checkered Flag!`);
    }

    return {
      onRename(slot, name) {
        const k = karts.find((x) => x.slot === slot && !x.isBot);
        if (k) k.name = name;
      },
      update(dt) {
        if (finished) return;
        const humanInputs = new Map();
        for (const k of karts) {
          if (!k.isBot) humanInputs.set(k.slot, api.readInput(k.slot));
        }

        if (countdown > 0) {
          countdown -= dt;
          const sec = Math.ceil(countdown);
          if (sec < lastBeep && sec >= 1) { lastBeep = sec; api.sfx.tick(); }
          api.setTimer(countdown > 0 ? `🚦 ${Math.max(1, Math.ceil(countdown))}` : 'GO!');
          if (countdown <= 0) api.sfx.go();
          return;
        }

        raceTime += dt;
        const leader = sortedKarts()[0];
        const leaderLap = Math.min(TOTAL_LAPS, (leader?.lap ?? 0) + 1);
        if (firstFinishTime !== null) {
          const left = Math.max(0, 8 - (raceTime - firstFinishTime));
          api.setTimer(`FINISH IN ${Math.ceil(left)}s`, true);
          if (left <= 0 || karts.every((k) => k.finishedAt !== null)) return finishRace();
        } else {
          api.setTimer(`LAP ${leaderLap}/${TOTAL_LAPS} · ${Math.max(0, Math.ceil(85 - raceTime))}s`, raceTime > 72);
          if (raceTime >= 85) return finishRace();
        }

        for (const box of itemBoxes) {
          if (box.respawn > 0) box.respawn = Math.max(0, box.respawn - dt);
        }

        for (const k of karts) {
          const inp = (k.isBot || k.finishedAt !== null) ? computeBotInput(k) : humanInputs.get(k.slot);
          k.boostTimer = Math.max(0, k.boostTimer - dt);
          k.shieldTimer = Math.max(0, k.shieldTimer - dt);
          k.spinTimer = Math.max(0, k.spinTimer - dt);

          const near = nearestPoint(k.x, k.y);
          const offRoad = near.dist > roadHalf;
          const usingNitro = Boolean(inp.buttons?.nitro) && k.nitro > 0.05 && k.spinTimer <= 0;
          if (usingNitro) k.nitro = Math.max(0, k.nitro - dt * 0.55);
          else k.nitro = Math.min(1, k.nitro + dt * 0.14);

          if (inp.pressed?.item && k.item && k.spinTimer <= 0) {
            const used = k.item;
            k.item = null;
            if (used === 'TURBO') {
              k.boostTimer = 1.8;
              api.sfx.dash();
              if (!k.isBot) api.pad(k.slot, { vibrate: 110 });
            } else if (used === 'SHIELD') {
              k.shieldTimer = 4.5;
              api.sfx.pickup();
            } else if (used === 'SNOWBALL') {
              shots.push({
                owner: k.slot,
                x: k.x + Math.cos(k.ang) * 32,
                y: k.y + Math.sin(k.ang) * 32,
                vx: Math.cos(k.ang) * 760,
                vy: Math.sin(k.ang) * 760,
                life: 2.2,
              });
              api.sfx.dash();
            }
          }

          if (k.spinTimer > 0) {
            k.ang += dt * 11;
            k.speed *= Math.pow(0.25, dt);
          } else {
            const steer = inp.x || 0;
            const turnRate = offRoad ? 2.5 : 3.2;
            k.ang += steer * turnRate * dt;

            let maxSpd = 355 * (k.isBot ? k.botSkill : 1);
            if (offRoad) maxSpd *= 0.62;
            if (usingNitro) maxSpd *= 1.32;
            if (k.boostTimer > 0) maxSpd *= 1.48;

            const brake = (inp.y || 0) > 0.5;
            const accel = brake ? -320 : 280;
            k.speed = Math.max(-100, Math.min(maxSpd, k.speed + accel * dt));
            if (k.speed > maxSpd) k.speed = maxSpd;

            if (Math.abs(steer) > 0.5 && k.speed > 240 && Math.random() < 0.35) {
              spawnSmoke(k.x - Math.cos(k.ang) * 18, k.y - Math.sin(k.ang) * 18, trk.snow ? '#e0f2fe' : '#cbd5e1', 7);
            }
            if (usingNitro || k.boostTimer > 0) {
              spawnSmoke(k.x - Math.cos(k.ang) * 20, k.y - Math.sin(k.ang) * 20, '#fbbf24', 9);
            }
          }

          k.x = Math.max(36, Math.min(W - 36, k.x + Math.cos(k.ang) * k.speed * dt));
          k.y = Math.max(76, Math.min(H - 64, k.y + Math.sin(k.ang) * k.speed * dt));

          // Boost pads
          for (const bp of boosts) {
            if (Math.hypot(k.x - bp.x, k.y - bp.y) < 44 && k.boostTimer < 0.6) {
              k.boostTimer = 1.1;
              api.sfx.dash();
              if (!k.isBot) api.pad(k.slot, { vibrate: 70 });
            }
          }

          // Item boxes
          if (!k.item) {
            for (const box of itemBoxes) {
              if (box.respawn <= 0 && Math.hypot(k.x - box.x, k.y - box.y) < 34) {
                box.respawn = 6.0;
                k.item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
                api.sfx.pickup();
                if (!k.isBot) api.pad(k.slot, { vibrate: 55 });
              }
            }
          }

          // Track progress & lap counting (forward wrap detection)
          const prevWp = k.wp;
          const delta = (near.idx - prevWp + SAMPLES) % SAMPLES;
          if (delta > 0 && delta < SAMPLES * 0.45) {
            if (prevWp > SAMPLES * 0.72 && near.idx < SAMPLES * 0.28) {
              k.lap += 1;
              if (k.lap >= TOTAL_LAPS && k.finishedAt === null) {
                k.finishedAt = raceTime;
                if (firstFinishTime === null) firstFinishTime = raceTime;
                api.sfx.correct();
              }
            }
            k.wp = near.idx;
          }
          k.progress = k.lap + k.wp / SAMPLES;

          if (!k.isBot) {
            const uiKey = `${k.item || ''}:${k.nitro < 0.1 ? 1 : 0}`;
            if (uiKey !== k.lastUiKey) {
              k.lastUiKey = uiKey;
              const dis = [];
              if (!k.item) dis.push('item');
              if (k.nitro < 0.1) dis.push('nitro');
              api.pad(k.slot, { disabled: dis, highlight: k.item ? ['item'] : [] });
              if (k.item) {
                api.sendPhone(k.slot, {
                  banner: `${ITEM_EMOJI[k.item]} GOT ${k.item}!`,
                  subtext: 'Tap ITEM to fire it!',
                });
              }
            }
          }
        }

        // Kart collisions
        for (let i = 0; i < karts.length; i++) {
          for (let j = i + 1; j < karts.length; j++) {
            const a = karts[i], b = karts[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 0.01;
            if (d < 36) {
              const push = (36 - d) * 0.55;
              a.x -= (dx / d) * push; a.y -= (dy / d) * push;
              b.x += (dx / d) * push; b.y += (dy / d) * push;
            }
          }
        }

        // Snowball projectiles
        for (let i = shots.length - 1; i >= 0; i--) {
          const s = shots[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt;
          let hit = s.life <= 0 || s.x < 0 || s.x > W || s.y < 0 || s.y > H;
          if (!hit) {
            for (const k of karts) {
              if (k.slot === s.owner) continue;
              if (Math.hypot(k.x - s.x, k.y - s.y) < 28) {
                hit = true;
                if (k.shieldTimer <= 0) {
                  k.spinTimer = 1.0;
                  api.sfx.bump();
                  if (!k.isBot) api.pad(k.slot, { vibrate: 160 });
                } else {
                  k.shieldTimer = 0;
                  api.sfx.tick();
                }
                spawnSmoke(s.x, s.y, '#e0f2fe', 16);
                break;
              }
            }
          }
          if (hit) shots.splice(i, 1);
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }

        scoreTick += dt;
        if (scoreTick >= 0.25) {
          scoreTick = 0;
          api.setScores(sortedKarts().map((k, idx) => ({
            slot: k.slot,
            name: k.name,
            color: k.color,
            value: k.finishedAt !== null ? `🏁 #${idx + 1}` : `#${idx + 1} · L${Math.min(TOTAL_LAPS, k.lap + 1)}`,
          })));
        }
      },

      render(ctx) {
        // Background terrain
        ctx.fillStyle = trk.bg;
        ctx.fillRect(0, 0, W, H);

        // Track decorative trees / pylons
        for (const p of props) {
          if (trk.snow) {
            ctx.fillStyle = '#0f2942';
            ctx.beginPath(); ctx.arc(p.x, p.y + 4, p.s * 0.9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#10b981';
            ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 0.78, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath(); ctx.arc(p.x - 3, p.y - 3, p.s * 0.38, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
          }
        }

        // Draw closed spline road (kerb outer + asphalt + center dashes)
        const traceSpline = () => {
          ctx.beginPath();
          ctx.moveTo(spline[0].x, spline[0].y);
          for (let i = 1; i < SAMPLES; i++) ctx.lineTo(spline[i].x, spline[i].y);
          ctx.closePath();
        };

        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        traceSpline();
        ctx.strokeStyle = trk.kerbA;
        ctx.lineWidth = roadHalf * 2 + 22;
        ctx.stroke();

        ctx.setLineDash([28, 28]);
        traceSpline();
        ctx.strokeStyle = trk.kerbB;
        ctx.lineWidth = roadHalf * 2 + 22;
        ctx.stroke();
        ctx.setLineDash([]);

        traceSpline();
        ctx.strokeStyle = trk.road;
        ctx.lineWidth = roadHalf * 2;
        ctx.stroke();

        ctx.setLineDash([24, 24]);
        traceSpline();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.setLineDash([]);

        // Start/finish checkered bar
        ctx.save();
        ctx.translate(startP.x, startP.y);
        ctx.rotate(startAng);
        const rows = 10;
        const cell = (roadHalf * 2) / rows;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < 2; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#fff' : '#0f172a';
            ctx.fillRect(-cell + c * cell, -roadHalf + r * cell, cell, cell);
          }
        }
        ctx.restore();

        // Boost pads
        for (const bp of boosts) {
          ctx.save();
          ctx.translate(bp.x, bp.y);
          ctx.rotate(bp.ang);
          ctx.fillStyle = '#06b6d4';
          ctx.beginPath();
          ctx.moveTo(26, 0); ctx.lineTo(-18, -20); ctx.lineTo(-8, 0); ctx.lineTo(-18, 20);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(8, 0); ctx.lineTo(-26, -15); ctx.lineTo(-18, 0); ctx.lineTo(-26, 15);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Item boxes
        const pulse = Math.sin(performance.now() * 0.006) * 3;
        for (const box of itemBoxes) {
          if (box.respawn > 0) continue;
          ctx.save();
          ctx.translate(box.x, box.y);
          ctx.rotate(performance.now() * 0.002);
          ctx.fillStyle = '#fbbf24';
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 3;
          ctx.fillRect(-15 - pulse * 0.3, -15 - pulse * 0.3, 30 + pulse * 0.6, 30 + pulse * 0.6);
          ctx.strokeRect(-15 - pulse * 0.3, -15 - pulse * 0.3, 30 + pulse * 0.6, 30 + pulse * 0.6);
          ctx.restore();
          ctx.fillStyle = '#0f172a';
          ctx.font = '900 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', box.x, box.y + 1);
        }

        // Particles
        for (const pt of particles) {
          ctx.globalAlpha = Math.max(0, pt.life / pt.max);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Snowball shots
        for (const s of shots) {
          ctx.fillStyle = '#e0f2fe';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(s.x, s.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }

        // Karts
        for (const k of karts) {
          ctx.save();
          ctx.translate(k.x, k.y);
          ctx.rotate(k.ang);

          // Wheels
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(-16, -18, 12, 6);
          ctx.fillRect(6, -18, 12, 6);
          ctx.fillRect(-16, 12, 12, 6);
          ctx.fillRect(6, 12, 12, 6);

          // Chassis
          ctx.fillStyle = k.color;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(-20, -13, 42, 26, 8);
          ctx.fill();
          ctx.stroke();

          // Cockpit & helmet
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(-2, 0, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(1, 0, 5, 0, Math.PI * 2); ctx.fill();

          // Shield bubble
          if (k.shieldTimer > 0) {
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.restore();

          // Name + item tag
          ctx.font = '800 15px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          const tag = `${k.name}${k.item ? ` ${ITEM_EMOJI[k.item]}` : ''}`;
          const tw = ctx.measureText(tag).width + 14;
          ctx.fillStyle = 'rgba(9, 14, 29, 0.8)';
          ctx.beginPath(); ctx.roundRect(k.x - tw / 2, k.y - 38, tw, 20, 10); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillText(tag, k.x, k.y - 23);
        }

        if (countdown > 0) {
          ctx.fillStyle = 'rgba(9, 14, 29, 0.45)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#fde047';
          ctx.font = '900 160px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(Math.max(1, Math.ceil(countdown))), W / 2, H / 2);
        }
      },
    };
  },
};
