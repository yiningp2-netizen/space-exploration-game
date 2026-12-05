// The simulation: the ship, the sites, the rocks and the clock.
// One fixed step moves everything; the return value is a bitmask of what happened.
import {
  ANOMALIES, BELTS, DEPOTS, DOCK, FUEL, HOME, HULL, SCAN, SHIP, SITES, STARS, STEP, WORLD,
} from './config.js';
import { createRandom } from './random.js';
import { createLog } from './log.js';
import { flyShip } from './ship.js';

export const EVENT_SCAN = 1;
export const EVENT_ANOMALY = 2;
export const EVENT_HIT = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;
export const EVENT_REFUEL = 32;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function buildAsteroids(random) {
  const rocks = [];
  for (const belt of BELTS) {
    for (let i = 0; i < belt.count; i += 1) {
      const angle = random.next() * Math.PI * 2;
      const stretch = Math.sqrt(random.next());
      const radius = random.range(9, 22);
      const points = [];
      const vertices = random.int(6, 9);
      for (let v = 0; v < vertices; v += 1) points.push(random.range(0.7, 1.15));
      rocks.push({
        x: belt.cx + Math.cos(angle) * belt.rx * stretch,
        y: belt.cy + Math.sin(angle) * belt.ry * stretch,
        vx: random.range(-9, 9),
        vy: random.range(-7, 7),
        radius,
        rotation: random.next() * Math.PI * 2,
        spin: random.range(-0.25, 0.25),
        points,
      });
    }
  }
  return rocks;
}

