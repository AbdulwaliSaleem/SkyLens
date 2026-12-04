import type { Observer, Sat, SatRow } from '../types';
import type { FromWorker, ToWorker } from './messages';
import { toAzEl, toDeg, wrap360 } from '../math/vec';
import { CATEGORIES } from '../render/colors';

const STEP_MS = 1000;

export interface TopItem {
    sat: Sat;
    azimuth: number;
    elevation: number;
}

export interface OrbitClient {
    readonly sats: Sat[];
    readonly workerMs: number;
    readonly ready: boolean;
    sample(now: number, out: Float32Array): boolean;
    rangeKm(i: number): number;
    top(): TopItem[];
    elevationDeg(i: number): number;
    azimuthDeg(i: number): number;
    aboveCounts(): number[];
    stop(): void;
}

interface Snapshot {
    time: number;
    dirs: Float32Array;
    range: Float32Array;
    top: Int32Array;
}

export function createOrbitClient(rows: SatRow[], allSats: Sat[], getObserver: () => Observer): OrbitClient {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const send = (msg: ToWorker) => worker.postMessage(msg);

    let sats: Sat[] = [];
    let prev: Snapshot | null = null;
    let next: Snapshot | null = null;
    let busy = false;
    let workerMs = 0;

    function request() {
        if (busy || sats.length === 0) return;
        busy = true;
        const o = getObserver();
        send({ type: 'compute', time: Date.now() + STEP_MS, latitude: o.latitude, longitude: o.longitude, heightKm: o.heightKm });
    }

    worker.onmessage = (event: MessageEvent<FromWorker>) => {
        const msg = event.data;
        if (msg.type === 'ready') {
            const byId = new Map(allSats.map((s) => [s.noradId, s]));
            sats = Array.from(msg.ids, (id) => byId.get(id)).filter((s): s is Sat => s !== undefined);
            if (sats.length !== msg.ids.length) console.warn('Worker and page disagree on the satellite list');
            busy = true;
            const o = getObserver();
            send({ type: 'compute', time: Date.now(), latitude: o.latitude, longitude: o.longitude, heightKm: o.heightKm });
            return;
        }
        busy = false;
        workerMs = msg.ms;
        prev = next;
        next = { time: msg.time, dirs: msg.dirs, range: msg.range, top: msg.top };
    };

    send({ type: 'init', rows });
    const timer = window.setInterval(request, STEP_MS);

    return {
        get sats() {
            return sats;
        },
        get workerMs() {
            return workerMs;
        },
        get ready() {
            return next !== null;
        },
        sample(now, out) {
            if (!next || out.length !== next.dirs.length) return false;
            const a = prev ?? next;
            const b = next;
            const span = b.time - a.time;
            const f = span > 0 ? Math.min(1, Math.max(0, (now - a.time) / span)) : 1;
            for (let k = 0; k < out.length; k++) out[k] = a.dirs[k] + (b.dirs[k] - a.dirs[k]) * f;
            return true;
        },
        rangeKm(i) {
            return next ? next.range[i] : NaN;
        },
        top() {
            if (!next) return [];
            const snap = next;
            return Array.from(snap.top, (i) => {
                const { azimuth, elevation } = toAzEl({ x: snap.dirs[i * 3], y: snap.dirs[i * 3 + 1], z: snap.dirs[i * 3 + 2] });
                return { sat: sats[i], azimuth, elevation };
            });
        },
        elevationDeg(i) {
            return next ? toDeg(Math.asin(next.dirs[i * 3 + 2])) : NaN;
        },
        azimuthDeg(i) {
            return next ? wrap360(toDeg(Math.atan2(next.dirs[i * 3], next.dirs[i * 3 + 1]))) : NaN;
        },
        aboveCounts() {
            const counts = CATEGORIES.map(() => 0);
            if (!next) return counts;
            for (let i = 0; i < sats.length; i++) {
                if (next.dirs[i * 3 + 2] > 0) counts[CATEGORIES.indexOf(sats[i].category)]++;
            }
            return counts;
        },
        stop() {
            clearInterval(timer);
            worker.terminate();
        },
    };
}
