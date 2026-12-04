import type { Mat3 } from '../math/rotation';
import type { ScreenPoint, View } from '../math/project';
import { makeView, projectXYZ, screenAngleTo } from '../math/project';
import { fromAzEl, toAzEl, vec } from '../math/vec';
import type { Vec3 } from '../math/vec';
import type { Category } from '../types';
import type { OrbitClient } from '../orbit/client';
import { compassWord } from '../orbit/propagate';
import { CATEGORIES, CATEGORY_COLORS } from './colors';

const ISS_ID = 25544;
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const MAX_LABELS = 40;
const PRIORITY: Record<Category, number> = {
    station: 0,
    bright: 1,
    science: 2,
    weather: 2,
    navigation: 3,
    starlink: 4,
    debris: 4,
};
const PRIORITY_LEVELS = 5;

export interface OverlayOptions {
    canvas: HTMLCanvasElement;
    client: OrbitClient;
    getRotation: (now: number) => Mat3;
    getFov: () => number;
    isCategoryOn: (categoryIndex: number) => boolean;
    getSelected: () => number;
    getTrail: () => Float32Array | null;
    getMoon: () => Vec3 | null;
    isCalibrating: () => boolean;
}

function get2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser cannot draw on a canvas.');
    return ctx;
}

export function createOverlay(opts: OverlayOptions) {
    const { canvas, client, getRotation, getFov, isCategoryOn, getSelected, getTrail, getMoon, isCalibrating } = opts;
    const ctx = get2d(canvas);
    let width = 0;
    let height = 0;

    function resize() {
        const dpr = window.devicePixelRatio || 1;
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resize);
    resize();

    let dirs = new Float32Array(0);
    let sx = new Float32Array(0);
    let sy = new Float32Array(0);
    let shown = new Uint8Array(0);
    let catIndex = new Uint8Array(0);
    let issIndex = -1;
    let prio = new Uint8Array(0);
    let labelW = new Float32Array(0);
    const p: ScreenPoint = { x: 0, y: 0 };

    function ensureBuffers() {
        const n = client.sats.length;
        if (dirs.length === n * 3) return;
        dirs = new Float32Array(n * 3);
        sx = new Float32Array(n);
        sy = new Float32Array(n);
        shown = new Uint8Array(n);
        catIndex = Uint8Array.from(client.sats, (s) => CATEGORIES.indexOf(s.category));
        issIndex = client.sats.findIndex((s) => s.noradId === ISS_ID);
        prio = Uint8Array.from(client.sats, (s) => PRIORITY[s.category]);
        labelW = new Float32Array(n);
    }

    const onScreen = (margin: number) => p.x >= -margin && p.x <= width + margin && p.y >= -margin && p.y <= height + margin;

    function skyLine(m: Mat3, view: View, count: number, dirAt: (i: number) => { x: number; y: number; z: number }) {
        const far = 4 * (width + height);
        let penDown = false;
        ctx.beginPath();
        for (let i = 0; i <= count; i++) {
            const d = dirAt(i);
            if (projectXYZ(m, d.x, d.y, d.z, view, p) && Math.abs(p.x) < far && Math.abs(p.y) < far) {
                if (penDown) ctx.lineTo(p.x, p.y);
                else ctx.moveTo(p.x, p.y);
                penDown = true;
            } else {
                penDown = false;
            }
        }
        ctx.stroke();
    }

    function drawGrid(m: Mat3, view: View, lookAz: number) {
        for (let el = 0; el < 90; el += 15) {
            ctx.strokeStyle = el === 0 ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.16)';
            ctx.lineWidth = el === 0 ? 1.5 : 1;
            skyLine(m, view, 120, (i) => fromAzEl(i * 3, el));
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        for (let az = 0; az < 360; az += 45) skyLine(m, view, 30, (i) => fromAzEl(az, i * 3));

        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.font = '11px system-ui, sans-serif';
        ctx.textAlign = 'left';
        for (let el = 15; el < 90; el += 15) {
            const d = fromAzEl(lookAz, el);
            if (projectXYZ(m, d.x, d.y, d.z, view, p) && onScreen(0)) ctx.fillText(`${el}°`, p.x + 4, p.y - 3);
        }
    }

    function drawCompass(m: Mat3, view: View) {
        ctx.textAlign = 'center';
        for (let az = 0; az < 360; az += 10) {
            const d = fromAzEl(az, 0);
            if (!projectXYZ(m, d.x, d.y, d.z, view, p) || !onScreen(20)) continue;
            const major = az % 45 === 0;
            ctx.strokeStyle = 'rgba(255,255,255,0.7)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y - (major ? 10 : 5));
            ctx.lineTo(p.x, p.y + (major ? 10 : 5));
            ctx.stroke();
            if (major) {
                const word = COMPASS[az / 45];
                ctx.fillStyle = word === 'N' ? '#ff6b6b' : '#ffffff';
                ctx.font = word.length === 1 ? 'bold 18px system-ui, sans-serif' : '13px system-ui, sans-serif';
                ctx.fillText(word, p.x, p.y - 16);
            }
        }
    }

    function drawSats(m: Mat3, view: View): number {
        const n = client.sats.length;
        let count = 0;
        for (let i = 0; i < n; i++) {
            shown[i] = 0;
            const z = dirs[i * 3 + 2];
            if (!(z > 0)) continue;
            if (!isCategoryOn(catIndex[i])) continue;
            if (projectXYZ(m, dirs[i * 3], dirs[i * 3 + 1], z, view, p) && onScreen(4)) {
                sx[i] = p.x;
                sy[i] = p.y;
                shown[i] = 1;
                count++;
            }
        }
        for (let c = 0; c < CATEGORIES.length; c++) {
            ctx.fillStyle = CATEGORY_COLORS[CATEGORIES[c]];
            ctx.beginPath();
            for (let i = 0; i < n; i++) {
                if (shown[i] && catIndex[i] === c) ctx.rect(sx[i] - 1.5, sy[i] - 1.5, 3, 3);
            }
            ctx.fill();
        }
        return count;
    }

    function drawArrow(angle: number, text: string) {
        const ux = Math.cos(angle);
        const uy = Math.sin(angle);
        const margin = 64;
        const t = Math.min((width / 2 - margin) / Math.abs(ux || 1e-9), (height / 2 - margin) / Math.abs(uy || 1e-9));
        const x = width / 2 + ux * t;
        const y = height / 2 + uy * t;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillStyle = CATEGORY_COLORS.station;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-8, -10);
        ctx.lineTo(-8, 10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(text, x - ux * 30, y - uy * 30 + 4);
    }

    function drawIss(m: Mat3, view: View) {
        if (issIndex < 0) return;
        const d = vec(dirs[issIndex * 3], dirs[issIndex * 3 + 1], dirs[issIndex * 3 + 2]);
        if (Number.isNaN(d.x)) return;
        const { azimuth, elevation } = toAzEl(d);
        const up = elevation > 0;

        if (projectXYZ(m, d.x, d.y, d.z, view, p) && onScreen(0)) {
            ctx.globalAlpha = up ? 1 : 0.5;
            ctx.strokeStyle = CATEGORY_COLORS.station;
            ctx.fillStyle = CATEGORY_COLORS.station;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 13px system-ui, sans-serif';
            ctx.textAlign = 'left';
            const where = `${elevation.toFixed(0)}° ${compassWord(azimuth)}`;
            ctx.fillText(`ISS ${where}${up ? '' : ' (below horizon)'}`, p.x + 15, p.y + 4);
            ctx.globalAlpha = 1;
        } else {
            drawArrow(screenAngleTo(m, d), up ? 'ISS' : 'ISS (below)');
        }
    }

    function drawCrosshair() {
        const calibrating = isCalibrating();
        ctx.strokeStyle = calibrating ? '#fef3c7' : 'rgba(255,255,255,0.5)';
        ctx.lineWidth = calibrating ? 2 : 1;
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, calibrating ? 24 : 14, 0, Math.PI * 2);
        ctx.stroke();
    }

    const boxes = new Float32Array((MAX_LABELS + 4) * 4);
    let boxCount = 0;

    function isFree(x: number, y: number, w: number, h: number): boolean {
        if (x < 0 || y < 0 || x + w > width || y + h > height) return false;
        for (let b = 0; b < boxCount; b++) {
            const k = b * 4;
            if (x < boxes[k] + boxes[k + 2] && x + w > boxes[k] && y < boxes[k + 1] + boxes[k + 3] && y + h > boxes[k + 1]) {
                return false;
            }
        }
        return true;
    }

    function claim(x: number, y: number, w: number, h: number) {
        if (boxCount * 4 + 4 > boxes.length) return;
        const k = boxCount * 4;
        boxes[k] = x;
        boxes[k + 1] = y;
        boxes[k + 2] = w;
        boxes[k + 3] = h;
        boxCount++;
    }

    function drawLabels() {
        const n = client.sats.length;
        const selected = getSelected();
        if (issIndex >= 0 && shown[issIndex]) claim(sx[issIndex] + 12, sy[issIndex] - 10, 160, 20);
        ctx.font = '11px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let level = 0; level < PRIORITY_LEVELS && boxCount < MAX_LABELS; level++) {
            for (let i = 0; i < n && boxCount < MAX_LABELS; i++) {
                if (!shown[i] || prio[i] !== level || i === issIndex || i === selected) continue;
                const name = client.sats[i].name;
                if (!labelW[i]) labelW[i] = ctx.measureText(name).width;
                const w = labelW[i] + 4;
                const y = sy[i] - 7;
                let x = sx[i] + 5;
                if (!isFree(x, y, w, 14)) {
                    x = sx[i] - 5 - w;
                    if (!isFree(x, y, w, 14)) continue;
                }
                claim(x, y, w, 14);
                ctx.fillText(name, x + 2, y + 11);
            }
        }
    }

    function drawSelected(m: Mat3, view: View) {
        const i = getSelected();
        if (i < 0 || i === issIndex) return;
        const d = vec(dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2]);
        if (Number.isNaN(d.x)) return;
        const name = client.sats[i].name;
        if (projectXYZ(m, d.x, d.y, d.z, view, p) && onScreen(0)) {
            ctx.globalAlpha = d.z > 0 ? 1 : 0.5;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 13px system-ui, sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(name, p.x + 13, p.y + 4);
            ctx.globalAlpha = 1;
            claim(p.x + 11, p.y - 9, ctx.measureText(name).width + 4, 18);
        } else {
            drawArrow(screenAngleTo(m, d), name);
        }
    }

    function drawTrail(m: Mat3, view: View) {
        const trail = getTrail();
        const i = getSelected();
        if (!trail || i < 0) return;
        const count = trail.length / 3;
        const mid = Math.floor(count / 2);
        const at = (k: number) => vec(trail[k * 3], trail[k * 3 + 1], trail[k * 3 + 2]);
        ctx.strokeStyle = CATEGORY_COLORS[client.sats[i].category];
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.4;
        ctx.setLineDash([4, 5]);
        skyLine(m, view, mid, (k) => at(k));
        ctx.globalAlpha = 0.9;
        ctx.setLineDash([]);
        skyLine(m, view, count - 1 - mid, (k) => at(mid + k));
        ctx.globalAlpha = 1;
    }

    function drawMoon(m: Mat3, view: View) {
        const d = getMoon();
        if (!d) return;
        const calibrating = isCalibrating();
        if (projectXYZ(m, d.x, d.y, d.z, view, p) && onScreen(0)) {
            ctx.globalAlpha = d.z > 0 ? 1 : 0.4;
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = calibrating ? 3 : 1.5;
            ctx.beginPath();
            ctx.arc(p.x, p.y, calibrating ? 22 : 12, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#fef3c7';
            ctx.font = '12px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Moon', p.x, p.y + (calibrating ? 38 : 26));
            ctx.globalAlpha = 1;
        } else if (calibrating) {
            drawArrow(screenAngleTo(m, d), 'Moon');
        }
    }

    function pick(x: number, y: number): number {
        let best = -1;
        let bestDist = 28 * 28;
        for (let i = 0; i < shown.length; i++) {
            if (!shown[i]) continue;
            const dx = sx[i] - x;
            const dy = sy[i] - y;
            const dist = dx * dx + dy * dy;
            if (dist < bestDist) {
                bestDist = dist;
                best = i;
            }
        }
        return best;
    }

    let raf = 0;
    let visible = 0;
    let fps = 0;
    let frames = 0;
    let fpsStart = 0;

    function frame(now: number) {
        raf = requestAnimationFrame(frame);
        ensureBuffers();
        const m = getRotation(now);
        const view = makeView(width, height, getFov());
        const lookAz = toAzEl(vec(-m[2], -m[5], -m[8])).azimuth;

        ctx.clearRect(0, 0, width, height);
        drawGrid(m, view, lookAz);
        drawCompass(m, view);
        drawMoon(m, view);
        if (client.sample(Date.now(), dirs)) {
            boxCount = 0;
            drawTrail(m, view);
            visible = drawSats(m, view);
            drawIss(m, view);
            drawSelected(m, view);
            drawLabels();
        }
        drawCrosshair();

        frames++;
        if (now - fpsStart >= 1000) {
            fps = (frames * 1000) / (now - fpsStart);
            frames = 0;
            fpsStart = now;
        }
    }

    return {
        start() {
            if (!raf) raf = requestAnimationFrame(frame);
        },
        stop() {
            cancelAnimationFrame(raf);
            raf = 0;
        },
        get fps() {
            return fps;
        },
        get visible() {
            return visible;
        },
        pick,
    };
}
