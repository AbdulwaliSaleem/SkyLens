import type { Observer, Sat } from '../types';
import { positionAt } from '../orbit/propagate';
import { visibilityAt } from '../orbit/visibility';
import { escapeHtml } from './dom';

const row = (label: string, value: string) => `<dt>${label}</dt><dd>${value}</dd>`;
const km = (n: number) => `${Math.round(n).toLocaleString()} km`;

export function launchYear(objectId: string): string {
    const match = /^(\d{4})-/.exec(objectId);
    return match ? match[1] : 'unknown';
}

export interface DetailsCard {
    show(sat: Sat): void;
    hide(): void;
    refresh(): void;
}

export function createDetails(root: HTMLElement, getObserver: () => Observer, onClose: () => void): DetailsCard {
    let sat: Sat | null = null;

    root.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.details-close')) onClose();
    });

    function render() {
        if (!sat) return;
        const date = new Date();
        const p = positionAt(sat, getObserver(), date);
        const head = `
            <button class="details-close" type="button" aria-label="Close">×</button>
            <h2>${escapeHtml(sat.name)}</h2>
            <span class="tag tag-${sat.category}">${sat.category}</span>`;
        if (!p) {
            root.innerHTML = head + `<p class="meta">Its orbit can't be calculated right now.</p>`;
            return;
        }
        const v = visibilityAt(sat, getObserver(), date, p.elevation);
        const badge = v.visible
            ? '<p class="badge">Visible to the naked eye now</p>'
            : `<p class="meta">Not visible now: ${p.elevation <= 0 ? 'below your horizon' : !v.sunlit ? "in Earth's shadow" : 'your sky is too bright'}</p>`;
        root.innerHTML =
            head +
            badge +
            `<dl class="stats">` +
            row('NORAD ID', String(sat.noradId)) +
            row('Launched', launchYear(sat.objectId)) +
            row('Look toward', `${p.azimuth.toFixed(1)}° (${p.compass})`) +
            row('Height in sky', `${p.elevation.toFixed(1)}°`) +
            row('Distance', km(p.rangeKm)) +
            row('Altitude', km(p.altitudeKm)) +
            row('Speed', `${p.speedKmS.toFixed(2)} km/s`) +
            row('Sunlight', v.sunlit ? 'Sunlit' : "In Earth's shadow") +
            row('Your sky', v.skyDark ? 'Dark' : `Too bright (Sun at ${v.sunAltitude.toFixed(0)}°)`) +
            `</dl>`;
    }

    return {
        show(next) {
            sat = next;
            root.hidden = false;
            render();
        },
        hide() {
            sat = null;
            root.hidden = true;
        },
        refresh: render,
    };
}
