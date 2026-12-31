// Un colore per ogni gruppo di temi, uguale nelle torte, sui ripiani e accanto ai canali. L'ordine è quello in cui stanno vicini nelle torte:
// i vicini si distinguono anche per chi non vede bene i colori (controllato). Cambiandone uno si ricontrolla.
export const GRUPPI = { Tecnologia: '#2F5FC4', Scienza: '#D9622F', Società: '#0F9A6B', Sport: '#8A2468', 'Cultura e tempo libero': '#8E7BE0', Intrattenimento: '#E05A9C' };
export const GRIGIO = '#C4B4BE';
export const tintaDi = (gruppo) => GRUPPI[gruppo] || GRIGIO;
