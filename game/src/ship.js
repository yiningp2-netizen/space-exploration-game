// Ship physics: thrust, turning, drag and the autopilot that steers to a waypoint.
// One control shape drives the ship everywhere: { thrust: 0..1, turn: -1..1, brake: bool }.
import { SHIP, WORLD } from './config.js';

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    const scale = SHIP.maxSpeed / speed;
    ship.vx *= scale;
    ship.vy *= scale;
  }
}

export function flyShip(ship, control, dt) {
  ship.angle += control.turn * SHIP.turnRate * dt;
  if (control.brake) {
    const damp = Math.max(0, 1 - SHIP.brake * dt);
    ship.vx *= damp;
    ship.vy *= damp;
  } else {
    const damp = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= damp;
    ship.vy *= damp;
  }
  if (control.thrust > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * control.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * control.thrust * dt;
  }
  clampSpeed(ship);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach has edges: bounce softly off them rather than leaving the map.
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - SHIP.radius) { ship.x = WORLD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - SHIP.radius) { ship.y = WORLD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
  return Math.hypot(ship.vx, ship.vy);
}

function angleDifference(target, current) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export { angleDifference };

/**
 * Steer toward a point: turn to face it, thrust when lined up, brake when close and fast.
 * The pilot cruises: it only burns fuel while below cruise speed, coasting on momentum
 * otherwise, so a long route across the Reach does not drink the tanks dry.
 * Returns a control in the same shape flyShip takes.
 */
export function autopilotControl(ship, target, arriveRadius = 60, cruiseSpeed = 260) {
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const wanted = Math.atan2(dy, dx);
  const diff = angleDifference(wanted, ship.angle);
  const turn = Math.abs(diff) < 0.08 ? 0 : diff > 0 ? 1 : -1;
  // Slow down early: stop distance grows with speed, so brake before overshooting.
  const stopDistance = (speed * speed) / (2 * SHIP.thrust * 0.55) + 30;
  if (distance < arriveRadius) return { thrust: 0, turn: 0, brake: speed > 25 };
  if (distance < stopDistance) return { thrust: 0, turn, brake: true };
  const thrust = Math.abs(diff) < 0.6 && speed < cruiseSpeed ? 1 : 0;
  return { thrust, turn, brake: false };
}
