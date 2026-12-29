import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// Indirizzi relativi: la Sala funziona in qualunque cartella la si metta.
export default defineConfig({ base: './', plugins: [svelte()], worker: { format: 'es' }, build: { assetsDir: 'app', target: 'es2022', modulePreload: { polyfill: false } } });
