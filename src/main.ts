import './style.css';
import type { Observer } from './types';
import { loadSats } from './data/fetchSats';
import { getLocation, parseManualLocation } from './sensors/location';
import { cameraErrorMessage, startCamera } from './sensors/camera';
import type { OrientationSource } from './sensors/orientation';
import { requestOrientationPermission, startOrientation } from './sensors/orientation';
import { createDragLook } from './sensors/dragLook';
import { createOrbitClient } from './orbit/client';
import { compassWord, positionAt } from './orbit/propagate';
import { createOverlay } from './render/overlay';
import { createDebugPanel } from './ui/debugPanel';
import { mat3, matFromQuat } from './math/rotation';
import { cameraLook } from './math/project';
import { $ } from './ui/dom';

const video = $<HTMLVideoElement>('#camera');
const canvas = $<HTMLCanvasElement>('#overlay');
const hud = $('#hud');
const hudLook = $('#hud-look');
const hudMode = $('#hud-mode');
const fovValue = $('#fov-value');
const fovMinus = $<HTMLButtonElement>('#fov-minus');
const fovPlus = $<HTMLButtonElement>('#fov-plus');
const lookIss = $<HTMLButtonElement>('#look-iss');
const startScreen = $('#start-screen');
const startBtn = $<HTMLButtonElement>('#start-btn');
const status = $('#status');
const panel = $('#panel');
const panelToggle = $<HTMLButtonElement>('#panel-toggle');
const panelBody = $('#panel-body');
const locationForm = $<HTMLFormElement>('#location-form');
const locationInput = $<HTMLInputElement>('#location-input');
const locationError = $('#location-error');

const ISS_ID = 25544;
const FOV_KEY = 'skylens-fov';
const PANEL_KEY = 'skylens-panel-collapsed';

let observer: Observer | null = null;

const setStatus = (text: string) => {
    status.textContent = text;
};

function readSetting(key: string): string | null {
    try {
        return localStorage.getItem(key);
    }
    catch {
        return null;
    }
}
function saveSetting(key: string, value: string) {
    try {
        localStorage.setItem(key, value);
    }
    catch {
    }
}

let fov = Number(readSetting(FOV_KEY)) || 66;
function setFov(value: number) {
    fov = Math.min(110, Math.max(20, value));
    fovValue.textContent = `FOV ${fov}°`;
    saveSetting(FOV_KEY, String(fov));
}
setFov(fov);
fovMinus.addEventListener('click', () => setFov(fov - 2));
fovPlus.addEventListener('click', () => setFov(fov + 2));

function setPanelCollapsed(collapsed: boolean) {
    panel.classList.toggle('collapsed', collapsed);
    panelToggle.textContent = collapsed ? 'Show details' : 'Hide details';
    panelToggle.setAttribute('aria-expanded', String(!collapsed));
    saveSetting(PANEL_KEY, collapsed ? '1' : '0');
}
setPanelCollapsed(readSetting(PANEL_KEY) === '1');
panelToggle.addEventListener('click', () => setPanelCollapsed(!panel.classList.contains('collapsed')));

function modeText(source: OrientationSource, motionAllowed: boolean): string {
    if (source === 'compass') return 'compass';
    if (source === 'relative') return 'no compass: north may be off';
    return motionAllowed ? 'drag to look around' : 'no motion access: drag to look';
}

async function start() {
    startBtn.disabled = true;

    const motionAllowed = await requestOrientationPermission();

    setStatus('Opening camera…');
    try {
        await startCamera(video);
        document.body.classList.add('has-camera');
    }
    catch (err) {
        console.warn(cameraErrorMessage(err));
    }

    setStatus('Finding you and loading satellites…');
    try {
        const [where, data] = await Promise.all([getLocation(), loadSats()]);
        observer = where;
        const getObserver = () => observer ?? where;

        startScreen.hidden = true;
        canvas.hidden = false;
        hud.hidden = false;
        panel.hidden = false;

        const client = createOrbitClient(data.rows, data.sats, getObserver);
        const tracker = startOrientation();
        const drag = createDragLook(canvas, () => fov);
        const rotation = mat3();
        const getRotation = (now: number) => matFromQuat(tracker.smoothed(now) ?? drag.quat(), rotation);
        const overlay = createOverlay({ canvas, client, getRotation, getFov: () => fov });
        overlay.start();

        const debug = createDebugPanel(panelBody, {
            sats: data.sats,
            getObserver,
            updated: data.updated,
            fromCache: data.fromCache,
            getTop: () => client.top(),
            getWorkerMs: () => client.workerMs,
        });
        debug.start();

        window.setInterval(() => {
            const look = cameraLook(rotation);
            hudLook.textContent = `${look.azimuth.toFixed(0)}° ${compassWord(look.azimuth)} · ${look.elevation.toFixed(0)}° up`;
            hudMode.textContent = `${modeText(tracker.source, motionAllowed)} · ${overlay.visible} shown · ${overlay.fps.toFixed(0)} fps`;
            lookIss.hidden = tracker.source !== 'none';
        }, 250);

        lookIss.addEventListener('click', () => {
            const iss = data.sats.find((s) => s.noradId === ISS_ID);
            const pos = iss ? positionAt(iss, getObserver(), new Date()) : null;
            if (pos) drag.lookAt(pos.azimuth, pos.elevation);
        });

        locationForm.addEventListener('submit', (event) => {
            event.preventDefault();
            const manual = parseManualLocation(locationInput.value);
            if (!manual) {
                locationError.textContent = 'Use the format: 24.86, 67.01';
                return;
            }
            locationError.textContent = '';
            observer = manual;
            debug.refresh();
        });
    }
    catch (err) {
        console.error(err);
        setStatus('Could not load satellite data. Check your internet and try again.');
        startBtn.disabled = false;
    }
}

startBtn.addEventListener('click', start);
