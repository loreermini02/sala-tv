import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { sala } from './lib/sala.svelte.js';

const qui = document.getElementById('sala');
qui.textContent = '';
sala.avvia();
mount(App, { target: qui });
if (import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker?.register('servizio.js').catch(() => {}));