function buildStars(random) {
  const stars = [];
  for (let i = 0; i < STARS; i += 1) {
    stars.push({
      x: random.range(0, WORLD.width),
      y: random.range(0, WORLD.height),
      size: random.range(0.6, 2.2),
      layer: random.pick([0.25, 0.5, 1]),
      twinkle: random.range(0, Math.PI * 2),
    });
  }
  const nebulas = [];
  const nebulaColors = ['#1d3a5f', '#3a1d4f', '#123f33', '#4f2d1d'];
  for (let i = 0; i < 6; i += 1) {
    nebulas.push({
      x: random.range(0, WORLD.width),
      y: random.range(0, WORLD.height),
      radius: random.range(420, 760),
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  return { stars, nebulas };
}

export function createWorld(seed) {
  const log = createLog();
  let state = null;

  function build() {
    const random = createRandom(seed);
    const sky = buildStars(random);
    state = {
      time: 0,
      fuel: FUEL.max,
      hull: HULL.max,
      data: 0,
      credits: 0,
      score: 0,
      ship: { x: HOME.x, y: HOME.y + 60, vx: 0, vy: 0, angle: -Math.PI / 2 },
      sites: SITES.map((site) => ({ ...site, surveyed: false, progress: 0 })),
      anomalies: ANOMALIES.map((anomaly) => ({ ...anomaly, found: false })),
      asteroids: buildAsteroids(random),
      stars: sky.stars,
      nebulas: sky.nebulas,
      log,
      status: 'flying',
      loseReason: '',
      waypoint: null,
      scanning: null,
      refuelling: false,
      invulnerable: 0,
      shake: 0,
      scanBeep: 0,
    };
    log.add(0, 'Survey skiff Kestrel left Haven Beacon. Six sites wait in the Reach.');
  }

  build();

  function surveyedCount() {
    return state.sites.filter((site) => site.surveyed).length;
  }

  function nearestRefuel() {
    const points = [HOME, ...DEPOTS];
    let best = null;
    let bestDistance = Infinity;
    for (const point of points) {
      const d = distance(state.ship.x, state.ship.y, point.x, point.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = point;
      }
    }
    return { point: best, distance: bestDistance };
  }

  function step(dt, control, attract) {
    if (state.status !== 'flying') return 0;
    let events = 0;
    state.time += dt;
    const speed = flyShip(state.ship, control, dt);
    if (state.invulnerable > 0) state.invulnerable -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2);

    // Thrust burns fuel; drifting is free.
    if (!attract && control.thrust > 0) {
      state.fuel = Math.max(0, state.fuel - FUEL.burnPerSecond * control.thrust * dt);
    }

    // Rocks drift and tumble.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rotation += rock.spin * dt;
      if (rock.x < -40) rock.x = WORLD.width + 40;
      if (rock.x > WORLD.width + 40) rock.x = -40;
      if (rock.y < -40) rock.y = WORLD.height + 40;
      if (rock.y > WORLD.height + 40) rock.y = -40;
    }

    // A rock strike costs hull, knocks the ship and buys a second of grace.
    if (!attract && state.invulnerable <= 0) {
      for (const rock of state.asteroids) {
        if (distance(state.ship.x, state.ship.y, rock.x, rock.y) < rock.radius + SHIP.radius - 2) {
          state.hull = Math.max(0, state.hull - HULL.hitDamage);
          state.invulnerable = 1.5;
          state.shake = 0.6;
          const push = Math.atan2(state.ship.y - rock.y, state.ship.x - rock.x);
          state.ship.vx += Math.cos(push) * 120;
          state.ship.vy += Math.sin(push) * 120;
          log.add(state.time, 'Hull strike in the rocks — plating held, but it cost us.');
          events |= EVENT_HIT;
          break;
        }
      }
    }

    // Scanning: hold still near an unsurveyed site and the survey fills in.
    state.scanning = null;
    if (!attract) {
      for (const site of state.sites) {
        if (site.surveyed) continue;
        const d = distance(state.ship.x, state.ship.y, site.x, site.y);
        if (d < SCAN.range + site.radius && speed < SCAN.maxSpeed) {
          state.scanning = site;
          site.progress += SCAN.perSecond * dt;
          state.scanBeep += dt;
          if (site.progress >= 1) {
            site.surveyed = true;
            site.progress = 1;
            state.data += 10;
            state.credits += 25;
            log.add(state.time, `Surveyed ${site.name}: ${site.survey}`);
            events |= EVENT_SCAN;
          }
          break;
        }
      }
    }

    // Hidden anomalies answer when the ship drifts close.
    if (!attract) {
      for (const anomaly of state.anomalies) {
        if (anomaly.found) continue;
        if (distance(state.ship.x, state.ship.y, anomaly.x, anomaly.y) < 260) {
          anomaly.found = true;
          state.data += 5;
          state.credits += 15;
          log.add(state.time, `Anomaly — ${anomaly.name}: ${anomaly.blurb}`);
          events |= EVENT_ANOMALY;
        }
      }
    }

    // Docked slow at a beacon or depot, the tanks fill again.
    const { distance: dockDistance } = nearestRefuel();
    state.refuelling = false;
    if (!attract && dockDistance < DOCK.range && speed < DOCK.maxSpeed && state.fuel < FUEL.max) {
      state.fuel = Math.min(FUEL.max, state.fuel + FUEL.refillPerSecond * dt);
      state.refuelling = true;
      events |= EVENT_REFUEL;
    }

    if (attract) return events;

    // The survey is done when every site is mapped; dock at Haven to bring it home.
    if (surveyedCount() === SITES.length) {
      const homeDistance = distance(state.ship.x, state.ship.y, HOME.x, HOME.y);
      if (homeDistance < DOCK.range && speed < DOCK.maxSpeed) {
        state.status = 'won';
        state.score = state.data * 100 + Math.round(state.hull) + Math.round(state.fuel)
          + Math.max(0, 900 - Math.floor(state.time));
        log.add(state.time, 'Full survey delivered at Haven Beacon. The Reach is mapped.');
        events |= EVENT_WIN;
        return events;
      }
    }

    if (state.hull <= 0) {
      state.status = 'lost';
      state.loseReason = 'hull';
      log.add(state.time, 'Hull breached. The Kestrel is lost.');
      events |= EVENT_LOSE;
    } else if (state.fuel <= 0 && !state.refuelling) {
      state.status = 'lost';
      state.loseReason = 'stranded';
      log.add(state.time, 'Tanks dry, far from any beacon. The Kestrel drifts dark.');
      events |= EVENT_LOSE;
    }
    return events;
  }

  return {
    get state() {
      return state;
    },
    reset() {
      build();
    },
    step,
    surveyedCount,
    nearestRefuel,
  };
}
