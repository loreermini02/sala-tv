// Le regole di ingresso stanno in gruppi. Dentro un gruppo si uniscono con "e" (devono valere tutte) oppure con "o" (ne basta una), e lo stesso fra un gruppo e l'altro.
// Ogni regola porta con sé il suo gruppo (gruppo), come si unisce alle altre del gruppo (lega) e come si uniscono i gruppi (tra). Funzioni pure.
export function aGruppi(regole) {
  const per = Map.groupBy(regole, (r) => r.gruppo || 1);
  return { tra: regole[0]?.tra || 'o', gruppi: [...per].sort((a, b) => a[0] - b[0]).map(([n, l]) => ({ n, lega: l[0].lega || 'e', regole: l })) };
}
const contrario = (l) => l === 'e' ? 'o' : 'e';
// Dove va una regola in più: in fondo a un gruppo, o da sola in uno nuovo. Due gruppi si uniscono al contrario di come si uniscono le regole dentro, perché di solito serve a quello.
// Restituisce { gruppo, lega, tra }: "tra" vale per tutte.
export function posto(regole, gruppo) {
  const { tra, gruppi } = aGruppi(regole);
  if (!gruppi.length) return { gruppo: 1, lega: 'e', tra: 'o' };
  if (gruppo) return { gruppo, lega: gruppi.find((g) => g.n === gruppo).lega, tra };
  const nuovo = gruppi.length > 1 ? tra : contrario(gruppi[0].regole.length > 1 ? gruppi[0].lega : 'e');
  return { gruppo: gruppi.at(-1).n + 1, lega: contrario(nuovo), tra: nuovo };
}
// Tutto in una frase. detta: una regola a parole, vuota se non dice ancora niente.
export function aParole(regole, detta) {
  const { tra, gruppi } = aGruppi(regole), l = gruppi.map((g) => ({ lega: g.lega, dette: g.regole.map(detta).filter(Boolean) })).filter((g) => g.dette.length);
  const uno = (g) => g.dette.join(g.lega === 'e' ? ' e ' : ' oppure ');
  if (l.length < 2) return l.length ? l[0].lega === 'e' ? l[0].dette.join(', ') : uno(l[0]) : '';
  if (tra === 'o' && l.every((g) => g.lega === 'e' || g.dette.length === 1)) return l.map(uno).join(', oppure ');
  return l.map((g) => g.dette.length > 1 ? '(' + uno(g) + ')' : uno(g)).join(tra === 'e' ? ' e ' : ' oppure ');
}
