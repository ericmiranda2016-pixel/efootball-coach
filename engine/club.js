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

const CAMPAIGN = new Map(Object.entries({
  "Champions Campaign 24-25 FC Barcelona":"FC Barcelona","Champions Campaign Rewards '24 Spain":"Spain",
  "Champions Campaign Rewards 22-23 FC Bayern München":"FC Bayern München","Champions Campaign Rewards 23-24 Inter":"Inter",
  "Champions Campaign Rewards 23-24 Atalanta BC":"Atalanta BC","Champions Campaign Rewards 22-23 SSC Napoli":"SSC Napoli",
  "Champions Campaign Rewards 22-23 FC Barcelona":"FC Barcelona","Champions Campaign 24-25 FC Bayern München":"FC Bayern München",
  "Champions Campaign 25-26 Arsenal FC":"Arsenal FC","Champions Campaign Rewards '24 Argentina":"Argentina",
  "Champions Campaign 24-25 Galatasaray SK":"Galatasaray SK",
  "Collaboration Campaign Vissel Kobe 2024":"Vissel Kobe","Collaboration Campaign FC Machida Zelvia 2024":"FC Machida Zelvia",
  "Collaboration Campaign FC Tokyo 2024":"FC Tokyo","Collaboration Campaign Kashima Antlers 2024":"Kashima Antlers",
  "Epic Japan 2010-2018":"Japan","FC Barcelona MSN 21 Nov '24":"FC Barcelona",
  "Festive Season Campaign Inter 14 Dec '23":"Inter","Festive Season Campaign AC Milan 14 Dec '23":"AC Milan",
  "POTW Japan National Team 1 Dec '22":"Japan","Korea Republic Focus Campaign 13 Mar '25":"Korea Republic",
  "Özel Başlangıç Paketi: Türkiye 27 Feb '25":"Türkiye",
  "Manchester United FC Present Campaign 2024":"Manchester United FC","Arsenal FC Partnership Campaign 7 Aug '25":"Arsenal FC",
  "Big Time FC Barcelona 28 Feb '26":"FC Barcelona","Big Time England 11 Jul '26":"England",
  "Big Time Paris Saint-Germain 28 Apr '26":"Paris Saint-Germain","Big Time Argentina 15 Jul '26":"Argentina",
  "Big Time Senegal 14 Jan '26":"Senegal","Big Time AC Milan 25 Sep '10":"AC Milan",
  "Big Time Arsenal FC 3 Jan '26":"Arsenal FC","Big Time Spain 19 Jul '26":"Spain",
  "Big Time Manchester United 7 Feb '26":"Manchester United","Big Time Beşiktaş JK 19 Mar '26":"Beşiktaş JK",
  "Big Time Johor Darul Ta'zim FC 25 Oct '25":"Johor Darul Ta'zim FC",
  "Big Time Internazionale Milano 23 Jan '26":"Internazionale Milano","Big Time Arsenal FC 28 Sep '25":"Arsenal FC",
  "Big Time Norway 5 Jul '26":"Norway","Big Time Manchester B 10 Jan '26":"Manchester B",
  "Big Time Portugal 23 Jun '26":"Portugal","Big Time France 9 Jul '26":"France",
  "Big Time Manchester United 29 May '68":"Manchester United"
}));
export function deriveClubNationPack(pack){ return deriveClubNation(pack) || CAMPAIGN.get(pack) || null; }

