// SENJA RIDGE RALLY — race state: laps, positions, timing, results.
// Positions come from total distance travelled along the track, so a car
// that cuts a corner on grass still has to earn every metre of it.

import { RACE } from './config.js';

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds - Math.floor(seconds)) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function formatGap(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '';
  return `+${seconds.toFixed(1)}`;
}

export function createRace(track, cars, player) {
  return {
    track,
    cars,
    player,
    state: 'countdown',
    countdown: RACE.countdownSeconds,
    raceTime: 0,
    finishedCount: 0,
    results: null,
    message: null,
    messageTime: 0,
  };
}

function lapCrossed(race, car, prevProgress) {
  const lapLength = race.track.length;
  const prevLap = Math.floor(prevProgress / lapLength);
  const nowLap = Math.floor(car.totalProgress / lapLength);
  return nowLap > prevLap && prevProgress >= 0;
}

/** Advance the race clock, record lap times, sort positions. Call after physics. */
export function stepRace(race, dt) {
  if (race.state !== 'racing') return;
  race.raceTime += dt;
  for (const car of race.cars) {
    const prevProgress = car.prevRaceProgress === undefined ? car.totalProgress : car.prevRaceProgress;
    if (!car.finished && lapCrossed(race, car, prevProgress)) {
      const lapTime = race.raceTime - car.lapStartTime;
      car.lapTimes.push(lapTime);
      car.lastLap = lapTime;
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lapStartTime = race.raceTime;
      if (car.isPlayer) {
        race.message = car.lap >= RACE.laps ? 'FINAL LAP' : `LAP ${car.lap}`;
        race.messageTime = 2.2;
      }
    }
    car.prevRaceProgress = car.totalProgress;
    if (!car.finished && car.totalProgress >= RACE.laps * race.track.length) {
      car.finished = true;
      car.finishTime = race.raceTime;
      race.finishedCount += 1;
      if (car.isPlayer) {
        race.message = 'FINISH!';
        race.messageTime = 3;
      }
    }
  }
  // Positions by progress; a finished car keeps its finishing order.
  const ordered = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  ordered.forEach((car, i) => {
    car.position = i + 1;
  });
  // Gap to the car ahead, in seconds, for the HUD.
  for (let i = 0; i < ordered.length; i += 1) {
    const car = ordered[i];
    if (i === 0) {
      car.gapAhead = null;
    } else {
      const ahead = ordered[i - 1];
      const gapMetres = ahead.totalProgress - car.totalProgress;
      car.gapAhead = Math.max(0, gapMetres / 38);
    }
  }
  // Overtake bonus: nitro for passing a rival.
  const player = race.player;
  if (player && player.position < player.lastOvertakeCheck) {
    player.nitro = Math.min(100, player.nitro + 25);
    player.lastOvertakeCheck = player.position;
  } else if (player) {
    player.lastOvertakeCheck = Math.min(player.lastOvertakeCheck, player.position);
  }
  if (race.messageTime > 0) race.messageTime -= dt;
  // Everyone home: build the results table.
  if (race.finishedCount === race.cars.length && !race.results) {
    race.state = 'results';
    race.results = ordered.map((car) => ({
      name: car.name,
      isPlayer: car.isPlayer,
      finishTime: car.finishTime,
      bestLap: car.bestLap,
    }));
  }
  // Player finished but rivals still racing: project their times so the
  // table is complete without waiting. Only once the player is 20s clear of
  // the last unfinished rival.
  if (race.player.finished && !race.results) {
    const unfinished = race.cars.filter((c) => !c.finished);
    const lastProgress = unfinished.length ? Math.min(...unfinished.map((c) => c.totalProgress)) : Infinity;
    if (unfinished.length && race.player.totalProgress - lastProgress > 800) {
      for (const car of unfinished) {
        car.finished = true;
        const remaining = RACE.laps * race.track.length - car.totalProgress;
        car.finishTime = race.raceTime + remaining / 34;
        race.finishedCount += 1;
      }
      race.state = 'results';
      const finalOrder = [...race.cars].sort((a, b) => a.finishTime - b.finishTime);
      race.results = finalOrder.map((car) => ({
        name: car.name,
        isPlayer: car.isPlayer,
        finishTime: car.finishTime,
        bestLap: car.bestLap,
      }));
    }
  }
}
