import type { Observer } from '../types';

// Used when gps is blocked, slow or missing
export const KARACHI: Observer = {
    latitude: 24.8607,
    longitude: 67.0011,
    heightKm: 0.01,
    source: 'default',
};

export function getLocation(timeoutMs = 10_000): Promise<Observer>{
    return new Promise((resolve) => {
        if (!('geolocation' in navigator)) {
            resolve (KARACHI);
            return;
        }

        let done = false;
        const finish = (observer: Observer) => {
            if (done) return;
            done = true;
            resolve(observer);
        };
        setTimeout(() => finish(KARACHI), timeoutMs);

        navigator.geolocation.getCurrentPosition(
            (pos) =>
                finish ({
                    latitude: pos.coords.latitude,
                    longitude: pos.coords.longitude,
                    heightKm: (pos.coords.altitude ?? 0) / 1000,
                    source: 'gps',
                    accuracyM: pos.coords.accuracy,
                }),
            (err) => {
                console.warn('Location failed:', err.message);
                finish (KARACHI);
            },
            { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
        );
    });
}

export function parseManualLocation(text: string): Observer | null {
    const parts = text.split(',').map((p) => Number(p.trim()));
    if (parts.length !== 2 || parts.some((n) => Number.isNaN(n)))   return null;

    const [latitude, longitude] = parts;
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 100)   return null;

    return { latitude, longitude, heightKm: 0, source: 'manual' };
}