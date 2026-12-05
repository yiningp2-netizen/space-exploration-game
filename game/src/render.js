// Everything the player sees: the Reach, the ship, the HUD, the log and the screens.
// The canvas fills the window; the camera follows the ship and the HUD is laid out in screen space.
import { DEPOTS, HOME, SCAN, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

const PANEL = 'rgba(8, 16, 34, 0.78)';
const PANEL_EDGE = 'rgba(140, 180, 255, 0.35)';
const INK = '#dfe8ff';
const DIM = '#9db1d8';
const FUEL_COLOR = '#7fe0a8';
const HULL_COLOR = '#f0a35e';
const DATA_COLOR = '#7cc0f0';

function font(size, weight = 600) {
  return `${weight} ${size}px "Segoe UI", system-ui, -apple-system, sans-serif`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, fraction, color) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(4, w * Math.min(1, Math.max(0, fraction))), h, 3);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let viewWidth = 0;
  let viewHeight = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewWidth = window.innerWidth;
    viewHeight = window.innerHeight;
    canvas.width = Math.round(viewWidth * dpr);
    canvas.height = Math.round(viewHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function cameraFor(state, screen) {
    // The title screen drifts slowly over the middle of the Reach.
    const focus = screen === SCREEN_TITLE
      ? { x: WORLD.width / 2 + Math.sin(state.time * 0.05) * 300, y: WORLD.height / 2 + Math.cos(state.time * 0.04) * 180 }
      : state.ship;
    let x = focus.x - viewWidth / 2;
    let y = focus.y - viewHeight / 2;
    x = Math.max(0, Math.min(WORLD.width - viewWidth, x));
    y = Math.max(0, Math.min(WORLD.height - viewHeight, y));
    if (state.shake > 0) {
      x += (Math.random() - 0.5) * state.shake * 14;
      y += (Math.random() - 0.5) * state.shake * 14;
    }
    return { x, y };
  }

  function drawSpace(state, camera) {
    const gradient = ctx.createLinearGradient(0, 0, 0, viewHeight);
    gradient.addColorStop(0, '#070d24');
    gradient.addColorStop(0.6, '#050914');
    gradient.addColorStop(1, '#0a0f22');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    for (const nebula of state.nebulas) {
      const nx = nebula.x - camera.x;
      const ny = nebula.y - camera.y;
      if (nx < -nebula.radius || nx > viewWidth + nebula.radius || ny < -nebula.radius || ny > viewHeight + nebula.radius) continue;
      const glow = ctx.createRadialGradient(nx, ny, 0, nx, ny, nebula.radius);
      glow.addColorStop(0, nebula.color + '2e');
      glow.addColorStop(1, nebula.color + '00');
      ctx.fillStyle = glow;
      ctx.fillRect(nx - nebula.radius, ny - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const star of state.stars) {
      const sx = star.x * star.layer + camera.x * (1 - star.layer) - camera.x;
      const sy = star.y * star.layer + camera.y * (1 - star.layer) - camera.y;
      const wrappedX = ((sx % WORLD.width) + WORLD.width) % WORLD.width;
      const wrappedY = ((sy % WORLD.height) + WORLD.height) % WORLD.height;
      if (wrappedX > viewWidth || wrappedY > viewHeight) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(state.time * 2 + star.twinkle);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#e8f0ff';
      ctx.fillRect(wrappedX, wrappedY, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawBeacon(point, isHome, showLabel) {
    const pulse = 1 + 0.12 * Math.sin(performance.now() / 400);
    ctx.save();
    ctx.shadowColor = point.glow;
    ctx.shadowBlur = 22;
    ctx.fillStyle = point.color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, point.radius * 0.45 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = point.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(point.x, point.y, point.radius * pulse, 0, Math.PI * 2);
    ctx.stroke();
    if (!showLabel) return;
    ctx.fillStyle = INK;
    ctx.font = font(15);
    ctx.textAlign = 'center';
    ctx.fillText(point.name, point.x, point.y - point.radius - 12);
    ctx.fillStyle = DIM;
    ctx.font = font(12, 500);
    ctx.fillText(isHome ? 'home · refuel' : 'refuel', point.x, point.y + point.radius + 18);
  }

  function drawSites(state, showLabels) {
    for (const site of state.sites) {
      const glow = ctx.createRadialGradient(site.x, site.y, site.radius * 0.4, site.x, site.y, site.radius * 1.9);
      glow.addColorStop(0, site.glow + '55');
      glow.addColorStop(1, site.glow + '00');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius * 1.9, 0, Math.PI * 2);
      ctx.fill();
      if (site.ring) {
        ctx.save();
        ctx.translate(site.x, site.y);
        ctx.rotate(-0.42);
        ctx.strokeStyle = 'rgba(240, 194, 104, 0.75)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.ellipse(0, 0, site.radius * 1.7, site.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const body = ctx.createRadialGradient(
        site.x - site.radius * 0.35, site.y - site.radius * 0.35, site.radius * 0.1,
        site.x, site.y, site.radius,
      );
      body.addColorStop(0, site.glow);
      body.addColorStop(0.55, site.color);
      body.addColorStop(1, '#1a1210');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.arc(site.x + site.radius * 0.3, site.y + site.radius * 0.25, site.radius * 0.34, 0, Math.PI * 2);
      ctx.arc(site.x - site.radius * 0.28, site.y + site.radius * 0.42, site.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      if (!showLabels) continue;
      ctx.fillStyle = INK;
      ctx.font = font(16);
      ctx.textAlign = 'center';
      ctx.fillText(site.name, site.x, site.y - site.radius - 26);
      ctx.fillStyle = DIM;
      ctx.font = font(12, 500);
      ctx.fillText(site.surveyed ? '✓ SURVEYED' : site.kind, site.x, site.y - site.radius - 10);
      if (state.scanning === site) {
        ctx.strokeStyle = '#7cc0f0';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(site.x, site.y, site.radius + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * site.progress);
        ctx.stroke();
        ctx.fillStyle = '#bfe3ff';
        ctx.font = font(15);
        ctx.fillText(`SCANNING ${Math.floor(site.progress * 100)}%`, site.x, site.y + site.radius + 34);
      }
    }
  }

  function drawAsteroids(state, camera) {
    ctx.fillStyle = '#8a7a68';
    ctx.strokeStyle = '#5d5347';
    ctx.lineWidth = 1.5;
    for (const rock of state.asteroids) {
      if (rock.x < camera.x - 60 || rock.x > camera.x + viewWidth + 60
        || rock.y < camera.y - 60 || rock.y > camera.y + viewHeight + 60) continue;
      ctx.beginPath();
      for (let i = 0; i < rock.points.length; i += 1) {
        const angle = rock.rotation + (i / rock.points.length) * Math.PI * 2;
        const r = rock.radius * rock.points[i];
        const px = rock.x + Math.cos(angle) * r;
        const py = rock.y + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawAnomalies(state) {
    for (const anomaly of state.anomalies) {
      const shipDistance = Math.hypot(state.ship.x - anomaly.x, state.ship.y - anomaly.y);
      if (anomaly.found) {
        ctx.strokeStyle = '#c9a7ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(anomaly.x, anomaly.y, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#e3d4ff';
        ctx.font = font(14);
        ctx.textAlign = 'center';
        ctx.fillText(`◆ ${anomaly.name}`, anomaly.x, anomaly.y - 30);
      } else if (shipDistance < 420) {
        const alpha = 0.25 + 0.2 * Math.sin(state.time * 3);
        ctx.strokeStyle = `rgba(201, 167, 255, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(anomaly.x, anomaly.y, 16 + 6 * Math.sin(state.time * 3), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(227, 212, 255, ${alpha + 0.25})`;
        ctx.font = font(13);
        ctx.textAlign = 'center';
        ctx.fillText('? faint signal', anomaly.x, anomaly.y - 28);
      }
    }
  }

  function drawShip(state, thrusting) {
    const ship = state.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (thrusting) {
      const flicker = 16 + Math.random() * 10;
      const flame = ctx.createLinearGradient(-14, 0, -14 - flicker, 0);
      flame.addColorStop(0, '#ffd27a');
      flame.addColorStop(1, 'rgba(255, 106, 44, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-14 - flicker, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8eef7';
    ctx.strokeStyle = '#5f7ea6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7cc0f0';
    ctx.beginPath();
    ctx.arc(6, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawWaypoint(state, camera) {
    const waypoint = state.waypoint;
    if (!waypoint) return;
    const wx = waypoint.x - camera.x;
    const wy = waypoint.y - camera.y;
    ctx.strokeStyle = 'rgba(127, 224, 168, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(state.ship.x - camera.x, state.ship.y - camera.y);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(wx, wy, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 14, wy);
    ctx.lineTo(wx + 14, wy);
    ctx.moveTo(wx, wy - 14);
    ctx.lineTo(wx, wy + 14);
    ctx.stroke();
  }

  function drawResourcePanel(state, surveyed) {
    const x = 16;
    const y = 66;
    const w = 216;
    ctx.fillStyle = PANEL;
    roundRect(ctx, x, y, w, 132, 10);
    ctx.fill();
    ctx.strokeStyle = PANEL_EDGE;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = font(13);
    ctx.fillText('FUEL', x + 14, y + 24);
    bar(ctx, x + 64, y + 13, 138, 12, state.fuel / 100, state.fuel < 25 ? '#ff7a6b' : FUEL_COLOR);
    ctx.fillText('HULL', x + 14, y + 50);
    bar(ctx, x + 64, y + 39, 138, 12, state.hull / 100, state.hull < 30 ? '#ff7a6b' : HULL_COLOR);
    ctx.font = font(20);
    ctx.fillStyle = DATA_COLOR;
    ctx.fillText(`DATA  ${surveyed} / 6`, x + 14, y + 84);
    ctx.fillStyle = INK;
    ctx.font = font(15, 500);
    ctx.fillText(`Credits  ${state.credits}`, x + 14, y + 110);
    ctx.fillStyle = DIM;
    ctx.font = font(13, 500);
    ctx.fillText(`T+ ${formatTime(state.time)}`, x + 128, y + 110);
  }

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const rest = Math.floor(seconds % 60);
    return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }

  function drawObjective(state, surveyed) {
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = font(19);
    ctx.fillText('STARLIGHT DRIFT', 16, 28);
    ctx.fillStyle = state.refuelling ? FUEL_COLOR : DIM;
    ctx.font = font(14, 500);
    const objective = state.refuelling
      ? 'Refuelling… tanks filling'
      : surveyed === 6
        ? 'Survey complete — return to Haven Beacon and dock'
        : `Survey the Reach: ${surveyed} of 6 sites mapped`;
    ctx.fillText(objective, 16, 50);
  }

  function drawLogPanel(state) {
    const w = 300;
    const x = viewWidth - w - 16;
    const y = 170;
    const h = 360;
    ctx.fillStyle = PANEL;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PANEL_EDGE;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = font(14);
    ctx.fillText('DISCOVERY LOG', x + 14, y + 26);
    ctx.strokeStyle = PANEL_EDGE;
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 36);
    ctx.lineTo(x + w - 14, y + 36);
    ctx.stroke();
    ctx.font = font(13, 500);
    let lineY = y + 58;
    const shown = state.log.entries.slice(0, 5);
    for (const entry of shown) {
      if (lineY > y + h - 30) break;
      ctx.fillStyle = '#8fd6ff';
      ctx.fillText(entry.stamp, x + 14, lineY);
      lineY += 16;
      ctx.fillStyle = INK;
      for (const line of wrapText(entry.text, w - 28)) {
        if (lineY > y + h - 14) break;
        ctx.fillText(line, x + 14, lineY);
        lineY += 15;
      }
      lineY += 10;
    }
    if (shown.length === 0) {
      ctx.fillStyle = DIM;
      ctx.fillText('Nothing found yet — fly to a site and scan it.', x + 14, lineY);
    }
  }

  function wrapText(text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (ctx.measureText(test).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line !== '') lines.push(line);
    return lines.slice(0, 2);
  }

  function drawMinimap(state) {
    const w = 200;
    const h = 134;
    const x = viewWidth - w - 16;
    const y = 12;
    const scaleX = w / WORLD.width;
    const scaleY = h / WORLD.height;
    ctx.fillStyle = PANEL;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = PANEL_EDGE;
    ctx.lineWidth = 1;
    ctx.stroke();
    const dot = (wx, wy, color, radius) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + wx * scaleX, y + wy * scaleY, radius, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const site of state.sites) {
      dot(site.x, site.y, site.surveyed ? '#7fe0a8' : site.color, site.surveyed ? 4 : 3.5);
    }
    for (const depot of DEPOTS) dot(depot.x, depot.y, '#e8c85a', 3);
    dot(HOME.x, HOME.y, '#7fe0a8', 4);
    if (state.waypoint) {
      ctx.strokeStyle = '#7fe0a8';
      ctx.beginPath();
      ctx.arc(x + state.waypoint.x * scaleX, y + state.waypoint.y * scaleY, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    const ship = state.ship;
    ctx.save();
    ctx.translate(x + ship.x * scaleX, y + ship.y * scaleY);
    ctx.rotate(ship.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = DIM;
    ctx.font = font(11, 500);
    ctx.textAlign = 'left';
    ctx.fillText('THE VERIDIAN REACH', x + 8, y + h - 8);
  }

  function drawHint(screen) {
    ctx.textAlign = 'center';
    ctx.fillStyle = DIM;
    ctx.font = font(13, 500);
    const hint = screen === SCREEN_PLAY
      ? 'W thrust · A/D turn · S brake · click to set a waypoint · slow down near a site to scan · P pause · M sound'
      : screen === SCREEN_PAUSED
        ? 'P or Esc to resume · R to restart'
        : '';
    if (hint) ctx.fillText(hint, viewWidth / 2, viewHeight - 16);
  }

  function drawTitleScreen(state, best) {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.55)';
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2f6ff';
    ctx.font = font(54);
    ctx.fillText('STARLIGHT DRIFT', viewWidth / 2, viewHeight / 2 - 118);
    ctx.fillStyle = '#8fd6ff';
    ctx.font = font(21, 500);
    ctx.fillText('A survey of the Veridian Reach', viewWidth / 2, viewHeight / 2 - 78);
    ctx.fillStyle = INK;
    ctx.font = font(17, 500);
    ctx.fillText('Pilot the skiff Kestrel. Map all six sites, mind your fuel,', viewWidth / 2, viewHeight / 2 - 30);
    ctx.fillText('dodge the rocks — and bring the survey home to Haven Beacon.', viewWidth / 2, viewHeight / 2 - 4);
    ctx.fillStyle = DIM;
    ctx.font = font(15, 500);
    ctx.fillText('W thrust · A/D turn · S brake · click to set a waypoint · P pause · M sound', viewWidth / 2, viewHeight / 2 + 36);
    ctx.fillStyle = '#ffd27a';
    ctx.font = font(19);
    const blink = 0.65 + 0.35 * Math.sin(performance.now() / 350);
    ctx.globalAlpha = blink;
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', viewWidth / 2, viewHeight / 2 + 84);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = DIM;
      ctx.font = font(14, 500);
      ctx.fillText(`Best survey score: ${best}`, viewWidth / 2, viewHeight / 2 + 116);
    }
  }

  function drawEndScreen(state, screen, best) {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.62)';
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.textAlign = 'center';
    const won = screen === SCREEN_WON;
    ctx.fillStyle = won ? '#7fe0a8' : '#ff8a7a';
    ctx.font = font(46);
    ctx.fillText(won ? 'SURVEY COMPLETE' : state.loseReason === 'stranded' ? 'STRANDED' : 'SHIP LOST', viewWidth / 2, viewHeight / 2 - 96);
    ctx.fillStyle = INK;
    ctx.font = font(18, 500);
    ctx.fillText(
      won ? 'The Reach is mapped. The Kestrel brought it all home.'
        : state.loseReason === 'stranded' ? 'Tanks dry, far from any beacon. The Kestrel drifts dark.'
          : 'Hull breached in the rocks. The Kestrel is lost.',
      viewWidth / 2, viewHeight / 2 - 58,
    );
    ctx.font = font(19);
    ctx.fillStyle = DATA_COLOR;
    ctx.fillText(
      `Data ${state.data} · Sites ${state.sites.filter((s) => s.surveyed).length} / 6 · Time ${formatTime(state.time)} · Fuel ${Math.round(state.fuel)} · Hull ${Math.round(state.hull)}`,
      viewWidth / 2, viewHeight / 2 - 12,
    );
    if (won) {
      ctx.fillStyle = '#ffd27a';
      ctx.font = font(26);
      ctx.fillText(`SCORE  ${state.score}`, viewWidth / 2, viewHeight / 2 + 34);
    }
    ctx.fillStyle = DIM;
    ctx.font = font(15, 500);
    ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', viewWidth / 2, viewHeight / 2 + 78);
    if (best > 0) {
      ctx.fillText(`Best survey score: ${best}`, viewWidth / 2, viewHeight / 2 + 106);
    }
  }

  function drawPausedScreen() {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.6)';
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.font = font(44);
    ctx.fillText('PAUSED', viewWidth / 2, viewHeight / 2 - 10);
    ctx.fillStyle = DIM;
    ctx.font = font(16, 500);
    ctx.fillText('P or Esc to resume · R to restart', viewWidth / 2, viewHeight / 2 + 28);
  }

  return {
    draw(state, screen, extras) {
      const camera = cameraFor(state, screen);
      ctx.save();
      ctx.translate(-camera.x, -camera.y);
      drawSpace(state, camera);
      drawAsteroids(state, camera);
      drawBeacon(HOME, true, screen !== SCREEN_TITLE);
      for (const depot of DEPOTS) drawBeacon(depot, false, screen !== SCREEN_TITLE);
      drawSites(state, screen !== SCREEN_TITLE);
      drawAnomalies(state);
      drawWaypoint(state, camera);
      drawShip(state, extras.thrusting && screen === SCREEN_PLAY);
      ctx.restore();

      const surveyed = state.sites.filter((site) => site.surveyed).length;
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        drawObjective(state, surveyed);
        drawResourcePanel(state, surveyed);
        drawLogPanel(state);
        drawMinimap(state);
        drawHint(screen);
      }
      if (screen === SCREEN_TITLE) drawTitleScreen(state, extras.best);
      if (screen === SCREEN_WON || screen === SCREEN_LOST) drawEndScreen(state, screen, extras.best);
      if (screen === SCREEN_PAUSED) drawPausedScreen();
    },
  };
}
