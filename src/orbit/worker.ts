import { degreesToRadians, ecfToLookAngles, eciToEcf, gstime, propagate } from 'satellite.js';
import type { SatRec } from 'satellite.js';
import type { SatRow } from '../types';
import type { FromWorker, ToWorker } from './messages';
import { rowToSat } from '../data/fetchSats';

const TOP_N = 10;
let satrecs: SatRec[] = [];

function send(msg: FromWorker, transfer: Transferable[]) {
    self.postMessage(msg, { transfer });
}

function init(rows: SatRow[]) {
    const ids: number[] = [];
    satrecs = [];
    for (const row of rows) {
        const sat = rowToSat(row);
        if (!sat) continue;
        satrecs.push(sat.satrec);
        ids.push(sat.noradId);
    }
    const idArray = Int32Array.from(ids);
    send({ type: 'ready', ids: idArray }, [idArray.buffer]);
}

function compute(time: number, latitude: number, longitude: number, heightKm: number) {
    const started = performance.now();
    const n = satrecs.length;
    const dirs = new Float32Array(n * 3);
    const range = new Float32Array(n);
    const date = new Date(time);
    const gmst = gstime(date);
    const observer = { latitude: degreesToRadians(latitude), longitude: degreesToRadians(longitude), height: heightKm };

    const top: number[] = [];
    const topEl: number[] = [];

    for (let i = 0; i < n; i++) {
        const state = propagate(satrecs[i], date);
        if (!state) {
            dirs[i * 3] = dirs[i * 3 + 1] = dirs[i * 3 + 2] = range[i] = NaN;
            continue;
        }
        const look = ecfToLookAngles(observer, eciToEcf(state.position, gmst));
        const cosEl = Math.cos(look.elevation);
        dirs[i * 3] = cosEl * Math.sin(look.azimuth);
        dirs[i * 3 + 1] = cosEl * Math.cos(look.azimuth);
        dirs[i * 3 + 2] = Math.sin(look.elevation);
        range[i] = look.rangeSat;

        const el = look.elevation;
        if (el > 0 && (top.length < TOP_N || el > topEl[top.length - 1])) {
            let j = top.findIndex((_, k) => el > topEl[k]);
            if (j === -1) j = top.length;
            top.splice(j, 0, i);
            topEl.splice(j, 0, el);
            if (top.length > TOP_N) {
                top.pop();
                topEl.pop();
            }
        }
    }

    const topArray = Int32Array.from(top);
    const ms = performance.now() - started;
    send({ type: 'positions', time, dirs, range, top: topArray, ms }, [dirs.buffer, range.buffer, topArray.buffer]);
}

self.onmessage = (event: MessageEvent<ToWorker>) => {
    const msg = event.data;
    if (msg.type === 'init') init(msg.rows);
    else compute(msg.time, msg.latitude, msg.longitude, msg.heightKm);
};
