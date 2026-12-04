import './style.css';
import type { Observer } from './types';
import { loadSats } from './data/fetchSats';
import { getLocation, parseManualLocation } from './sensors/location';
import { cameraErrorMessage, startCamera } from './sensors/camera';
import type { OrientationSource } from './sensors/orientation';
import { requestOrientationPermission, startOrientation } from './sensors/orientation';
import { createDragLook } from './sensors/dragLook';
import { loadHeadingOffset, moonPosition, offsetFromMoon, saveHeadingOffset } from './sensors/calibration';
import { createOrbitClient } from './orbit/client';
import { compassWord, positionAt } from './orbit/propagate';
import { visibilityAt } from './orbit/visibility';
import { createOverlay } from './render/overlay';
import { createDebugPanel } from './ui/debugPanel';
import { createDetails } from './ui/details';
import { createFilters } from './ui/filters';
import { createPassCard } from './ui/passCard';
import { createSatList } from './ui/satList';
import { createSpeaker, spokenDirection } from './ui/speech';
import { readSetting, saveSetting } from './ui/storage';
import { mat3, matFromQuat, quatAxisAngle, quatMul } from './math/rotation';
import { cameraLook } from './math/project';
import type { Vec3 } from './math/vec';
import { fromAzEl, vec } from './math/vec';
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
const voiceBtn = $<HTMLButtonElement>('#voice-btn');
const calibBtn = $<HTMLButtonElement>('#calib-btn');
const filtersEl = $('#filters');
const calibBar = $('#calib-bar');
const calibText = $('#calib-text');
const calibCancel = $<HTMLButtonElement>('#calib-cancel');
const calibReset = $<HTMLButtonElement>('#calib-reset');
const detailsEl = $('#details');
const startScreen = $('#start-screen');
const startBtn = $<HTMLButtonElement>('#start-btn');
const status = $('#status');
const panel = $('#panel');
const panelToggle = $<HTMLButtonElement>('#panel-toggle');
const passCardEl = $('#pass-card');
const panelBody = $('#panel-body');
const satListEl = $('#sat-list');
const locationForm = $<HTMLFormElement>('#location-form');
const locationInput = $<HTMLInputElement>('#location-input');
const locationError = $('#location-error');

const ISS_ID = 25544;
const FOV_KEY = 'skylens-fov';
const PANEL_KEY = 'skylens-panel-collapsed';
const TRAIL_MINUTES = 5;
const TRAIL_STEP_S = 20;
const UP = vec(0, 0, 1);

let observer: Observer | null = null;

const setStatus = (text: string) => {
    status.textContent = text;
};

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

const speaker = createSpeaker();
function showVoice() {
    voiceBtn.hidden = !speaker.supported;
    voiceBtn.textContent = speaker.enabled ? 'Voice on' : 'Voice off';
    voiceBtn.setAttribute('aria-pressed', String(speaker.enabled));
}
showVoice();
voiceBtn.addEventListener('click', () => {
    speaker.setEnabled(!speaker.enabled);
    showVoice();
});

