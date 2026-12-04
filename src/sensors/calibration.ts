import { getMoonPosition } from 'suncalc';
import type { Observer } from '../types';
import { readSetting, saveSetting } from '../ui/storage';
import { wrap360 } from '../math/vec';

const OFFSET_KEY = 'skylens-heading-offset';

export function moonPosition(observer: Observer, date: Date): { azimuth: number; elevation: number } {
    const m = getMoonPosition(date, observer.latitude, observer.longitude);
    return { azimuth: m.azimuth, elevation: m.altitude };
}

export function loadHeadingOffset(): number {
    return Number(readSetting(OFFSET_KEY)) || 0;
}

export function saveHeadingOffset(deg: number): void {
    saveSetting(OFFSET_KEY, String(deg));
}

export function offsetFromMoon(moonAzimuth: number, rawCameraAzimuth: number): number {
    return wrap360(moonAzimuth - rawCameraAzimuth + 180) - 180;
}
