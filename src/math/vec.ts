export interface Vec3 {
    x: number;
    y: number;
    z: number;
}

export const vec = (x: number, y: number, z: number): Vec3 => ({x,y,z});

export const add = (a: Vec3, b: Vec3): Vec3 => vec(a.x + b.x, a.y + b.y, a.z + b.z);

export const sub = (a: Vec3, b: Vec3): Vec3 => vec(a.x - b.x, a.y - b.y, a.z - b.z);

export const scale = (a: Vec3, k: number): Vec3 => vec(a.x * k, a.y * k, a.z * k);

export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;

export const cross = (a: Vec3, b: Vec3): Vec3 => vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);

export const length = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);

export function normalize(a: Vec3): Vec3 {
    const len = length(a);
    return len === 0 ? vec (0,0,0) : scale(a,1/len);
}

export const DEG = Math.PI / 180;
export const toRad = (deg: number): number => deg * DEG;
export const toDeg = (rad: number): number => rad / DEG;

export const wrap360 = (deg: number): number => ((deg % 360) + 360) % 360;

export function fromAzEl (azimuthDeg: number, elevationDeg: number): Vec3{
    const az = toRad(azimuthDeg);
    const el = toRad(elevationDeg);
    return vec (Math.cos(el) * Math.sin(az), Math.cos(el) * Math.cos(az), Math.sin(el));
}
export function toAzEl(v: Vec3): {azimuth: number; elevation: number} {
    const n = normalize(v);
    return {
        azimuth: wrap360(toDeg(Math.atan2(n.x, n.y))),
        elevation: toDeg(Math.asin(n.z)),
    };
}