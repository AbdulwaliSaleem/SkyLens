import { json2satrec, SatRecError } from "satellite.js";
import type { Sat, SatRow } from '../types';

const CACHE_KEY = 'skylens-sats-v1';
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

interface ApiResponse {
    updated: string;
    count: number;
    errors: string[];
    rows: SatRow[];
}

interface Cached {
    savedAt: number;
    data: ApiResponse;
}

export interface LoadResult {
    sats: Sat[];
    rows: SatRow[];
    updated: string;
    fromCache: boolean;
}

function readCache(): Cached | null {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        return raw ? (JSON .parse(raw) as Cached) : null;
    }
    catch {
        return null;
    }
}

function writeCache(data: ApiResponse): void {
    try {
        const cached: Cached = { savedAt: Date.now(), data };
        localStorage.setItem(CACHE_KEY, JSON.stringify(cached));
    }
    catch{

    }
}

async function download(): Promise<ApiResponse> {
    const res=await fetch('/api/sats');
    if (!res.ok) throw new Error(`Satellite data failed to load (HTTP ${res.status})`);
    return (await res.json()) as ApiResponse;
}

export function rowToSat (row: SatRow): Sat | null {
    const [name, objectId, noradId, category, epoch, mm, ecc, inc, raan, argp, ma, bstar, mmDot, mmDdot] = row;
    try {
        const satrec = json2satrec({
            OBJECT_NAME: name,
            OBJECT_ID: objectId,
            NORAD_CAT_ID: noradId,
            EPOCH: epoch,
            MEAN_MOTION: mm,
            ECCENTRICITY: ecc,
            INCLINATION: inc,
            RA_OF_ASC_NODE: raan,
            ARG_OF_PERICENTER: argp,
            MEAN_ANOMALY: ma,
            BSTAR: bstar,
            MEAN_MOTION_DOT: mmDot,
            MEAN_MOTION_DDOT: mmDdot,
            ELEMENT_SET_NO: 999,
        });
        if (satrec.error !== SatRecError.None) return null;
        return { name, objectId, noradId, category, satrec };
    }
    catch {
        return null;
    }
}

export async function loadSats(): Promise<LoadResult> {
  const cached = readCache();
  let data: ApiResponse;
  let fromCache = false;

  if (cached && Date.now() - cached.savedAt < MAX_AGE_MS) {
    data = cached.data;
    fromCache = true;
  } else {
    try {
      data = await download();
      writeCache(data);
    } catch (err) {
      if (!cached) throw err; // nothing to fall back to
      console.warn('Download failed, using older saved data', err);
      data = cached.data;
      fromCache = true;
    }
  }

  const sats = data.rows.map(rowToSat).filter((s): s is Sat => s !== null);
  return { sats, rows: data.rows, updated: data.updated, fromCache };
}