import {
    propagate,
    gstime,
    eciToEcf,
    eciToGeodetic,
    ecfToLookAngles,
    degreesToRadians,
    radiansToDegrees,
    degreesLat,
    degreesLong,
} from 'satellite.js';

import type { GeodeticLocation } from 'satellite.js';
import type { Observer, Sat, SatPosition } from '../types';
import { wrap360 } from '../math/vec';

const COMPASS = ['N', 'NE', 'E', 'SE', 'S' , 'SW', 'W', 'NW'];

export function compassWord (azimuthDeg: number): string {
    return COMPASS.at (Math.round(wrap360(azimuthDeg) / 45) % 8) ?? 'N';
}

function toGeodetic (o: Observer): GeodeticLocation {
    return {
        latitude: degreesToRadians(o.latitude),
        longitude: degreesToRadians(o.longitude),
        height: o.heightKm,
    };
}

export function positionAt(sat: Sat, observer: Observer, date: Date): SatPosition | null {
  const state = propagate(sat.satrec, date);
  if (!state) return null; // fell out of orbit, or bad data

  const gmst = gstime(date); // how far the Earth has turned
  const ecf = eciToEcf(state.position, gmst); // space frame -> Earth frame
  const look = ecfToLookAngles(toGeodetic(observer), ecf);
  const below = eciToGeodetic(state.position, gmst);
  const v = state.velocity;
  const azimuth = radiansToDegrees(look.azimuth);

  return {
    azimuth,
    elevation: radiansToDegrees(look.elevation),
    rangeKm: look.rangeSat,
    altitudeKm: below.height,
    latitude: degreesLat(below.latitude),
    longitude: degreesLong(below.longitude),
    speedKmS: Math.hypot(v.x, v.y, v.z),
    compass: compassWord(azimuth),
  };
}

export interface SkyItem {
    sat: Sat;
    pos: SatPosition;
}

export function aboveHorizon(sats: Sat[], observer: Observer, date: Date, limit = 10):
SkyItem[] {
    const items: SkyItem[] = [];
    for (const sat of sats) {
        const pos = positionAt(sat, observer, date);
        if (pos && pos.elevation > 0) items.push({ sat, pos });
    }
    items.sort((a, b) => b.pos.elevation - a.pos.elevation);
    return items.slice(0, limit);
}