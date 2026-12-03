import type { Vec3 } from './vec';
import { toRad,vec } from './vec';

export interface Quat {
    w: number;
    x: number;
    y: number;
    z: number;
}

export type Mat3 = Float64Array;

export const mat3 = (): Mat3 => new Float64Array(9);

export function quatAxisAngle (axis: Vec3, deg: number): Quat{
    const half = toRad(deg) / 2;
    const s = Math.sin(half);
    return { w: Math.cos(half), x: axis.x * s, y: axis.y * s, z: axis.z * s };
}

export function quatMul (a: Quat, b: Quat): Quat{
    return{ 
        w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
        x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
        y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
        z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    };
}

const X= vec(1,0,0);
const Y= vec(0,1,0);
const Z= vec(0,0,1);

export function quatFromDevice(alpha: number, beta: number, gamma: number, screenAngle: number): Quat {
    let q = quatMul(quatAxisAngle(Z, alpha), quatAxisAngle(X, beta));
    q = quatMul(q, quatAxisAngle(Y, gamma));
    return quatMul(q, quatAxisAngle(Z, -screenAngle));
}

export function quatNlerp (a: Quat, b: Quat, t: number): Quat {
    const s = a.w * b.w + a.x *b.x + a.y * b.y + a.z * b.z < 0 ? -1 : 1;
    const w = a.w + (s * b.w - a.w) * t;
    const x = a.x + (s * b.x -a.x) * t;
    const y = a.y + (s * b.y - a.y) * t;
    const z = a.z + (s * b.z - a.z) * t;
    const len = Math.hypot(w, x, y, z);
    return { w: w / len, x: x / len, y: y / len, z: z / len };
}

export function matFromQuat(q: Quat, out: Mat3): Mat3 {
    const { w, x, y, z } = q;
    out[0] = 1 - 2 * (y * y + z * z);
    out[1] = 2 * (x * y - w * z);
    out[2] = 2 * (x * z + w * y);
    out[3] = 2 * (x * y + w * z);
    out[4] = 1 - 2 * (x * x + z * z);
    out[5] = 2 * (y * z - w * x);
    out[6] = 2 * (x * z - w * y);
    out[7] = 2 * (y * z + w * x);
    out[8] = 1 - 2 * (x * x + y * y);
    return out;
}