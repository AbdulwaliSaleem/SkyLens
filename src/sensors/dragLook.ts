import type { Quat } from '../math/rotation';
import { quatFromDevice } from '../math/rotation';
import { wrap360 } from '../math/vec';

export interface DragLook {
    quat(): Quat;
    lookAt(azimuth: number, elevation: number): void;
}

export function createDragLook(el: HTMLElement, getFov: () => number): DragLook {
    let heading = 0;
    let pitch = 20;
    let last: { x: number; y: number } | null = null;

    el.addEventListener('pointerdown', (e) => {
        last = { x: e.clientX, y: e.clientY };
        el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
        if (!last) return;
        const degPerPx = getFov() / Math.max(el.clientWidth, el.clientHeight);
        heading = wrap360(heading - (e.clientX - last.x) * degPerPx);
        pitch = Math.min(90, Math.max(-90, pitch + (e.clientY - last.y) * degPerPx));
        last = { x: e.clientX, y: e.clientY };
    });

    const end = () => {
        last = null;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);

    return {
        quat: () => quatFromDevice(-heading, 90 + pitch, 0, 0),
        lookAt(azimuth, elevation) {
            heading = wrap360(azimuth);
            pitch = Math.min(90, Math.max(-90, elevation));
        },
    };
}
