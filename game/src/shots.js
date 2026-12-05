// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot, so the frame
// is what a short game really looks like and the same seed always gives the same frame.
import { DEPOTS, HOME, STEP } from './config.js';
import { angleDifference, autopilotControl } from './ship.js';
import { EVENT_LOSE, EVENT_WIN } from './world.js';
import { SCREEN_LOST, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 48;
const END_LIMIT_SECONDS = 900;
const SAMPLE = STEP;

/** Pick where the pilot flies next: the nearest unsurveyed site, a depot when fuel runs low, home when the survey is done. */
function chooseDestination(world) {
  const state = world.state;
  const ship = state.ship;
  const surveyed = state.sites.filter((site) => site.surveyed).length;
  const homeDistance = Math.hypot(HOME.x - ship.x, HOME.y - ship.y);
  if (surveyed === state.sites.length) {
    // Head home — but top up at a depot first if the tanks cannot make it.
    if (state.fuel < 55 && homeDistance > 500) {
      const { point } = world.nearestRefuel();
      if (point !== HOME) return point;
    }
    return HOME;
  }
  if (state.fuel < 55) {
    const { point } = world.nearestRefuel();
    return point;
  }
  let best = null;
  let bestDistance = Infinity;
  for (const site of state.sites) {
    if (site.surveyed) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = site;
    }
  }
  return best;
}

/** A rock dead ahead gets a swerve: cut the throttle, brake and turn away from it. */
function avoidRocks(state) {
  const ship = state.ship;
  const aheadX = ship.x + ship.vx * 1.4;
  const aheadY = ship.y + ship.vy * 1.4;
  for (const rock of state.asteroids) {
    const d = Math.hypot(rock.x - aheadX, rock.y - aheadY);
    if (d < rock.radius + 80) {
      const away = Math.atan2(ship.y - rock.y, ship.x - rock.x);
      const diff = angleDifference(away, ship.angle);
      return { thrust: 0, turn: Math.abs(diff) < 0.1 ? 0 : diff > 0 ? 1 : -1, brake: true };
    }
  }
  return null;
}

/** One autopilot step: fly to the destination, then hold still until its scan completes. */
function pilotStep(world) {
  const state = world.state;
  const ship = state.ship;
  const swerve = avoidRocks(state);
  if (swerve) return swerve;
  const destination = chooseDestination(world);
  if (state.scanning) return { thrust: 0, turn: 0, brake: true };
  const distance = Math.hypot(destination.x - ship.x, destination.y - ship.y);
  const nearSite = state.sites.find((site) => !site.surveyed && Math.hypot(site.x - ship.x, site.y - ship.y) < 200);
  if (nearSite && distance < 200) {
    // Creep in close, then sit still for the scan.
    if (distance < 60) return { thrust: 0, turn: 0, brake: Math.hypot(ship.vx, ship.vy) > 20 };
    return autopilotControl(ship, nearSite, 45);
  }
  const isRefuel = destination === HOME || DEPOTS.some((depot) => depot === destination);
  return autopilotControl(ship, destination, isRefuel ? 45 : 60);
}

function runFor(world, seconds, pilot) {
  let events = 0;
  for (let index = 0; index < seconds / SAMPLE; index += 1) {
    events |= world.step(SAMPLE, pilot ? pilotStep(world) : { thrust: 0, turn: 0, brake: false }, false);
    if (events & (EVENT_WIN | EVENT_LOSE)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { thrust: 0, turn: 0, brake: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const events = runFor(world, limit, true);
  const state = world.state;
  if (events & EVENT_WIN) return { screen: SCREEN_WON, best: state.score };
  if (events & EVENT_LOSE) return { screen: SCREEN_LOST, best: 0 };
  return { screen: SCREEN_PLAY, best: 0 };
}
