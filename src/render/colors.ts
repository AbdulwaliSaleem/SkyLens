import type { Category } from '../types';

export const CATEGORY_COLORS: Record<Category, string> = {
    station: '#5cc8ff',
    bright: '#fde047',
    starlink: '#a78bfa',
    weather: '#34d399',
    navigation: '#fb923c',
    science: '#f472b6',
    debris: '#f87171',
};

export const CATEGORIES = Object.keys(CATEGORY_COLORS) as Category[];
