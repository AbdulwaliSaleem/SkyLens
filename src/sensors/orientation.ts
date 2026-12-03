import type { Quat } from '../math/rotation';
import { quatFromDevice, quatNlerp } from '../math/rotation';

export type OrientationSource = 'compass' | 'relative' | 'none';

const RANK: Record<OrientationSource, number> = { none: 0, relative: 1, compass: 2 };
const SMOOTHING_MS = 90;

interface IosOrientationEvent extends DeviceOrientationEvent {
    webkitCompassHeading?: number;
}
interface IosOrientationClass {
    requestPermission?: () => Promise<'granted' | 'denied'>;
}

export async function requestOrientationPermission(): Promise<boolean> {
    if (typeof DeviceOrientationEvent === 'undefined') return false;
    const ios = DeviceOrientationEvent as unknown as IosOrientationClass;
    if (typeof ios.requestPermission !== 'function') return true;
    try {
        return (await ios.requestPermission()) === 'granted';
    }
    catch {
        return false;
    }
}

const screenAngle = (): number => screen.orientation?.angle ?? 0;

export interface OrientationTracker {
    readonly source: OrientationSource;
    smoothed(now: number): Quat | null;
    stop(): void;
}

export function startOrientation(): OrientationTracker {
    let source: OrientationSource = 'none';
    let target: Quat | null = null;
    let current: Quat | null = null;
    let lastTime = 0;

    function handle(e: DeviceOrientationEvent, absoluteEvent: boolean) {
        if (e.alpha === null || e.beta === null || e.gamma === null) return;

        let alpha = e.alpha;
        let kind: OrientationSource = absoluteEvent || e.absolute ? 'compass' : 'relative';
        const heading = (e as IosOrientationEvent).webkitCompassHeading;
        if (typeof heading === 'number' && heading >= 0) {
            alpha = 360 - heading;
            kind = 'compass';
        }

        if (RANK[kind] < RANK[source]) return;
        source = kind;
        target = quatFromDevice(alpha, e.beta, e.gamma, screenAngle());
    }

    const onAbsolute = (e: Event) => handle(e as DeviceOrientationEvent, true);
    const onRelative = (e: Event) => handle(e as DeviceOrientationEvent, false);
    window.addEventListener('deviceorientationabsolute', onAbsolute);
    window.addEventListener('deviceorientation', onRelative);

    return {
        get source() {
            return source;
        },
        smoothed(now: number) {
            if (!target) return null;
            if (!current) {
                current = target;
            } else {
                const k = 1 - Math.exp(-(now - lastTime) / SMOOTHING_MS);
                current = quatNlerp(current, target, Math.min(1, Math.max(0, k)));
            }
            lastTime = now;
            return current;
        },
        stop() {
            window.removeEventListener('deviceorientationabsolute', onAbsolute);
            window.removeEventListener('deviceorientation', onRelative);
        },
    };
}
