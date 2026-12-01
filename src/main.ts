import './style.css';
import type { Observer } from './types';
import { loadSats } from './data/fetchSats';
import { getLocation, parseManualLocation } from './sensors/location';
import { cameraErrorMessage, startCamera } from './sensors/camera';
import { createDebugPanel } from './ui/debugPanel';
import { $ } from './ui/dom';

const video = $<HTMLVideoElement>('#camera');
const startScreen = $('#start-screen');
const startBtn = $<HTMLButtonElement>('#start-btn');
const status = $('#status');
const panel = $('#panel');
const panelBody = $('#panel-body');
const locationForm = $<HTMLFormElement>('#location-form');
const locationInput = $<HTMLInputElement>('#location-input');
const locationError = $('#location-error');

let observer: Observer | null = null;

const setStatus = (text: string) => {
    status.textContent = text;
};

async function start() {
    startBtn.disabled = true;

    setStatus ('Opening camera...');
    try {
        await startCamera(video);
        document.body.classList.add('has-camera');
    }
    catch (err){
        console.warn(cameraErrorMessage(err));
    }
    setStatus('Finding you and loading satellites...');
    try {
        const [where, data] = await Promise.all ([getLocation(), loadSats()]);
        observer = where;

        startScreen.hidden = true;
        panel.hidden = false;
        const debug = createDebugPanel(panelBody, {
            sats: data.sats,
            getObserver: () => observer ?? where,
            updated: data.updated,
            fromCache: data.fromCache,
        });
        debug.start();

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