import type { Mat3 } from "./rotation";
import type { Vec3 } from "./vec";
import { toAzEl, toRad, vec } from "./vec";

export interface View {
    width: number;
    height: number;
    focal: number;
}

export interface ScreenPoint {
    x: number;
    y: number;
}

export function makeView(width: number, height: number, fovDeg: number): View {
    const half = Math.max(width, height) / 2;
    return { width, height, focal: half / Math.tan(toRad(fovDeg) / 2) };
}

export function toCamera(m: Mat3, dx: number, dy: number, dz: number, out: Vec3): Vec3 {
  out.x = m[0] * dx + m[3] * dy + m[6] * dz;
  out.y = m[1] * dx + m[4] * dy + m[7] * dz;
  out.z = m[2] * dx + m[5] * dy + m[8] * dz;
  return out;
}

const cam = vec(0, 0, 0);

export function projectXYZ(m: Mat3, dx: number, dy: number, dz: number, view: View, out: ScreenPoint): boolean {
    toCamera(m, dx, dy, dz, cam);
    if (!(cam.z < -1e-6)) return false;
    const k = view.focal / -cam.z;
    out.x = view.width / 2 + cam.x * k;
    out.y = view.height / 2 - cam.y * k;
    return true;
}

export function project(m: Mat3, d: Vec3, view: View): ScreenPoint | null {
    const p = { x: 0, y: 0 };
    return projectXYZ(m, d.x, d.y, d.z, view, p) ? p : null;
}

export function screenAngleTo(m: Mat3, d: Vec3): number {
    toCamera(m, d.x, d.y, d.z, cam);
    if (Math.hypot(cam.x, cam.y) < 1e-9) return Math.PI / 2;
    return Math.atan2(-cam.y, cam.x);
}

export function cameraLook(m: Mat3): { azimuth: number; elevation: number } {
  return toAzEl(vec(-m[2], -m[5], -m[8]));
}