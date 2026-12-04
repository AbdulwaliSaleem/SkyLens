import type { Observer, Sat } from '../types';
import { positionAt } from './propagate';
import { visibilityAt } from './visibility';

export interface Pass {
    rise: Date;
    peak: Date;
    set: Date;
    maxElevation: number;
    riseAzimuth: number;
    peakAzimuth: number;
    setAzimuth: number;
    visible: boolean;
    visibleFrom: Date | null;
}

const STEP_MS = 30_000;
const PEAK_STEP_MS = 2_000;
const VIS_STEP_MS = 10_000;

function elevationAt(sat: Sat, o: Observer, t: number): number {
    return positionAt(sat, o, new Date(t))?.elevation ?? -90;
}

const azimuthAt = (sat: Sat, o: Observer, t: number) => positionAt(sat, o, new Date(t))?.azimuth ?? 0;

function crossing(sat: Sat, o: Observer, lo: number, hi: number, rising: boolean): number {
    while (hi - lo > 500) {
        const mid = (lo + hi) / 2;
        if ((elevationAt(sat, o, mid) > 0) === rising) hi = mid;
        else lo = mid;
    }
    return hi;
}

export function nextPass(sat: Sat, o: Observer, from: Date, hours = 24): Pass | null {
    const start = from.getTime();
    const end = start + hours * 3_600_000;
    let rise: number;

    if (elevationAt(sat, o, start) > 0) {
        let t = start;
        while (elevationAt(sat, o, t - STEP_MS) > 0 && start - t < 30 * 60_000) t -= STEP_MS;
        rise = crossing(sat, o, t - STEP_MS, t, true);
    } else {
        let t = start;
        while (t < end && elevationAt(sat, o, t + STEP_MS) <= 0) t += STEP_MS;
        if (t >= end) return null;
        rise = crossing(sat, o, t, t + STEP_MS, true);
    }

    let t = rise;
    while (elevationAt(sat, o, t + STEP_MS) > 0) t += STEP_MS;
    const set = crossing(sat, o, t, t + STEP_MS, false);

    let peak = rise;
    let maxElevation = -90;
    for (let s = rise; s <= set; s += PEAK_STEP_MS) {
        const el = elevationAt(sat, o, s);
        if (el > maxElevation) {
            maxElevation = el;
            peak = s;
        }
    }

    let visibleFrom: number | null = null;
    for (let s = rise; s <= set; s += VIS_STEP_MS) {
        if (visibilityAt(sat, o, new Date(s), elevationAt(sat, o, s)).visible) {
            visibleFrom = s;
            break;
        }
    }

    return {
        rise: new Date(rise),
        peak: new Date(peak),
        set: new Date(set),
        maxElevation,
        riseAzimuth: azimuthAt(sat, o, rise),
        peakAzimuth: azimuthAt(sat, o, peak),
        setAzimuth: azimuthAt(sat, o, set),
        visible: visibleFrom !== null,
        visibleFrom: visibleFrom === null ? null : new Date(visibleFrom),
    };
}

export function countdown(ms: number): string {
    const s = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h} h ${m} min`;
    if (m > 0) return `${m} min ${s % 60} s`;
    return `${s} s`;
}