function modeText(source: OrientationSource, motionAllowed: boolean, offset: number): string {
    if (source === 'compass') return offset ? `compass (${offset > 0 ? '+' : ''}${offset.toFixed(0)}° Moon fix)` : 'compass';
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
        const iss = data.sats.find((s) => s.noradId === ISS_ID);

        startScreen.hidden = true;
        canvas.hidden = false;
        hud.hidden = false;
        panel.hidden = false;

        const client = createOrbitClient(data.rows, data.sats, getObserver);
        const tracker = startOrientation();
        const drag = createDragLook(canvas, () => fov);

        let headingOffset = loadHeadingOffset();
        let calibrating = false;
        const raw = mat3();
        const rotation = mat3();
        const getRotation = (now: number) => {
            const sensor = tracker.smoothed(now);
            if (!sensor) return matFromQuat(drag.quat(), rotation);
            matFromQuat(sensor, raw);
            return matFromQuat(quatMul(quatAxisAngle(UP, -headingOffset), sensor), rotation);
        };

        let selected = -1;
        let trail: Float32Array | null = null;
        const details = createDetails(detailsEl, getObserver, () => select(-1));

        function updateTrail() {
            if (selected < 0) return;
            const sat = client.sats[selected];
            const o = getObserver();
            const steps = (TRAIL_MINUTES * 60) / TRAIL_STEP_S;
            const out = new Float32Array((steps * 2 + 1) * 3);
            const now = Date.now();
            for (let k = -steps; k <= steps; k++) {
                const pos = positionAt(sat, o, new Date(now + k * TRAIL_STEP_S * 1000));
                const d = pos ? fromAzEl(pos.azimuth, pos.elevation) : vec(NaN, NaN, NaN);
                const j = (k + steps) * 3;
                out[j] = d.x;
                out[j + 1] = d.y;
                out[j + 2] = d.z;
            }
            trail = out;
        }

        function select(i: number) {
            selected = i;
            trail = null;
            if (i < 0) {
                details.hide();
                return;
            }
            const sat = client.sats[i];
            details.show(sat);
            setPanelCollapsed(true);
            updateTrail();
            const pos = positionAt(sat, getObserver(), new Date());
            if (!pos) return;
            if (tracker.source === 'none') drag.lookAt(pos.azimuth, pos.elevation);
            const seen = visibilityAt(sat, getObserver(), new Date(), pos.elevation).visible;
            const height = `${Math.abs(pos.elevation).toFixed(0)} degrees ${pos.elevation > 0 ? 'up' : 'below the horizon'}`;
            speaker.say(`${sat.name}. ${height}, toward the ${spokenDirection(pos.compass)}.${seen ? ' Visible to the naked eye now.' : ''}`);
        }

        const filters = createFilters(filtersEl, () => satList.rebuild());
        const satList = createSatList(satListEl, { client, isOn: (c) => filters.isOn(c), onPick: select });
        let listBuilt = false;
        let moonDir: Vec3 | null = null;
        const updateMoon = () => {
            const moon = moonPosition(getObserver(), new Date());
            moonDir = fromAzEl(moon.azimuth, moon.elevation);
        };
        updateMoon();

        const overlay = createOverlay({
            canvas,
            client,
            getRotation,
            getFov: () => fov,
            isCategoryOn: (c) => filters.isOn(c),
            getSelected: () => selected,
            getTrail: () => trail,
            getMoon: () => moonDir,
            isCalibrating: () => calibrating,
        });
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
        createPassCard(passCardEl, iss, getObserver, speaker).start();

        let down: { x: number; y: number } | null = null;
        canvas.addEventListener('pointerdown', (e) => {
            down = { x: e.clientX, y: e.clientY };
        });
        canvas.addEventListener('pointerup', (e) => {
            const start = down;
            down = null;
            if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) return;
            if (calibrating) finishCalibration();
            else select(overlay.pick(e.clientX, e.clientY));
        });

        function showCalibBar(text: string, active: boolean) {
            calibText.textContent = text;
            calibBar.hidden = false;
            calibReset.hidden = !active && headingOffset === 0;
            calibrating = active;
        }
        function hideCalibBar() {
            calibBar.hidden = true;
            calibrating = false;
        }
        function finishCalibration() {
            const moon = moonPosition(getObserver(), new Date());
            headingOffset = offsetFromMoon(moon.azimuth, cameraLook(raw).azimuth);
            saveHeadingOffset(headingOffset);
            showCalibBar(`Compass corrected by ${headingOffset.toFixed(1)}°.`, false);
            speaker.say(`Compass corrected by ${Math.abs(headingOffset).toFixed(0)} degrees.`);
            window.setTimeout(hideCalibBar, 2500);
        }
        calibBtn.addEventListener('click', () => {
            const moon = moonPosition(getObserver(), new Date());
            if (moon.elevation < 2) showCalibBar('The Moon is below your horizon right now. Try again when it is up.', false);
            else showCalibBar('Point at the real Moon so it sits in the centre circle, then tap anywhere.', true);
        });
        calibCancel.addEventListener('click', hideCalibBar);
        calibReset.addEventListener('click', () => {
            headingOffset = 0;
            saveHeadingOffset(0);
            hideCalibBar();
        });

        window.setInterval(() => {
            const look = cameraLook(rotation);
            hudLook.textContent = `${look.azimuth.toFixed(0)}° ${compassWord(look.azimuth)} · ${look.elevation.toFixed(0)}° up`;
            hudMode.textContent = `${modeText(tracker.source, motionAllowed, headingOffset)} · ${overlay.visible} shown · ${overlay.fps.toFixed(0)} fps`;
            lookIss.hidden = tracker.source !== 'none';
            calibBtn.hidden = tracker.source !== 'compass';
        }, 250);

        window.setInterval(() => {
            updateMoon();
            filters.setCounts(client.aboveCounts());
            details.refresh();
            if (!listBuilt && client.ready) {
                satList.rebuild();
                listBuilt = true;
            } else {
                satList.render();
            }
        }, 1000);

        window.setInterval(() => {
            updateTrail();
            satList.rebuild();
        }, 10_000);

        lookIss.addEventListener('click', () => {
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
            updateTrail();
        });
    }
    catch (err) {
        console.error(err);
        setStatus('Could not load satellite data. Check your internet and try again.');
        startBtn.disabled = false;
    }
}

startBtn.addEventListener('click', start);