const ENTITIES = "AC Milan|AC Monza|AFC Ajax|AS Monaco|AS Roma|Albirex Niigata|Algeria|Argentina|Arsenal|Arsenal FC|Atalanta BC|Bayer 04 Leverkusen|Bayer Leverkusen|Belgium|Borussia Dortmund|Brazil|Bulgaria|CD Guadalajara|CR Flamengo|CR Vasco da Gama|Celtic|Cerezo Osaka|Chelsea B|Chile|China|China PR|Club América|Colombia|Consadole Sapporo|Croatia|Czech Republic|Czechia|Côte d'Ivoire|Denmark|Dortmund SG|Egypt|Eintracht Frankfurt|England|F.C. Tokyo|FC Barcelona|FC Bayern München|FC Machida Zelvia|FC Porto|FC Tokyo|Feyenoord|Firenze V|France|Fulham W|Galatasaray|Galatasaray SK|Gamba Osaka|Genoa|Genova RB|Germany|Hong Kong|Hungary|India|Indonesia|Inter|Internazionale Milano|Iraq|Italy|JEF United Chiba|Japan|Jubilo Iwata|Juventus|Kashima Antlers|Kashiwa Reysol|Kawasaki Frontale|Korea Republic|Kyoto Sanga F.C.|Leicester B|Liverpool R|Lombardia NA|Los Angeles WBY|Madrid Chamartin B|Madrid Rosas RB|Malaysia|Manchester B|Manchester United|Manchester United FC|Milano RN|Monaco|Morocco|München RW|Nagoya Grampus|Napoli|Napoli A|Netherlands|Newcastle WB|Nigeria|Norway|Olympique de Marseille|PSG|Paris Saint-Germain|Parma Calcio 1913|Piemonte BN|Portugal|Pumas|Republic of Korea|Roma|Roma GR|S.S. Lazio|SC Corinthians Paulista|SE Palmeiras|SS Lazio|SSC Napoli|Sagan Tosu|Sanfrecce Hiroshima|Santos FC|Saudi Arabia|Schalke BW|Senegal|Serbia|Sevilla Triana VB|Shimizu S-Pulse|Shonan Bellmare|Spain|Sweden|Thailand|Tigres UANL|Tokyo Verdy|Tottenham WB|Turkey|Türkiye|Urawa Reds|Uruguay|Uzbekistan|Valencia BN|Vasco Gipuzkoa AB|Villarreal A|Vissel Kobe|Wales|Yokohama F. Marinos|Yokohama FC".split('|');
const slugify = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const SLUG_ENT = ENTITIES.map(e=>[slugify(e),e]).sort((a,b)=>b[0].length-a[0].length);
export function deriveClubNationSlug(slug, pack, playerName='') {
  if (!slug) return null;
  if (/quiz|derby-day|summer-tour/.test(slug)) return null;
  const nameSlug = slugify(playerName);
  for (const [es, e] of SLUG_ENT) {
    const idx = slug.indexOf('-'+es);
    if (idx < 0 && slug !== es && !slug.endsWith('-'+es)) continue;
    const pos = slug === es ? 0 : slug.indexOf(es, Math.max(0,idx));
    if (nameSlug && pos < nameSlug.length && slug.startsWith(nameSlug)) continue;
    const before = slug.slice(0,pos), after = slug.slice(pos+es.length);
    const ctx = /(big-time-epic|bigtime-epic|big-time|epic|show-time|highlight|national-team-pack|national-team-selection|club-selection|pots)-$/.test(before)
      || /^-selection(-|$)/.test(after) || /^-\d/.test(after) || after==='' || /campaign.*-$/.test(before) || /-msn-/.test(slug);
    if (!ctx) continue;
    if (pack && !pack.toLowerCase().includes(e.toLowerCase().split(' ')[0])) {
      // pack existente sem a entidade: só aceita se pack vazio/genérico conhecido
      if (!/^(POTW|POTD|Show Time|Highlight|Epic|Big Time)/.test(pack) && pack !== '') {
        // corroboração exigida quando pack nomeia outra coisa
        if (!slugify(pack).includes(es.split('-')[0])) continue;
      }
    }
    return e;
  }
  return null;
}

// Nação do jogador (fallback quando pack/slug não trazem clube/nação):
// mapa data/meta/nations.json derivado do dataset oficial PlayersDB
// 2026.12.17, chave nome normalizado|altura. Sem chave = null.
export function nationFor(players, name, height) {
  if (!players || !name || !height) return null;
  const key = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim() + '|' + height;
  return players[key] || null;
}

export function nationForCard(cards, id) {
  return (cards && id && cards[String(id)]) || null;
}
