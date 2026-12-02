// A race from the starting grid to the chequered flag: grid, countdown lights, fixed-step simulation of
// every car, lap counting, timing, positions and gaps, and the results table.
import { CARS, GRID_SLOT_GAP, RIVALS, SIM_DT } from './config.js';
import { createCar, placeCar, updateEngine } from './car.js';
import { stepCar, headingVsRoad } from './physics.js';
import { resolveCars, resolveWalls } from './collisions.js';
import { createDriver, driveCar } from './ai.js';
import { emitWheelEffects } from './effects.js';
import { angleDiff, clamp } from './mathx.js';
import { makeRng } from './rng.js';

const MARKER = 150;
export const COUNTDOWN_START = -4;
export const FIELD_SIZE = 6;
const PLAYER_SLOT = 3;

export function createRace({ track, carIndex, laps, seed, fx, autopilot = false, attract = false }) {
  const rng = makeRng(seed * 13 + 5);
  const cars = [];
  const player = createCar({ specIndex: carIndex, liveryIndex: 0, name: 'YOU', isPlayer: !attract, number: 7 });
  const rivals = RIVALS.slice(0, FIELD_SIZE - 1).map((r, i) => {
    let livery = r.livery;
    if (r.car === carIndex && livery === 0) livery = 1;
    return createCar({ specIndex: r.car, liveryIndex: livery, name: r.name, isPlayer: false, number: 11 + i * 9 });
  });
  const slots = [];
  for (let i = 0; i < FIELD_SIZE; i++) slots.push(i);
  const lineup = [];
  let ri = 0;
  for (let i = 0; i < FIELD_SIZE; i++) lineup.push(i === PLAYER_SLOT ? player : rivals[ri++]);
  lineup.forEach((car, slot) => {
    const row = Math.floor(slot / 2), side = slot % 2 === 0 ? -1 : 1;
    placeCar(car, track, -46 - row * GRID_SLOT_GAP - (side > 0 ? 50 : 0), side * 52);
    car.prog = car.loc.s > track.length / 2 ? car.loc.s - track.length : car.loc.s;
    car.sPrev = car.loc.s;
    car.gridSlot = slot;
    cars.push(car);
  });

  const drivers = new Map();
  cars.forEach((car) => {
    const rival = RIVALS.find((r) => r.name === car.name);
    const skill = car.isPlayer || !rival ? 1.0 : rival.skill;
    drivers.set(car, createDriver(car, track, { skill, bias: rng.range(-22, 22), seedOffset: rng() }));
  });

  const race = {
    track, cars, player, laps, seed, fx, phase: 'countdown', t: COUNTDOWN_START, events: [], ticks: 0,
    fastest: null, finishOrder: [], timeSinceFinish: 0, autopilot, attract, lastLightShown: 0,
    standings: [...cars],
  };

  function updateProgress(car) {
    const L = track.length;
    let d = car.loc.s - car.sPrev;
    if (d > L / 2) d -= L; else if (d < -L / 2) d += L;
    car.prog += d; car.sPrev = car.loc.s;
    const idx = Math.floor(car.prog / L);
    while (car.lapIndex < idx) {
      car.lapIndex++;
      if (car.lapIndex >= 1) {
        const lapTime = race.t - car.lapStart;
        car.lapStart = race.t; car.lastLap = lapTime; car.lapTimes.push(lapTime);
        const isBest = car.bestLap == null || lapTime < car.bestLap;
        if (isBest) car.bestLap = lapTime;
        const fastest = !race.fastest || lapTime < race.fastest.time;
        if (fastest && car.lapIndex < race.laps + 1) race.fastest = { car, time: lapTime };
        race.events.push({ type: 'lap', car, time: lapTime, best: isBest, fastest });
        if (car.lapIndex >= race.laps && !car.finished) {
          car.finished = true; car.finishTime = race.t; race.finishOrder.push(car);
          race.events.push({ type: 'finish', car });
          if (car.isPlayer && race.phase === 'racing') race.phase = 'finished';
        }
      }
    }
    const m = Math.floor(car.prog / MARKER);
    if (m >= 0 && car.markerT[m] === undefined) car.markerT[m] = race.t;
  }

  race.sortStandings = () => {
    const key = (c) => (c.finished ? 1e9 - c.finishTime : c.prog);
    race.standings.sort((a, b) => key(b) - key(a));
    race.standings.forEach((c, i) => { c.place = i + 1; });
  };

  race.resetPlayer = () => {
    const p = player, i = p.loc.idx < 0 ? 0 : p.loc.idx;
    const pos = track.posAt(p.loc.s, track.racingLine.offset[i] * 0.6);
    p.x = pos.x; p.y = pos.y; p.a = pos.a; p.vx = p.vy = p.w = 0; p.steer = 0;
    p.wheelPrev = [null, null]; p.stuck = 0;
  };

  race.tick = (inputDrive) => {
    const dt = SIM_DT;
    race.ticks++;
    race.events.length = 0;
    if (race.phase === 'countdown') {
      const before = race.t;
      race.t += dt;
      for (const mark of [-3, -2, -1]) if (before < mark && race.t >= mark) race.events.push({ type: 'light', n: mark + 4 });
      if (race.t >= 0) { race.phase = 'racing'; race.t = 0; race.events.push({ type: 'go' }); }
    } else race.t += dt;
    const locked = race.phase === 'countdown';

    // Slipstream: close behind another car on the same line.
    for (const c of cars) {
      c.draft = 0;
      for (const o of cars) {
        if (o === c) continue;
        const dx = o.x - c.x, dy = o.y - c.y, fx = Math.cos(c.a), fy = Math.sin(c.a);
        const along = dx * fx + dy * fy, side = Math.abs(-dx * fy + dy * fx);
        if (along > 40 && along < 260 && side < 38 && c.speed > 250) { c.draft = 1 - along / 300; break; }
      }
    }

    const playerRef = player;
    for (const c of cars) {
      const driven = c.isPlayer && !race.autopilot && !c.finished;
      if (driven) { Object.assign(c.ctrl, inputDrive); }
      else {
        let rubber = 1;
        if (!c.isPlayer || race.autopilot) {
          const delta = playerRef.prog - c.prog;
          rubber = c.isPlayer || playerRef.finished ? 1 : 1 + clamp(delta / 4200, -0.055, 0.09);
        }
        const pace = c.finished ? 0.45 : c.isPlayer && race.autopilot ? 1.025 : 1;
        driveCar(c, drivers.get(c), track, cars, rubber, dt, { pace, showDrift: race.autopilot && c.isPlayer });
      }
      stepCar(c, dt, track, locked);
      updateEngine(c, dt);
    }
    for (const c of cars) resolveWalls(c, track, fx, race.events);
    resolveCars(cars, fx, race.events);
    for (const c of cars) {
      track.locate(c.x, c.y, c.loc.idx, c.loc);
      updateProgress(c);
      if (fx) emitWheelEffects(c, fx, race.ticks);
      // Wrong way / stuck bookkeeping.
      c.wrongWay = c.speed > 60 && headingVsRoad(c, track) > 2.1 ? c.wrongWay + dt : 0;
      c.stuck = race.phase === 'racing' && c.speed < 30 ? c.stuck + dt : 0;
      if (!c.isPlayer && c.stuck > 2.2) {
        const pos = track.posAt(c.loc.s, track.racingLine.offset[c.loc.idx] * 0.5);
        c.x = pos.x; c.y = pos.y; c.a = pos.a; c.vx = c.vy = c.w = 0; c.stuck = 0; c.wheelPrev = [null, null];
      }
    }
    if (fx) fx.update(dt);
    race.sortStandings();
    if (race.player.finished) race.timeSinceFinish += dt;
  };

  race.gapBetween = (behind, ahead) => {
    const m = Math.floor(behind.prog / MARKER);
    const t = ahead.markerT[m];
    return t === undefined || behind.prog < 0 ? null : Math.max(0, race.t - t);
  };
  race.carAt = (place) => race.standings[place - 1];
  race.allFinished = () => cars.every((c) => c.finished);
  race.resultsReady = () => player.finished && (race.allFinished() || race.timeSinceFinish > 14);
  race.results = () => {
    const winner = race.standings[0];
    return race.standings.map((c, i) => ({
      place: i + 1, car: c, name: c.name, finished: c.finished, time: c.finishTime, best: c.bestLap,
      gap: c.finished && winner.finished ? c.finishTime - winner.finishTime : null,
      lapsBehind: c.finished ? 0 : Math.max(0, Math.ceil((winner.prog - c.prog) / track.length)),
    }));
  };
  if (attract) { race.phase = 'racing'; race.t = 0; }
  race.sortStandings();
  return race;
}

export { CARS };
