// Come si sta guardando la Cronologia. Resta così aprendo un video e tornando indietro; il raggruppamento anche la volta dopo.
import { GRUPPI } from './periodi.js';
const salvato = localStorage.getItem('sala:gruppi');
export const vista = $state({ periodo: 0, dal: '', al: '', finiti: false, per: GRUPPI.some(([k]) => k === salvato) ? salvato : 'settimana' });
export const raggruppaPer = (k) => { vista.per = k; localStorage.setItem('sala:gruppi', k); };
