// Clube/nação derivado SOMENTE do rótulo do pack da carta exata
// (fragmento LABO local, índice 6). Regras conservadoras auditadas
// 23/12/2026: marcador explícito ou allowlist fechada; sem match = null
// ("a confirmar"), nunca inferir de liga/competição/campanha.
// Entidade literal do pack: nome fictício licenciado fica como está
// (Chelsea B, Piemonte BN...), variantes não fundidas.
const DATE = String.raw`(?:\d{1,2} \w{3} ['’]\d{2}|\w{3} ['’]\d{2}|['’]\d{2}|\d{4})`;
const R5 = new Set(['AC Milan','AS Monaco','AS Roma','Arsenal FC','Bayer 04 Leverkusen','Borussia Dortmund','CD Guadalajara','Chelsea B','Club América','Eintracht Frankfurt','FC Barcelona','FC Bayern München','Internazionale Milano','Liverpool R','Madrid Chamartin B','Madrid Rosas RB','Manchester B','Manchester United','Manchester United FC','Napoli A','Paris Saint-Germain','Piemonte BN','Pumas','SC Corinthians Paulista','SE Palmeiras','Tigres UANL','Tottenham WB','Brazil','France','Germany','Italy','Japan','Spain']);
const R6 = new Set(['AC Milan','Arsenal FC','FC Barcelona','FC Bayern München','Internazionale Milano','Manchester United','Manchester United FC']);
const R7 = new Set(['AC Milan','AC Monza','AFC Ajax','AS Roma','Arsenal','Arsenal FC','Atalanta BC','Borussia Dortmund','Celtic','Chelsea B','Club América','Dortmund SG','Eintracht Frankfurt','FC Barcelona','FC Bayern München','FC Porto','Feyenoord','Firenze V','Fulham W','Galatasaray SK','Genoa','Genova RB','Inter','Internazionale Milano','Juventus','Leicester B','Liverpool R','Lombardia NA','Madrid Chamartin B','Madrid Rosas RB','Manchester B','Manchester United','Manchester United FC','Milano RN','München RW','Napoli A','Olympique de Marseille','PSG','Parma Calcio 1913','Piemonte BN','Roma','Roma GR','S.S. Lazio','SS Lazio','SSC Napoli','Schalke BW','Tottenham WB','Valencia BN','Vasco Gipuzkoa AB']);
const R8 = new Set(['Albirex Niigata','Argentina','Belgium','Brazil','Bulgaria','CR Flamengo','CR Vasco da Gama','Cerezo Osaka','Chile','China PR','Consadole Sapporo','Czech Republic','Czechia',"Côte d'Ivoire",'Denmark','Egypt','England','F.C. Tokyo','FC Machida Zelvia','FC Tokyo','France','Gamba Osaka','Germany','Hungary','India','Indonesia','Iraq','Italy','JEF United Chiba','Japan','Jubilo Iwata','Kashima Antlers','Kashiwa Reysol','Kawasaki Frontale','Korea Republic','Kyoto Sanga F.C.','Los Angeles WBY','Malaysia','Morocco','Nagoya Grampus','Netherlands','Nigeria','Portugal','Republic of Korea','Sagan Tosu','Sanfrecce Hiroshima','Santos FC','Saudi Arabia','Senegal','Serbia','Shimizu S-Pulse','Shonan Bellmare','Spain','Sweden','Thailand','Tokyo Verdy','Türkiye','Urawa Reds','Uruguay','Vissel Kobe','Wales','Yokohama F. Marinos','Yokohama FC']);

export function deriveClubNation(pack) {
  if (!pack || pack === '[[NOT USE]]') return null;
  let m;
  if ((m = pack.match(new RegExp(`^(?:Premium )?Club Pack (.+?) ${DATE}$`)))) return m[1];
  if ((m = pack.match(new RegExp(`^National Team Pack (.+?)(?: \\[(?:Premium|Deluxe)\\])? ${DATE}$`)))) return m[1];
  if ((m = pack.match(new RegExp(`^National Team Selection (.+?)(?: \\[Deluxe\\])? ${DATE}$`))))
    return ['Worldwide','European','Southeast Asia'].includes(m[1]) ? null : m[1];
  if ((m = pack.match(new RegExp(`^AFC Asian Cup Selection (.+?) ${DATE}$`)))) return m[1];
  if ((m = pack.match(new RegExp(`^Club Selection (.+?) ${DATE}$`))))
    return m[1].startsWith('eFootball') ? null : m[1];
  if ((m = pack.match(new RegExp(`^(.+?) Selection ${DATE}$`))) && R5.has(m[1])) return m[1];
  if ((m = pack.match(new RegExp(`^(.+?) Pack (?:${DATE}|\\d{2}-\\d{2})$`))) && R6.has(m[1])) return m[1];
  if ((m = pack.match(/^(.+?) \d{2}[-–]\d{2}(?: \(.*\)| feat\..*)?$/)) && R7.has(m[1])) return m[1];
  if ((m = pack.match(/^(.+?) \d{4}(?: \(.*\)| feat\..*)?$/)) && R8.has(m[1])) return m[1];
  return null;
}
