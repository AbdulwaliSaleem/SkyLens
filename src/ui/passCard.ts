import type { Observer, Sat } from '../types';
import type { Pass } from '../orbit/passes';
import { countdown, nextPass } from '../orbit/passes';
import { compassWord } from '../orbit/propagate';
import type { Speaker } from './speech';
import { spokenDirection } from './speech';

const row = (label: string, value: string) => `<dt>${label}</dt><dd>${value}</dd>`;
const time = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const say = (az: number) => spokenDirection(compassWord(az));

export function createPassCard(root: HTMLElement, iss: Sat | undefined, getObserver: () => Observer, speaker: Speaker) {
    let pass: Pass | null = null;
    let passFor = '';
    const spoken = new Set<string>();

    function sayOnce(key: string, text: string) {
        if (spoken.has(key)) return;
        spoken.add(key);
        speaker.say(text);
    }

    function render(now: Date) {
        if (!pass) {
            root.innerHTML = '<h2>Next ISS pass</h2><p class="meta">No pass in the next 24 hours.</p>';
            return;
        }
        const p = pass;
        const status =
            now >= p.rise
                ? `<p class="countdown up">Up now · sets in ${countdown(p.set.getTime() - now.getTime())}</p>`
                : `<p class="countdown">Rises in ${countdown(p.rise.getTime() - now.getTime())}</p>`;
        const film = p.visible
            ? `<p class="badge">Visible pass${p.visibleFrom ? ` from ${time(p.visibleFrom)}` : ''}: film your demo!</p>`
            : '';
        root.innerHTML =
            '<h2>Next ISS pass</h2>' +
            status +
            film +
            '<dl class="stats">' +
            row('Rises', `${time(p.rise)} in the ${compassWord(p.riseAzimuth)}`) +
            row('Highest', `${time(p.peak)} · ${p.maxElevation.toFixed(0)}° ${compassWord(p.peakAzimuth)}`) +
            row('Sets', `${time(p.set)} in the ${compassWord(p.setAzimuth)}`) +
            row('Visible', p.visible ? '<span class="up">Yes: sunlit in a dark sky</span>' : "No: daylight or Earth's shadow") +
            '</dl>';
    }

    function announce(now: Date) {
        if (!pass) return;
        const p = pass;
        const t = now.getTime();
        const seeIt = p.visible ? ' It will be visible.' : '';
        if (t < p.rise.getTime()) {
            const minutes = Math.ceil((p.rise.getTime() - t) / 60_000);
            if (minutes <= 5) sayOnce('soon', `The I S S rises in ${minutes} minutes, in the ${say(p.riseAzimuth)}.${seeIt}`);
        } else if (t < p.peak.getTime()) {
            sayOnce('rise', `The I S S is rising now. Look ${say(p.riseAzimuth)}, low on the horizon.`);
        } else if (t < p.set.getTime()) {
            sayOnce('peak', `The I S S is at its highest, ${p.maxElevation.toFixed(0)} degrees up, in the ${say(p.peakAzimuth)}.`);
        }
    }

    function update() {
        if (!iss) {
            root.innerHTML = '<h2>Next ISS pass</h2><p class="meta">ISS not found in the data.</p>';
            return;
        }
        const now = new Date();
        const o = getObserver();
        const where = `${o.latitude.toFixed(3)},${o.longitude.toFixed(3)}`;
        if (!pass || where !== passFor || now > pass.set) {
            pass = nextPass(iss, o, now);
            passFor = where;
            spoken.clear();
        }
        render(now);
        announce(now);
    }

    return {
        start() {
            update();
            window.setInterval(update, 1000);
        },
    };
}
