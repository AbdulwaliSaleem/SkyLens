import type { OrbitClient } from '../orbit/client';
import { compassWord } from '../orbit/propagate';
import { CATEGORIES } from '../render/colors';
import { $ } from './dom';

const ROW_HEIGHT = 40;
const OVERSCAN = 5;

export interface SatListOptions {
    client: OrbitClient;
    isOn: (categoryIndex: number) => boolean;
    onPick: (index: number) => void;
}

export function createSatList(root: HTMLElement, { client, isOn, onPick }: SatListOptions) {
    root.innerHTML = `
        <h2>All satellites</h2>
        <input class="sat-search" type="search" placeholder="Search by name or NORAD ID" autocomplete="off" />
        <p class="meta sat-count"></p>
        <div class="sat-viewport"><div class="sat-spacer"></div></div>`;
    const search = $<HTMLInputElement>('.sat-search', root);
    const count = $('.sat-count', root);
    const viewport = $('.sat-viewport', root);
    const spacer = $('.sat-spacer', root);

    let items = new Int32Array(0);
    const pool: HTMLDivElement[] = [];

    function rebuild() {
        const sats = client.sats;
        const query = search.value.trim().toLowerCase();
        const el = new Float32Array(sats.length);
        const keep: number[] = [];
        for (let i = 0; i < sats.length; i++) {
            const s = sats[i];
            if (!isOn(CATEGORIES.indexOf(s.category))) continue;
            if (query && !s.name.toLowerCase().includes(query) && !String(s.noradId).startsWith(query)) continue;
            el[i] = client.elevationDeg(i);
            keep.push(i);
        }
        keep.sort((a, b) => (el[b] || -999) - (el[a] || -999));
        items = Int32Array.from(keep);
        spacer.style.height = `${items.length * ROW_HEIGHT}px`;
        render();
    }

    function poolRow(k: number): HTMLDivElement {
        while (pool.length <= k) {
            const div = document.createElement('div');
            div.className = 'sat-row';
            div.innerHTML = '<span class="name"></span><span class="tag"></span><span class="num"></span>';
            viewport.append(div);
            pool.push(div);
        }
        return pool[k];
    }

    function render() {
        const first = Math.max(0, Math.floor(viewport.scrollTop / ROW_HEIGHT) - OVERSCAN);
        const last = Math.min(items.length, first + Math.ceil(viewport.clientHeight / ROW_HEIGHT) + OVERSCAN * 2);
        let k = 0;
        for (let pos = first; pos < last; pos++, k++) {
            const i = items[pos];
            const sat = client.sats[i];
            const div = poolRow(k);
            div.hidden = false;
            div.style.transform = `translateY(${pos * ROW_HEIGHT}px)`;
            div.dataset.index = String(i);
            (div.children[0] as HTMLElement).textContent = sat.name;
            const tag = div.children[1] as HTMLElement;
            tag.className = `tag tag-${sat.category}`;
            tag.textContent = sat.category;
            const e = client.elevationDeg(i);
            (div.children[2] as HTMLElement).textContent = Number.isNaN(e)
                ? '–'
                : e > 0
                    ? `${e.toFixed(0)}° ${compassWord(client.azimuthDeg(i))}`
                    : 'below';
        }
        for (; k < pool.length; k++) pool[k].hidden = true;
        count.textContent = `${items.length.toLocaleString()} match · ${last - first} rows in the page`;
    }

    viewport.addEventListener('scroll', render, { passive: true });
    search.addEventListener('input', () => {
        viewport.scrollTop = 0;
        rebuild();
    });
    viewport.addEventListener('click', (e) => {
        const row = (e.target as HTMLElement).closest<HTMLElement>('.sat-row');
        if (row?.dataset.index) onPick(Number(row.dataset.index));
    });

    return { rebuild, render };
}
