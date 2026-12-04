import type { Category } from '../types';
import { CATEGORIES, CATEGORY_COLORS } from '../render/colors';
import { readSetting, saveSetting } from './storage';

const FILTER_KEY = 'skylens-filters';

const LABELS: Record<Category, string> = {
    station: 'Stations',
    bright: 'Bright',
    starlink: 'Starlink',
    weather: 'Weather',
    navigation: 'GPS & nav',
    science: 'Science',
    debris: 'Debris',
};

export interface Filters {
    isOn(categoryIndex: number): boolean;
    setCounts(counts: number[]): void;
}

function loadOff(): Set<string> {
    try {
        return new Set(JSON.parse(readSetting(FILTER_KEY) ?? '[]') as string[]);
    }
    catch {
        return new Set();
    }
}

export function createFilters(root: HTMLElement, onChange: () => void): Filters {
    const off = loadOff();
    const on = CATEGORIES.map((c) => !off.has(c));

    const chips = CATEGORIES.map((category, i) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chip';
        chip.style.setProperty('--chip-color', CATEGORY_COLORS[category]);
        chip.innerHTML = `<span class="chip-dot"></span><span>${LABELS[category]}</span><span class="chip-count">0</span>`;
        chip.setAttribute('aria-pressed', String(on[i]));
        chip.addEventListener('click', () => {
            on[i] = !on[i];
            chip.setAttribute('aria-pressed', String(on[i]));
            saveSetting(FILTER_KEY, JSON.stringify(CATEGORIES.filter((_, k) => !on[k])));
            onChange();
        });
        root.append(chip);
        return chip;
    });

    const countEls = chips.map((chip) => chip.querySelector<HTMLSpanElement>('.chip-count'));

    return {
        isOn: (i) => on[i],
        setCounts(counts) {
            countEls.forEach((el, i) => {
                if (el) el.textContent = (counts[i] ?? 0).toLocaleString();
            });
        },
    };
}
