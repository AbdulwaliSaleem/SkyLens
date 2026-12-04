import type { Observer, Sat } from "../types";
import type { TopItem } from '../orbit/client';
import { compassWord, positionAt } from "../orbit/propagate";
import { visibilityAt } from '../orbit/visibility';
import { $, escapeHtml } from './dom';

const ISS_ID = 25544;

interface PanelOptions {
    sats: Sat[];
    getObserver: () => Observer;
    updated: string;
    fromCache: boolean;
    getTop: () => TopItem[];
    getWorkerMs: () => number;
}

const row = (label: string, value: string) => `<dt>${label}</dt><dd>${value}</dd>`;
const km = (n: number) => `${Math.round(n).toLocaleString()} km`;

export function createDebugPanel(root: HTMLElement, opts: PanelOptions) {
    const { sats, getObserver } = opts;
    const iss = sats.find((s) => s.noradId === ISS_ID);

    root.innerHTML = `
        <section class="card">
        <h2>ISS right now</h2>
        <dl id="iss-stats" class="stats"></dl>
        </section>
        <section class="card">
        <h2>Top 10 above you</h2>
        <ol id="top-list" class="top-list"></ol>
        </section>
        <p id="meta" class="meta"></p>
    `;
    const stats = $<HTMLDListElement>('#iss-stats', root);
    const topList = $<HTMLOListElement>('#top-list', root);
    const meta = $<HTMLParagraphElement>('#meta', root);

    function renderIss() {
        if (!iss) {
            stats.innerHTML = row('Status', 'ISS not found in the data');
            return;
        }
        const p = positionAt(iss, getObserver(), new Date());
        if (!p) {
            stats.innerHTML = row('Status', 'Could not calculate position');
            return;
        }
        const up = p.elevation > 0;
        const seen = visibilityAt(iss, getObserver(), new Date(), p.elevation).visible;
        stats.innerHTML =
            row('Look toward', `${p.azimuth.toFixed(1)}° (${p.compass})`) +
            row('Height in sky', `${p.elevation.toFixed(1)}°`) +
            row('Status', up ? '<span class="up">Above your horizon</span>' : 'Below your horizon') +
            row('Naked eye', seen ? '<span class="up">Visible now</span>' : 'Not visible now') +
            row('Distance', km(p.rangeKm)) +
            row('Altitude', km(p.altitudeKm)) +
            row('Speed', `${p.speedKmS.toFixed(2)} km/s`) +
            row('Over', `${p.latitude.toFixed(2)}°, ${p.longitude.toFixed(2)}°`);
    }

    function renderTop() {
        topList.innerHTML = opts
        .getTop()
        .map(
            ({ sat, azimuth, elevation }) => `
            <li>
            <span class="name">${escapeHtml(sat.name)}</span>
            <span class="tag tag-${sat.category}">${sat.category}</span>
            <span class="num">${elevation.toFixed(0)}° ${compassWord(azimuth)}</span>
            </li>`,
        )
        .join('');
    }
    function renderMeta() {
        const o = getObserver();
        const time = new Date(opts.updated).toLocaleTimeString();
        meta.textContent = 
            `${sats.length.toLocaleString()} objects · data from ${time}` +
            `${opts.fromCache ? ` (saved copy)`: ''} · worker ${opts.getWorkerMs().toFixed(0)} ms · location: ${o.source} ` +
            `(${o.latitude.toFixed(3)}, ${o.longitude.toFixed(3)})`;
    }
    let timers: number[] = [];
    
    return {
        start() {
            renderIss();
            renderTop();
            renderMeta();
            timers = [
                window.setInterval(renderIss, 1000),
                window.setInterval(renderTop, 1000),
                window.setInterval(renderMeta, 5000),
            ];
        },
        stop () {
            timers.forEach((t) => clearInterval(t));
            timers = [];
        },
        refresh() {
            renderIss();
            renderTop();
            renderMeta();
        },
    };
}