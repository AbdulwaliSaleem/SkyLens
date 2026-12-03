import type { SatRow } from '../types';

export type ToWorker =
    | { type: 'init'; rows: SatRow[] }
    | { type: 'compute'; time: number; latitude: number; longitude: number; heightKm: number };

export type FromWorker =
    | { type: 'ready'; ids: Int32Array }
    | {
            type: 'positions';
            time: number;
            dirs: Float32Array;
            range: Float32Array;
            top: Int32Array;
            ms: number;
        };
