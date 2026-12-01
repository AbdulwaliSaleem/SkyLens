const CELESTRAK = 'https://celestrak.org/NORAD/elements/gp.php';

const GROUPS = [
    { group: 'stations', category: "station" },
    { group: 'visual', category: "bright" },
    { group: 'weather', category: "weather" },
    { group: 'gnss', category: "navigation" },
    { group: 'science', category: "science" },
    { group: 'starlink', category: "starlink" },
    { group: 'cosmos-2251-debris', category: "debris" },
    { group: 'iridium-33-debris', category: "debris" },
    { group: 'fengyun-1c-debris', category: "debris" },
];

interface Omm {
    OBJECT_NAME: string;
    OBJECT_ID: string;
    NORAD_CAT_ID: number;
    EPOCH: string;
    MEAN_MOTION: number;
    ECCENTRICITY: number;
    INCLINATION: number;
    RA_OF_ASC_NODE: number;
    ARG_OF_PERICENTER: number;
    MEAN_ANOMALY: number;
    BSTAR: number;
    MEAN_MOTION_DOT: number;
    MEAN_MOTION_DDOT: number;
}

async function fetchGroup(group: string): Promise<Omm[]> {
    const res = await fetch(`${CELESTRAK}?GROUP=${group}&FORMAT=json`);
    if (!res.ok) throw new Error(`${group}: HTTP ${res.status}`);
    const text = await res.text();
    if (!text.startsWith('['))  throw new Error (`${group}: ${text.slice(0, 100)}`);
    return JSON.parse(text) as Omm[];
}

export default {
    async fetch(): Promise<Response> {
        const results = await Promise.allSettled(GROUPS.map((g) => fetchGroup(g.group)));
        const seen = new Set<number>();
        const rows: unknown [][] = [];
        const errors: string[] = [];

        results.forEach((result, i) => {
            if (result.status === 'rejected') {
                errors.push(String(result.reason));
                return;
            }
            const category = GROUPS[i].category;
            for (const o of result.value){
                if (seen.has(o.NORAD_CAT_ID)) continue;
                seen.add(o.NORAD_CAT_ID);
                rows.push([
                    o.OBJECT_NAME,
                    o.OBJECT_ID,
                    o.NORAD_CAT_ID,
                    category,
                    o.EPOCH,
                    o.MEAN_MOTION,
                    o.ECCENTRICITY,
                    o.INCLINATION,
                    o.RA_OF_ASC_NODE,
                    o.ARG_OF_PERICENTER,
                    o.MEAN_ANOMALY,
                    o.BSTAR,
                    o.MEAN_MOTION_DOT,
                    o.MEAN_MOTION_DDOT,
                ]);
            }
        });
        if (rows.length === 0) {
            return Response.json({ error: 'CelesTrak is unavailable', errors }, { status: 502 });
        }
        return Response.json(
            { updated: new Date().toISOString(), count: rows.length, errors, rows },
            { headers: { 'Cache-Control': 'public, s-maxage=7200, stale-while-revalidate=86400' } },
        );
    },
};