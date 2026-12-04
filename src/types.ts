import type {SatRec} from 'satellite.js';

export type Category = 
    | 'station'
    | 'bright'
    | 'starlink'
    | 'weather'
    | 'navigation'
    | 'science'
    | 'debris';

export type SatRow = [
    name: string,
    objectId: string,
    noradID: number,
    category: Category,
    epoch: string,
    meanMotion: number,
    eccentricity: number,
    inclination: number,
    raan: number,
    argOfPericenter: number,
    meanAnomaly: number,
    bstar: number,
    meanMotionDot: number,
    meanMotionDdot: number,
];

export interface Sat{
    name: string;
    objectId: string;
    noradId: number;
    category: Category;
    satrec: SatRec;
}

export interface Observer{
    latitude: number;
    longitude: number;
    heightKm: number;
    source: 'gps' | 'manual' | 'default';
    accuracyM?: number;
}

export interface SatPosition{
    azimuth: number;
    elevation: number;
    rangeKm: number;
    altitudeKm: number;
    latitude: number;
    longitude: number;
    speedKmS: number;
    compass: string;
}