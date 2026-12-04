import { readSetting, saveSetting } from './storage';

const VOICE_KEY = 'skylens-voice';

const DIRECTIONS: Record<string, string> = {
    N: 'north',
    NE: 'north-east',
    E: 'east',
    SE: 'south-east',
    S: 'south',
    SW: 'south-west',
    W: 'west',
    NW: 'north-west',
};

export const spokenDirection = (compass: string): string => DIRECTIONS[compass] ?? compass;

export interface Speaker {
    readonly supported: boolean;
    readonly enabled: boolean;
    setEnabled(on: boolean): void;
    say(text: string): void;
}

export function createSpeaker(): Speaker {
    const supported = 'speechSynthesis' in window;
    let enabled = supported && readSetting(VOICE_KEY) === '1';

    function say(text: string) {
        if (!enabled) return;
        speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US';
        utterance.rate = 1;
        speechSynthesis.speak(utterance);
    }

    return {
        supported,
        get enabled() {
            return enabled;
        },
        setEnabled(on) {
            enabled = supported && on;
            saveSetting(VOICE_KEY, enabled ? '1' : '0');
            if (enabled) say('Spoken alerts on.');
            else if (supported) speechSynthesis.cancel();
        },
        say,
    };
}
