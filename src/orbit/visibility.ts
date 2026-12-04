import { jday, propagate, shadowFraction, sunPos } from 'satellite.js';
import { getPosition } from 'suncalc';
import type { Observer, Sat } from '../types';

export interface Visibility {
    sunlit: boolean;
    skyDark: boolean;
    sunAltitude: number;
    visible: boolean;
}

export function sunAltitude(observer: Observer, date: Date): number {
    return getPosition(date, observer.latitude, observer.longitude).altitude;
}

export function isSunlit(sat: Sat, date: Date): boolean | null {
    const state = propagate(sat.satrec, date);
    if (!state) return null;
    const sun = sunPos(jday(date)).rsun;
    return shadowFraction(sun, state.position) < 0.5;
}

export function visibilityAt(sat: Sat, observer: Observer, date: Date, elevation: number): Visibility {
    const sunAlt = sunAltitude(observer, date);
    const sunlit = isSunlit(sat, date) ?? false;
    const skyDark = sunAlt < -6;
    return { sunlit, skyDark, sunAltitude: sunAlt, visible: elevation > 0 && sunlit && skyDark };
}
