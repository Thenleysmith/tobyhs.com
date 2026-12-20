/* Resilience. Plain script on top of shared/core.js (map, postcode, helpers) and content.js (the advice).
   It works out what applies to one home and one household, then walks through a few days without the usual. */
'use strict';
{
const FORUMS = {"Cheshire":["Cheshire","https://cheshireresilience.org.uk/community-risk-register/"],"Cumbria":["Cumbria","https://cumbriaprepared.org.uk/hazards-and-threats-cumbria"],"Greater Manchester":["Greater Manchester","https://www.gmemergencyplanning.org.uk/"],"Lancashire":["Lancashire","https://www.lancashireprepared.org.uk/our-risks"],"Merseyside":["Merseyside","https://www.merseysideprepared.org.uk/"],"Cleveland":["Cleveland","https://www.clevelandemergencyplanning.info/information-for-residents/"],"Durham & Darlington":["Durham & Darlington","https://www.ddfire.gov.uk/sites/default/files/2024-09/CDDLRF_Community_Risk_Register_2024-2026.pdf"],"Northumbria":["Northumbria","https://www.northumberland.gov.uk/NorthumberlandCountyCouncil/media/About-the-Council/Partners/Northumbria-Community-Risk-Register.pdf"],"Humber":["Humber","https://humberlrf.gov.uk/our-risks/"],"North Yorkshire":["North Yorkshire","https://www.northyorks.gov.uk/north-yorkshire-local-resilience-forum/our-risks-north-yorkshire"],"South Yorkshire":["South Yorkshire","https://southyorkshire-ca.gov.uk/explore_south-yorkshire-local-resilience-forum"],"West Yorkshire":["West Yorkshire","https://www.westyorkshire.police.uk/help-advice/resilience/reports"],"Staffordshire":["Staffordshire","https://www.staffordshireprepared.gov.uk/Know-your-risks/Know-your-risks.aspx"],"Warwickshire":["Warwickshire","https://www.warwickshireresilienceforum.org/"],"West Mercia":["West Mercia","https://www.westmercia.police.uk/police-forces/west-mercia-police/areas/west-mercia/about-us/about-us/west-mercia-local-resilience-forum/community-risk-register/"],"West Midlands":["West Midlands","https://www.westmidlandsprepared.gov.uk/"],"Derbyshire":["Derbyshire","https://www.derbyshireprepared.org.uk/"],"Leicestershire":["Leicestershire","https://www.gov.uk/guidance/local-resilience-forums-contact-details"],"Lincolnshire":["Lincolnshire","https://www.lincolnshireresilienceforum.org/risks/"],"Northamptonshire":["Northamptonshire","https://www.northantsfire.gov.uk/community-risk-register/"],"Nottinghamshire":["Nottingham and Nottinghamshire","https://www.nottinghamshire.police.uk/police-forces/nottinghamshire-police/areas/about-us/about-us/additional-services/nottinghamshire-local-resilience-forum-lrf/"],"Bedfordshire":["Bedfordshire & Luton","https://www.centralbedfordshire.gov.uk/info/169/bedfordshire_local_resilience_forum_blrf/1227/community_risk_register"],"Cambridgeshire":["Cambridgeshire & Peterborough","https://www.gov.uk/guidance/local-resilience-forums-contact-details"],"Essex":["Essex","https://www.essexprepared.co.uk/"],"Hertfordshire":["Hertfordshire","https://www.hertfordshire.gov.uk/media-library/documents/business/business-continuity/risk-register.pdf"],"Norfolk":["Norfolk","https://www.norfolkprepared.gov.uk/risks/"],"Suffolk":["Suffolk","https://suffolkprepared.co.uk/get-prepared/community-risk-register/"],"Avon & Somerset":["Avon and Somerset","https://www.avonandsomerset.police.uk/about/policies-and-procedures/community-risk-register/"],"Dorset":["Dorset","https://dorsetprepared.org.uk/types-of-risk"],"Devon, Cornwall & Isles of Scilly":["Devon, Cornwall & Isles of Scilly","https://www.dcisprepared.org.uk/what-we-do/local-risks/"],"Gloucestershire":["Gloucestershire","https://www.glosprepared.co.uk/gloucestershire-community-risk-register/"],"Wiltshire & Swindon":["Wiltshire & Swindon","https://wiltshireandswindonprepared.org.uk/what-is-a-risk"],"Hampshire & Isle of Wight":["Hampshire & Isle of Wight","https://hiowprepared.org.uk/home/local-risks/"],"Kent":["Kent","https://www.kentprepared.org.uk/community-risk-register"],"Surrey":["Surrey","https://www.surreycc.gov.uk/community/emergency-planning-and-community-safety/emergency-planning/prepare-for-emergencies/risks"],"Sussex":["Sussex","https://www.sussex.police.uk/srf"],"Thames Valley":["Thames Valley","https://www.thamesvalleylrf.org.uk/risk/the-community-risk-register/"],"London":["London","https://www.london.gov.uk/programmes-strategies/fire-and-resilience/london-resilience-partnership/london-risk-register"],"Dyfed-Powys":["Dyfed Powys","https://www.dyfed-powys.police.uk/police-forces/dyfed-powys-police/areas/about-us/about-us/civil-contingencies/"],"Gwent":["Gwent","https://gwentprepared.org.uk/en/risks-we-face/community-risk-register/"],"North Wales":["North Wales","https://www.gwynedd.llyw.cymru/en/Residents/Emergencies/Emergecy-documents/North-Wales-Community-Risk-Register.pdf"],"South Wales":["South Wales","https://www.southwaleslrf.co.uk/"]};
const START = { postcode: 'HX7 7BY', outcode: 'HX7', lat: 53.742445, lon: -2.013185, country: 'England', region: 'Yorkshire and The Humber', district: 'E08000033', districtName: 'Calderdale', ward: 'Hebden Bridge & Todmorden East', constituency: 'Calder Valley', lsoa: 'E01010888' };
const EXAMPLES = [['HX7 7BY', 'Hebden Bridge'], ['CF10 3ND', 'Cardiff'], ['G2 1DU', 'Glasgow'], ['BT1 5GS', 'Belfast'], ['ZE1 0AA', 'Lerwick']];
const FIRST = { people: 2, baby: false, pets: false, meds: false, device: false, car: true, stairs: false, landline: false, heat: 'gas', litres: 0, meals: 1, far: 8, have: [] };
const nation = h => h.country[0] === 'N' ? 'N' : h.country[0]; // E, W, S, N
Object.assign(S, { ans: { ...FIRST, have: [] }, step: 0, keep: false, example: true });

/* ---------- what is kept, and only if asked ---------- */
const BOX = 'resilience', save = () => { try { S.keep ? localStorage.setItem(BOX, JSON.stringify({ ans: S.ans, pc: S.example ? null : S.home.postcode })) : localStorage.removeItem(BOX); } catch { /* storage is switched off */ } };
const tidy = o => { // anything read back from the device is checked, because other pages on this site could have written it
  const a = { ...FIRST, have: [] }; if (!o || typeof o !== 'object') return a;
  for (const k in FIRST) if (typeof FIRST[k] === 'boolean' && typeof o[k] === 'boolean') a[k] = o[k];
  for (const [k, lo, hi] of [['people', 1, 12], ['litres', 0, 400], ['meals', 0, 14], ['far', 1, 60]]) if (Number.isFinite(o[k])) a[k] = Math.min(hi, Math.max(lo, Math.round(o[k])));
  if (['gas', 'electric', 'oil', 'stove'].includes(o.heat)) a.heat = o.heat;
  if (Array.isArray(o.have)) a.have = KIT.map(k => k.id).filter(i => o.have.includes(i)); return a;
};

/* ---------- who looks after what ---------- */
const DNO = [null, ['SSEN', 'https://www.ssen.co.uk/power-cuts-emergencies/'], ['SP Energy Networks', 'https://www.spenergynetworks.co.uk/pages/power_cuts.aspx'], ['Electricity North West', 'https://www.enwl.co.uk/power-cuts/'], ['Northern Powergrid', 'https://www.northernpowergrid.com/power-cuts'], ['Northern Powergrid', 'https://www.northernpowergrid.com/power-cuts'], ['SP Energy Networks', 'https://www.spenergynetworks.co.uk/pages/power_cuts.aspx'],
  ...Array(3).fill(['National Grid', 'https://powercuts.nationalgrid.co.uk/']), ['UK Power Networks', 'https://www.ukpowernetworks.co.uk/power-cut'], ['National Grid', 'https://powercuts.nationalgrid.co.uk/'], ['SSEN', 'https://www.ssen.co.uk/power-cuts-emergencies/'], ['UK Power Networks', 'https://www.ukpowernetworks.co.uk/power-cut'], ['UK Power Networks', 'https://www.ukpowernetworks.co.uk/power-cut']];
// A number appears only where we read it on the company's own page in December 2026. The rest get a link.
const WATER = [[/^Anglian/, 'Anglian Water', '03457 145 145', 'www.anglianwater.co.uk'], [/Cymru$/, 'Dŵr Cymru Welsh Water', '0800 052 0130', 'www.dwrcymru.com'], [/^Hafren/, 'Hafren Dyfrdwy', '0800 085 8033', 'www.hdcymru.co.uk'], [/^Northumbrian/, 'Northumbrian Water', '0345 717 1100', 'www.nwl.co.uk'], [/^Portsmouth/, 'Portsmouth Water', '023 9249 9888', 'www.portsmouthwater.co.uk'], [/^SES/, 'SES Water', '01737 772000', 'www.seswater.co.uk'],
  [/^Severn/, 'Severn Trent', '0800 783 4444', 'www.stwater.co.uk'], [/^South East/, 'South East Water', '0333 000 0002', 'www.southeastwater.co.uk'], [/^South Staff/, 'South Staffs Water', '0800 389 1011', 'www.south-staffs-water.co.uk'], [/^South West/, 'South West Water', '0344 346 2020', 'www.southwestwater.co.uk'], [/^Southern/, 'Southern Water', '0330 303 0368', 'www.southernwater.co.uk'], [/^Thames/, 'Thames Water', '0800 316 9800', 'www.thameswater.co.uk'],
  [/^United/, 'United Utilities', '0345 672 3723', 'www.unitedutilities.com'], [/^Wessex/, 'Wessex Water', '0345 600 4600', 'www.wessexwater.co.uk'], [/^Yorkshire/, 'Yorkshire Water', '0800 57 35 53', 'www.yorkshirewater.com'], [/^Affinity/, 'Affinity Water', '0345 357 2407', 'www.affinitywater.co.uk']];
const PART = { Essex: ['Essex & Suffolk Water', '0345 782 0999', 'www.eswater.co.uk'], Suffolk: ['Essex & Suffolk Water', '0345 782 0999', 'www.eswater.co.uk'], Cambridge: ['Cambridge Water', '01223 706050', 'www.cambridge-water.co.uk'], Bristol: ['Bristol Water', '0345 702 3797', 'www.bristolwater.co.uk'], Bournemouth: ['Bournemouth Water', '0344 346 2020', 'www.bournemouthwater.co.uk'] };
const waterCo = f => { const p = Object.hasOwn(PART, f.AreaServed) && PART[f.AreaServed]; if (p) return { name: p[0], call: p[1], url: 'https://' + p[2] }; const w = WATER.find(w => w[0].test(f.COMPANY)); return w ? { name: w[1], call: w[2], url: 'https://' + w[3] } : { name: String(f.COMPANY).slice(0, 60), call: 0, url: '' }; };
// Northern Ireland's census is published by council: share of homes heated by oil only and by gas only, and with no car, 2021.
const NI = { N09000001: [47, 39, 17], N09000002: [65, 15, 15], N09000003: [20, 71, 34], N09000004: [63, 12, 16], N09000005: [54, 24, 25], N09000006: [65, 2, 14], N09000007: [45, 42, 13], N09000008: [50, 32, 17], N09000009: [70, 2, 13], N09000010: [68, 9, 14], N09000011: [40, 47, 15] };
const GPNI = { N09000001: '028 2566 3500', N09000004: '028 2566 3500', N09000008: '028 2566 3500', N09000002: '028 3839 9201', N09000005: '028 7186 5195', N09000006: '028 7186 5195' }; // only councils that sit inside one out-of-hours area
const ISLES = { S12000023: 'Orkney', S12000027: 'Shetland', S12000013: 'The Western Isles', E06000046: 'The Isle of Wight', E06000053: 'The Isles of Scilly' };

/* ---------- places, on foot ---------- */
const CAT = { supermarket: 'Supermarket', convenience: 'Small shop', pharmacy: 'Pharmacy', doctors: 'GP surgery', hospital: 'Hospital with A&E', library: 'Library', hall: 'Community hall', water: 'Drinking water tap', fuel: 'Fuel station', police: 'Police station', fire: 'Fire station', ambulance: 'Ambulance station' };
const DAILY = ['supermarket', 'convenience', 'pharmacy', 'doctors', 'hall', 'library', 'fuel'];
const mins = km => km * 1.3 / 4.8 * 60; // streets are longer than straight lines by about a third, and most people walk at about 4.8 km an hour
const stroll = km => { const m = mins(km); if (m < 60) return `${m < 10 ? Math.max(1, Math.round(m)) : Math.round(m / 5) * 5}-minute`; const h = Math.round(m / 30) / 2; return `${h === 1 ? 'one' : num(h, 1)}-hour`; };
const near = km => km <= 6.5; // further than this, a walking time is no help
const trek = km => { const t = stroll(km); return near(km) ? `${/^(8|11|18)/.test(t) ? 'an' : 'a'} ${t} walk` : `about ${Math.round(km)} km away`; };
const span = km => { if (!near(km)) return `${Math.round(km)} km away`; const m = mins(km); if (m < 57) return `${m < 10 ? Math.max(1, Math.round(m)) : Math.round(m / 5) * 5} min`; const h = Math.round(m / 30) / 2; return `${num(h, 1)} hour${h === 1 ? '' : 's'}`; };
// Island hospitals count only for people on that island, because a straight line over the sea is no use to anyone
const ACROSS = { 'Western Isles Hospital': 'S12000013', 'Uist and Barra Hospital': 'S12000013', 'The Balfour': 'S12000023', 'Gilbert Bain Hospital': 'S12000027' }, dry = (h, p) => !ACROSS[p.n] || ACROSS[p.n] === h.district, wight = (h, p) => !(p.ll[0] < 50.75 && p.n.startsWith('St Mary')) || h.district === 'E06000046';
let indexed; const placesNear = async h => {
  indexed ||= get('places/index.json').catch(e => { indexed = null; throw e; }); const { cells } = await indexed, want = new Set();
  for (const a of [-.2, 0, .2]) for (const b of [-.35, 0, .35]) want.add(`${Math.floor((h.lat + a) / .25)}_${Math.floor((h.lon + b) / .5)}`);
  const got = await Promise.all([...want].filter(c => cells.includes(c)).map(c => get(`places/${c}.json`))), out = {}, all = { hospital: [await get('places/hospitals.json')] };
  for (const c of got) for (const k in c) (all[k] ||= []).push(c[k]);
  for (const k in CAT) out[k] = (all[k] || []).flat().map(([a, b, n]) => ({ n, k, ll: [a, b], km: dist(a, b) })).filter(p => k === 'hospital' ? dry(h, p) && wight(h, p) : p.km < 20).sort((x, y) => x.km - y.km).slice(0, 12);
  return out;
};

/* ---------- sun, radio ---------- */
const sun = h => { // sunrise and sunset today, from the standard approximation. Good to a few minutes
  const d = new Date(), n = Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5), g = 2 * Math.PI / 365 * (n - .5);
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g)), dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const x = Math.cos(90.833 * RAD) / (Math.cos(h.lat * RAD) * Math.cos(dec)) - Math.tan(h.lat * RAD) * Math.tan(dec); if (Math.abs(x) > 1) return null;
  const a = Math.acos(x) / RAD, at = m => clock(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + m * 6e4)); return [at(720 - 4 * (h.lon + a) - eq), at(720 - 4 * (h.lon - a) - eq)];
};
const radio = (list, h) => { // strongest first: transmitter power towards this home, less what distance takes away. Hills are not counted
  const all = list.map(([n, f, site, la, lo, p]) => { const [d, e, u] = polar(la, lo), b = ((Math.atan2(-e, -u) / RAD + 360) % 360) / 30, i = Math.floor(b) % 12; return { n: n.replace('BBC Radio Ulster/Foyle', site === 'Londonderry' ? 'BBC Radio Foyle' : 'BBC Radio Ulster'), f: f.toFixed(1), site, db: p[i] + (p[(i + 1) % 12] - p[i]) * (b - Math.floor(b)) - 20 * Math.log10(Math.max(.5, d)) - .2 * d }; }).sort((x, y) => y.db - x.db);
  const n = nation(h), home = { W: /Wales$|Cymru$/, S: /Scotland$/, N: /Ulster|Foyle/, E: /^(?!.*(Wales|Cymru|Scotland|Gaidheal|Ulster|Foyle|Radio [24]$))/ }[n], loc = all.filter(t => home.test(t.n)), top = loc[0] && loc.filter((t, i) => loc.findIndex(u => u.n === t.n) === i && t.db > loc[0].db - 8).slice(0, 2);
  if (n === 'W') top?.sort((a, b) => a.n.endsWith('Cymru') - b.n.endsWith('Cymru'));
  return { r4: all.find(t => t.n === 'BBC Radio 4'), r2: all.find(t => t.n === 'BBC Radio 2'), local: top || [] };
};

/* ---------- live data ---------- */
const AG = 'https://services-eu1.arcgis.com/', point = (h, more = '') => `query?geometry=${h.lon.toFixed(3)},${h.lat.toFixed(3)}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects${more}&returnGeometry=false&f=json`;
const short = x => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, 110);
const load = h => {
  const set = (k, v) => { if (S.home === h) { S.live[k] = v; render(true); } }, put = async (k, f) => { try { set(k, await f()); } catch { set(k, null); } }, n = nation(h), feats = async u => { const r = await get(u); if (!Array.isArray(r.features)) throw Error('Unexpected reply'); return r.features; };
  put('places', () => placesNear(h)); put('radio', async () => radio(await get('radio.json'), h));
  put('low', async () => Math.round(real((await get(`https://api.open-meteo.com/v1/forecast?latitude=${h.lat.toFixed(2)}&longitude=${h.lon.toFixed(2)}&daily=temperature_2m_min&forecast_days=2&timezone=Europe%2FLondon`)).daily.temperature_2m_min[1])));
  put('dno', async () => n === 'N' ? ['NIE Networks', 'https://powercheck.nienetworks.co.uk/'] : DNO[real((await get('https://api.carbonintensity.org.uk/regional/postcode/' + h.outcode)).data[0].regionid)] || null);
  put('water', async () => n === 'S' ? { name: 'Scottish Water', call: '0800 077 8778', url: 'https://www.scottishwater.co.uk/' } : n === 'N' ? { name: 'NI Water', call: '0345 744 0088', url: 'https://www.niwater.com/' } : waterCo((await feats(AG + 'XxS6FebPX29TRGDJ/arcgis/rest/services/UC2/FeatureServer/0/' + point(h, '&outFields=AreaServed,COMPANY,CoType'))).map(f => f.attributes).sort((a, b) => /^small/.test(b.CoType) - /^small/.test(a.CoType))[0]));
  put('lrf', async () => { if (n === 'S' || n === 'N') return null; const k = (await feats('https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/Local_Resilience_Forums_December_2020_Boundaries_EW_BUC_V2/FeatureServer/0/' + point(h, '&outFields=LRF20CD,LRF20NM')))[0].attributes.LRF20NM; return Object.hasOwn(FORUMS, k) ? FORUMS[k] : null; });
  put('flood', async () => {
    if (n === 'N') return null;
    if (n === 'E') { const q = `lat=${h.lat.toFixed(3)}&long=${h.lon.toFixed(3)}`, B = 'https://environment.data.gov.uk/flood-monitoring/id/';
      const twice = u => get(u, 20000).catch(() => get(u, 25000)), [a, f] = await Promise.all([twice(B + `floodAreas?${q}&dist=2&_limit=60`), twice(B + `floods?${q}&dist=5`)]);
      return { areas: [...new Set(a.items.filter(i => /^\d{3}FW/.test(i.fwdCode || i.notation)).map(i => short(i.label)))], now: f.items.filter(i => i.severityLevel < 4).map(i => ({ t: short(i.description), s: short(i.severity) })).slice(0, 4) }; }
    if (n === 'W') return { areas: [...new Set((await feats(`https://datamap.gov.wales/geoserver/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=inspire-nrw:NRW_FLOOD_WARNING&count=12&outputFormat=application/json&cql_filter=${encodeURIComponent(`DWITHIN(geom,SRID=4326;POINT(${h.lon.toFixed(3)} ${h.lat.toFixed(3)}),1000,meters)`)}&propertyName=fwa_name`)).map(f => short(f.properties.fwa_name)))] };
    return { areas: [...new Set((await feats(AG + 'jj6fR2HO7enbrICO/arcgis/rest/services/Flood_Warning_Areas_(public)_view/FeatureServer/0/' + point(h, '&distance=1000&units=esriSRUnit_Meter&outFields=fwa_name'))).map(f => short(f.attributes.fwa_name)))] }; });
  put('homes', async () => { // how the homes around here are heated, and how many have no car
    if (n === 'N') { const r = Object.hasOwn(NI, h.district) && NI[h.district]; return r ? { where: 'the council area', oil: r[0], gas: r[1], nocar: r[2] } : null; }
    if (n === 'S') { const U = AG + 'IdpjXOaMRc4aSPjH/arcgis/rest/services/', ask = (l, d) => feats(`${U}${l}/FeatureServer/0/` + point(h, `&distance=${d}&units=esriSRUnit_Meter&outFields=*`)); let heat = [], d = 400; while (!heat.length && d < 7000) { heat = await ask('UV407_Central_Heating', d); if (!heat.length) d *= 4; } if (!heat.length) return null; const cars = await ask('UV405_Car_or_Van_Availability', d);
      const sum = (a, k) => a.reduce((t, f) => t + real(f.attributes[k]), 0), p = (a, k) => 100 * sum(a, k) / sum(a, 'All_occupied_households'); return { where: `the homes within about ${d < 1000 ? d + ' m' : num(d / 1000, 1) + ' km'}`, gas: p(heat, 'Gas_central_heating__Total'), electric: p(heat, 'Electric__including_storage_hea'), oil: p(heat, 'Oil_central_heating'), nocar: p(cars, 'Number_of_cars_or_vans_in_house') }; }
    const q = async (ds, dim) => { const o = {}; for (const x of (await get(`https://www.nomisweb.co.uk/api/v01/dataset/${ds}.data.json?geography=${safe(h.lsoa, CODE)}&measures=20100&select=${dim}_name,obs_value`)).obs) o[x[dim].description] = real(x.obs_value.value); return o; };
    const a = await q('NM_2064_1', 'c2021_heating_13'), c = await q('NM_2063_1', 'c2021_cars_5'), t = a['Total: All households'], ct = Object.entries(c).find(([k]) => /^Total/.test(k))[1], p = k => 100 * (a[k] || 0) / real(t);
    return { where: 'the streets around you', gas: p('Mains gas only'), electric: p('Electric only'), oil: p('Oil only'), nocar: 100 * Object.entries(c).find(([k]) => /^No cars/.test(k))[1] / real(ct) }; });
};

/* ---------- everything content.js needs to know ---------- */
const about = () => {
  const h = S.home, v = S.live, n = nation(h), near = {}, d = v.dno, a = S.ans; for (const k in CAT) if (v.places?.[k]?.[0]) near[k] = v.places[k][0];
  const title = p => p.n || `The nearest ${CAT[p.k].replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}`;
  const day = DAILY.filter(k => near[k] && mins(near[k].km) <= 30).length;
  return { n, near, low: v.low ?? null, sun: sun(h), flood: v.flood, island: Object.hasOwn(ISLES, h.district) ? ISLES[h.district] : '', duty: n === 'E' || n === 'W', radio4: v.radio?.r4, radio2: v.radio?.r2, tune: (v.radio?.local || []).map(r => `${r.f} FM for ${r.n}`).join(' or '), local: v.radio?.local || [],
    power: { name: d?.[0], url: d?.[1], call: n === 'N' ? '03457 643 643' : '105' }, water: v.water || { name: 'your water company', call: 0 }, walk: p => trek(p.km), far: mins(a.far * 1.609 / 1.3),
    count: day, reach: v.places ? `We looked for seven everyday places: a supermarket, a small shop, a pharmacy, a GP surgery, a hall, a library and a fuel station. ${['None is within half an hour’s walk of you, so your store cupboard and a lift matter more', 'One is within half an hour’s walk of you', ...['Two', 'Three', 'Four', 'Five', 'Six', 'All seven'].map(n => `${n} are within half an hour’s walk of you`)][day]}.` : '',
    say: (...ks) => ks.map(k => near[k]).filter(Boolean).slice(0, 3).map(p => `${title(p)} is ${trek(p.km)}.`).join(' ') };
};
const kit = L => KIT.filter(k => !k.on || k.on(S.ans, L));
const has = k => k === 'water' ? S.ans.litres >= litres(S.ans) : k === 'food' ? S.ans.meals >= DAYS : S.ans.have.includes(k);
const ready = L => { const a = kit(L); return [a.filter(k => has(k.id)).length, a.length]; };
const SIT = id => SITS.find(x => x.id === id), PAGES = ['kit', 'near', 'plan'];

/* ---------- the map ---------- */
App.geo = window.GEO; App.reach = 4.6; App.on = () => true; App.named = km => km > 4;
App.rings = [[.923, '15 min walk'], [1.85, '30 min'], [3.69, '1 hour'], [7.38, '2 hours'], [14.8, '4 hours'], [40, '40 km'], [100, '100 km']];
App.nodes = () => {
  const p = S.live.places; if (!p) return []; const s = SIT(S.thread), cats = s ? s.cats : S.thread ? DAILY : ['supermarket', 'pharmacy', 'doctors', 'hall', 'library'];
  const a = cats.filter(k => p[k][0]).map(k => ({ ll: p[k][0].ll, label: p[k][0].n || CAT[k], sub: `${p[k][0].n ? CAT[k] + ', ' : ''}${span(p[k][0].km)}`, w: 3.4, out: true }));
  return [...a, ...cats.flatMap(k => p[k].slice(1, 6).filter(x => x.km < 5).map(x => ({ ll: x.ll, dot: 1 })))];
};
App.caption = () => { const s = SIT(S.thread); return s ? `${s.short}: ${WHEN[S.step].toLowerCase()}` : S.thread === 'kit' ? 'Every item makes the light at home a little stronger.' : 'What you can reach on foot from home.'; };
App.under = () => { // the light at home grows with every item you have
  if (!S.live || !S.home) return; const [g, of] = ready(about()), r = Math.min(W, H) * (.1 + .34 * g / of), f = cx.createRadialGradient(CX, CY, 0, CX, CY, r); f.addColorStop(0, hue('home', .95)); f.addColorStop(.35, hue('home', .5)); f.addColorStop(1, hue('home', 0)); cx.fillStyle = f; cx.beginPath(); cx.arc(CX, CY, r, 0, 7); cx.fill();
};
App.placed = h => { const id = location.hash.slice(1); S.thread = SIT(id) || PAGES.includes(id) ? id : null; S.step = 0; // a new postcode keeps you on the page you were reading
  S.example = h === START; render(); load(h); save(); };
const reachFor = () => { // far enough to show the places this page is about
  const far = App.nodes().filter(n => !n.dot).map(n => dist(...n.ll)).sort((a, b) => a - b), d = far.at(-1) > 25 ? far.filter(x => x < 25).at(-1) || 4.6 : far.at(-1) || 4.6; return [1.4, 4.6, 18, 70].find(x => x >= d * 1.05) || 70; };

/* ---------- panels ---------- */
const A = (t, u) => u ? `<a href="${link(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t), tel = t => t ? `<a href="tel:${t.replace(/\s/g, '')}">${esc(t)}</a>` : '';
const chip = (k, t) => `<button type="button" data-flip="${k}" aria-pressed="${S.ans[k]}">${t}</button>`;
const pm = (k, v, lo, hi, name, by = 1) => `<span class="pm"><button type="button" id="${k}-" data-add="${k}" data-by="${-by}" aria-label="${name}: fewer" ${v <= lo ? 'disabled' : ''}>−</button><output>${v}</output><button type="button" id="${k}+" data-add="${k}" data-by="${by}" aria-label="${name}: more" ${v >= hi ? 'disabled' : ''}>+</button></span>`;
const who = () => `<section class="who"><h2>Who is at home?</h2>
  <div class="step"><span>People<small>Count everyone, babies too</small></span>${pm('people', S.ans.people, 1, 12, 'People')}</div>
  <p class="q">Tick anything that applies</p><div class="chips tick">${chip('baby', 'Baby on formula')}${chip('pets', 'Pets')}${chip('meds', 'Regular medicines')}${chip('device', 'Medical equipment')}${chip('car', 'A car')}${chip('stairs', 'Flat above ground floor')}${chip('landline', 'Rely on a landline')}</div>
  <p class="q">What heats your home?</p><div class="chips">${[['gas', 'Gas'], ['electric', 'Electric or heat pump'], ['oil', 'Oil'], ['stove', 'Stove or open fire']].map(([k, t]) => `<button type="button" data-heat="${k}" aria-pressed="${S.ans.heat === k}">${t}</button>`).join('')}</div></section>`;
const keeper = () => `<label class="keep"><input type="checkbox" id="keep" ${S.keep ? 'checked' : ''}>Keep my answers on this device</label>`;
const standout = (a, L) => { // the two or three things about this place that matter most
  const v = S.live, o = [], m = v.homes, f = v.flood;
  if (f?.now?.length) o.push(['flood', `${f.now[0].s} now in force: ${f.now[0].t}`, 'From the Environment Agency. Check its site for the latest.']);
  else if (f?.areas?.length) o.push(['flood', `There ${f.areas.length === 1 ? 'is a flood warning area' : `are ${f.areas.length} flood warning areas`} close to you`, `One is “${f.areas[0]}”`]);
  if (L.island) o.push(['transport', `${L.island} relies on ferries and flights`, 'A few days of storms can empty the shelves, so a store cupboard earns its place']);
  if (m && m.oil > 25) o.push(['power', `${Math.round(m.oil)}% of homes in ${m.where} use only oil for heating`, 'Oil boilers need electricity too']);
  else if (m && m.electric > 35) o.push(['power', `${Math.round(m.electric)}% of homes in ${m.where} use only electricity for heating`, 'No power means no heat, so warm layers matter more']);
  else if (m && m.gas > 50) o.push(['power', `${Math.round(m.gas)}% of homes in ${m.where} use only mains gas for heating`, 'Gas boilers need electricity, so a power cut turns the heating off']);
  const p = L.near.pharmacy, sh = L.near.supermarket; if (sh && mins(sh.km) > 45) o.push(['transport', `The nearest supermarket is ${trek(sh.km)}`, 'Plan for a day or two without one if the roads close']); else if (m && m.nocar > 40) o.push(['transport', `${Math.round(m.nocar)}% of households in ${m.where} have no car`, `So buses matter here. ${sh ? `The nearest supermarket is ${trek(sh.km)}` : ''}`]); else if (p) o.push(['transport', `Your nearest pharmacy is ${trek(p.km)}`, `${['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'All'][L.count]} of seven everyday places ${L.count === 1 ? 'is' : 'are'} within half an hour on foot`]);
  if (L.radio4) o.splice(3, 9, ['near', `Radio 4 should be on ${L.radio4.f} FM here`, `From the ${L.radio4.site} transmitter. Official advice would go out on it in a national power cut`]);
  return o.slice(0, 4);
};
const home = (a, L) => {
  const o = standout(a, L), [g, of] = ready(L), row = (id, t, sub) => `<li><button type="button" data-thread="${id}"><div><b>${esc(t)}</b><span>${esc(sub)}</span></div><i aria-hidden="true">→</i></button></li>`;
  return `<h1>A plan for a few days without power, water or transport</h1>
    <p class="lead">Emergencies like these are rare and usually short. Walk through one here, for your own street, and you’ll know what you would do. You probably own half of what you need already.</p>
    ${who()}
    <button type="button" class="go2" data-thread="power"><span>Try a power cut</span><i aria-hidden="true">→</i></button>
    <ul class="now"><h2>What stands out around ${esc(S.home.ward || S.home.districtName)}</h2>${o.length ? o.map(([id, t, s]) => `<li><button type="button" data-thread="${id}"><b>${esc(t)}</b><small>${esc(s)}</small></button></li>`).join('') : `<li><button type="button" data-thread="near"><b>${S.live.places === undefined ? 'Looking around you…' : 'See who and what is near you'}</b><small>Shops, pharmacies, halls and who to ring</small></button></li>`}</ul>
    <ul class="threads"><h2>Walk through a situation</h2>${SITS.map(s => row(s.id, s.q, typeof s.tease === 'function' ? s.tease(a, L) : s.tease)).join('')}<h2>Get ready</h2>${row('kit', 'What should I keep at home?', `You have ${g} of ${of} things`)}${row('near', 'Who and what is near me?', 'Who to ring, where to walk, what to tune in to')}${row('plan', 'Print my plan', 'Two or three pages for the fridge door')}</ul>
    <h2>See it from somewhere else</h2><p>Guidance, phone numbers and risks differ across the UK.</p><div class="chips">${EXAMPLES.filter(e => e[0] !== S.home.postcode).map(([p, n]) => `<button type="button" data-pc="${p}">${n}</button>`).join('')}</div>
    <h2>Where this comes from</h2><p>The government’s <a href="${BR}" target="_blank" rel="noopener">Be Ready</a> campaign, launched in October 2026, asks every home to be ready to manage for three days. ${esc({ E: 'We follow it here, and add what we could find about your area.', W: 'The Welsh Government points to the same advice, and it is available in Welsh.', S: 'Ready Scotland gives the same three days and adds a few items, which we include.', N: 'In Northern Ireland nidirect has its own list. It includes candles and matches, but we follow the UK advice that torches are safer.' }[L.n])}</p>${L.n === 'W' ? `<p>${A('Byddwch yn barod, yn Gymraeg', BR + 'cy/byddwch-yn-barod/')}</p>` : ''}${keeper()}`;
};
const stock = (a, s, st) => { // how long what you have would last
  const list = []; if (['water', 'all'].includes(s.id)) list.push(['Drinking water', Math.floor(a.litres / (3 * a.people)), 'litres', `${a.litres} litres at home`]); if (['power', 'shops', 'all', 'transport'].includes(s.id)) list.push(['Food you can eat cold', a.meals, 'meals', `${a.meals} day${a.meals === 1 ? '' : 's'} at home`]);
  if (!list.length || st === 5) return ''; const day = [0, 0, 0, 1, 2][st];
  return `<div class="stock">${list.map(([t, d, k, n]) => `<div class="step"><span><b>${t}</b><small>${d >= DAYS ? 'Covers all three days' : d ? `Lasts ${d === 1 ? 'one day' : d + ' days'}` : k === 'litres' && a.litres ? 'Less than a day for all of you' : 'None set aside yet'}</small></span>${pm(k, k === 'litres' ? a.litres : a.meals, 0, k === 'litres' ? 400 : 14, t, k === 'litres' ? 2 : 1)}</div><div class="cells" role="img" aria-label="${t}: ${Math.min(d, DAYS)} of 3 days covered">${[0, 1, 2].map(i => `<i class="${i < d ? 'full' : ''}${i === day ? ' here' : ''}"></i>`).join('')}</div><small>${n}. Each block is a day, and the outlined one is where you are.</small>`).join('')}</div>`;
};
const walker = (a, L) => `<div class="out"><label for="far">How far from home are you on a usual day?</label><output id="farout">${farText(L)}</output><input type="range" id="far" min="1" max="30" value="${a.far}"><small>At a steady pace with no long stops. Allow up to double with children or heavy bags. Staying over or sharing a lift is a good plan too.</small></div>`;
const farText = L => { const m = mins(S.ans.far * 1.609), h = m / 60; return `${S.ans.far} mile${S.ans.far === 1 ? '' : 's'}: ${h < 1 ? `about ${Math.round(m / 5) * 5} minutes on foot` : `about ${num(Math.round(h * 2) / 2, 1)} hours on foot${h > 8 ? ', so don’t try it in a day' : ''}`}`; };
const situation = (s, a, L) => {
  const steps = s.steps(a, L), i = S.step, st = steps[i], off = (st.off || '').split(' '), maybe = (st.maybe || '').split(' '), names = { ...KIT.reduce((o, k) => ({ ...o, [k.id]: k.n }), {}) }, mine = new Set(kit(L).map(k => k.id));
  return `<p class="calm">${esc(s.calm(a, L))}</p>
    <div class="when" role="group" aria-label="Move through time">${WHEN.map((w, k) => `<button type="button" data-step="${k}" ${k === i ? 'aria-current="step"' : ''} class="${k < i ? 'past' : ''}">${w}</button>`).join('')}</div>
    <p class="say" id="say">${esc(st.say)}</p>
    ${i < 5 ? `<ul class="sys">${Object.entries(SYS).filter(([k]) => k !== 'heat' || a.heat !== 'stove').map(([k, n]) => `<li class="${off.includes(k) ? 'off' : maybe.includes(k) ? 'maybe' : ''}"><b>${n}</b>${off.includes(k) ? 'Off' : maybe.includes(k) ? 'May be affected' : 'Working'}</li>`).join('')}</ul>` : ''}
    <ol class="acts">${st.act.map(x => `<li><h3>${esc(x.t)}</h3><p>${esc(x.w)}</p>${x.k && mine.has(x.k) && i < 5 ? (x.k === 'water' || x.k === 'food' ? '' : `<button type="button" class="use" data-have="${x.k}" aria-pressed="${has(x.k)}">${esc(names[x.k])}: ${has(x.k) ? 'you have this' : 'tap if you have this'}</button>`) : ''}${x.walk ? `<div class="walk">${walker(a, L)}</div>` : ''}</li>`).join('')}</ol>
    ${stock(a, s, i)}
    ${i < 5 ? `<button type="button" class="go2" data-step="${i + 1}"><span>${WHEN[i + 1]}</span><i aria-hidden="true">→</i></button>` : '<button type="button" class="go2" data-thread="kit"><span>See what to keep at home</span><i aria-hidden="true">→</i></button>'}
    ${s.more ? extra(s.more) : ''}
    ${sources('This is a made-up example of how a few days could go. A real one will differ, so follow the emergency services and local radio first. “May be affected” means the official guidance says it can happen, not that it will. Walking times are our estimates from straight-line distance.', [...s.src, ...(s.also?.(a, L) || []), ...(L.n === 'S' ? ['scot'] : L.n === 'N' ? ['ni'] : [])].map(k => SRC[k]))}`;
};
const extra = m => `<details id="more"><summary>${esc(m.t)}</summary><p>${esc(m.lead)}</p><dl class="ways">${m.rows.map(([n, good, but]) => `<div><dt>${esc(n)}</dt><dd>${esc(good)}</dd><dd>${esc(but)}</dd></div>`).join('')}</dl><p>${esc(m.note)}</p></details>`;
const kitPage = (a, L) => {
  const list = kit(L), [g, of] = ready(L), groups = [...new Set(list.map(k => k.g))];
  return `<div class="lamp"><b>${g}/${of}</b><p>${g === of ? 'That is everything. Check it again in six months.' : g ? 'Each thing you tick makes the light on the map stronger.' : 'Start with what you own. Look in the camping box and the kitchen drawer.'}</p></div>
    <p>This covers three days, which is the official target. Build it up slowly: add one or two things to a normal shop.</p>
    ${groups.map(gr => `<h2>${gr}</h2><ul class="kit">${list.filter(k => k.g === gr).map(k => {
      const w = k.id === 'water', f = k.id === 'food';
      return `<li>${w || f ? `<div class="step"><span><b>${k.n}</b><small>${w ? 'Litres at home now' : 'Days of it at home now'}</small></span>${w ? pm('litres', a.litres, 0, 400, 'Litres of water', 2) : pm('meals', a.meals, 0, 14, 'Days of food')}</div><p>${has(k.id) ? '<b>You have enough.</b> ' : ''}${esc(k.q(a, L))}</p>` : `<label><input type="checkbox" id="k-${k.id}" data-kit="${k.id}" ${has(k.id) ? 'checked' : ''}><span>${esc(k.n)}</span></label><p>${esc(k.q(a, L))}</p>`}<p>${esc(k.why(a, L))}</p></li>`; }).join('')}</ul>`).join('')}
    ${keeper()}
    <button type="button" class="go2" data-thread="plan"><span>Put it all on paper</span><i aria-hidden="true">→</i></button>
    ${sources('The list follows the government’s checklist. Three litres of water a day is for drinking, so more is useful for cooking and washing. The bin bags come from the Chief Medical Officers’ advice for a national power cut. Quantities are the official ones multiplied by your household. The notes on what to choose are ours.', ['list', 'power', 'water', 'cmo', L.n === 'S' ? 'scot' : L.n === 'N' ? 'ni' : L.n === 'W' ? 'wales' : 'travel'].map(k => SRC[k]))}`;
};
const helpers = (a, L) => { // who to ring, by nation. [what, number, note, link]
  const n = L.n, w = L.water, o = [['Danger to life', '999', 'Free from any phone, on any network'], n === 'N' ? ['Medical advice', GPNI[S.home.district] || '', GPNI[S.home.district] ? 'GP out of hours for your area' : 'Ring your GP. Out-of-hours numbers are listed by area', 'https://www.nidirect.gov.uk/articles/gp-out-hours-service'] : ['Medical advice', '111', n === 'S' ? 'NHS 24' : n === 'W' ? 'NHS 111 Wales' : 'NHS 111'],
    ['Power cut', L.power.call, L.power.name || 'Your local network', L.power.url], ['Smell gas', n === 'N' ? '0800 002 001' : '0800 111 999', 'Open windows, turn the gas off at the meter, go outside to ring'], ['No water', w.call || '', w.call ? w.name : `${w.name}. Copy the number from your bill`, w.url],
    ['Flooding', n === 'N' ? '0300 2000 100' : '0345 988 1188', n === 'N' ? 'Flooding Incident Line' : 'Floodline'], ['Police, not urgent', '101', '']];
  if (n === 'S') o.push(['Roads', '0800 028 1414', 'Traffic Scotland']); if (n === 'N') o.push(['Housing Executive repairs', '03448 920 901', 'For its tenants']); return o;
};
const dial = (a, L) => `<ul class="near">${helpers(a, L).map(([t, p, s, u]) => `<li><span><b>${esc(t)}</b><small>${s && u ? A(s, u) : esc(s)}</small></span><span class="m">${tel(p)}</span></li>`).join('')}</ul>`;
const CHECK = { E: ['Check long-term flood risk', 'https://check-long-term-flood-risk.service.gov.uk/postcode'], W: ['Check your flood risk', 'https://naturalresources.wales/flooding/check-your-flood-risk-by-postcode/?lang=en'], S: ['Check your flood risk', 'https://www.sepa.org.uk/flooding/check-your-long-term-flood-risk/'], N: ['Check your flood risk', 'https://www.nidirect.gov.uk/articles/check-risk-flooding-your-area'] };
const nearPage = (a, L) => {
  const v = S.live, f = v.flood, m = v.homes, c = CHECK[L.n], t = v.lrf;
  return `<p class="lead">${esc(L.reach || 'Looking around you…')}</p>
    ${v.places ? [['Everyday', [...DAILY, 'water']], ['In an emergency', ['hospital', 'police', 'fire', 'ambulance']]].map(([t, ks]) => `<h2>${t}</h2><ul class="near">${ks.map(k => { const p = L.near[k]; return p ? `<li><span><b>${esc(p.n || CAT[k])}</b><small>${p.n ? CAT[k] : 'Not named on our map'}</small></span><span class="m">${span(p.km)}${near(p.km) ? `<small>${way(p.km)}</small>` : ''}</span></li>` : `<li><span><b>${CAT[k]}</b><small>None marked on our map within 20 km</small></span></li>`; }).join('')}</ul>`).join('') + `<p class="note">Times are for walking at a steady pace. ${tag('estimate')} Distances are in a straight line, so water or hills can make the real trip much longer. Any of these could be closed in an emergency, so ring or check the radio first.</p>` : v.places === null ? '<p>The list of places isn’t loading. Reload the page to try again.</p>' : ''}
    <h2>Who to ring</h2>${dial(a, L)}
    <h2>What to tune in to</h2>${L.radio4 ? `<ul class="near">${[L.radio4, L.radio2, ...L.local].map(r => `<li><span><b>${esc(r.n)}</b><small>From ${esc(r.site)}</small></span><span class="m">${r.f} FM</span></li>`).join('')}</ul><p class="note">The likeliest strongest signals, from transmitter power and distance. ${tag('estimate')} Hills can change it, so try them now and write down what works.</p>` : '<p>The radio list isn’t loading.</p>'}
    <h2>Extra help, before you need it</h2><p>${L.n === 'N' ? `NIE Networks and NI Water each keep a ${A('care register', 'https://www.nidirect.gov.uk/articles/care-registers')} for people who depend on power or water for their health.` : `The ${A('Priority Services Register', L.n === 'S' ? 'https://psrscotland.com/' : 'https://www.thepsr.co.uk/')} is free. It is for anyone who may need support in a power or water cut, such as older people, disabled people and homes with children under five. It can mean priority updates and bottled water brought to your door.`}</p>
    <h2>Flooding</h2>${f?.now?.length ? `<ul class="facts">${f.now.map(x => `<li><b>${esc(x.s)}</b>: ${esc(x.t)}</li>`).join('')}</ul>` : ''}${f?.areas?.length ? `<p>Warning areas close to you:</p><ul class="facts">${f.areas.slice(0, 6).map(x => `<li>${esc(x)}</li>`).join('')}</ul>${f.areas.length > 6 ? `<p class="note">And ${f.areas.length - 6} more.</p>` : ''}` : f ? '<p>We found no river or sea flood warning areas close to you. Heavy rain can still flood streets anywhere.</p>' : `<p>${L.n === 'N' ? 'Northern Ireland’s flood maps are on nidirect.' : 'Flood data isn’t loading.'}</p>`}<p>${A(c[0], c[1])}${L.n === 'N' ? '' : ` or ${A('sign up for warnings', L.n === 'S' ? 'https://floodline.sepa.org.uk/' : 'https://www.gov.uk/get-flood-warnings')}`}</p>
    ${m ? `<h2>Homes like yours</h2>${bars([{ l: 'Heated by mains gas', v: m.gas, hot: a.heat === 'gas' }, ...(m.electric === undefined ? [] : [{ l: 'Heated by electricity only', v: m.electric, hot: a.heat === 'electric' }]), { l: 'Heated by oil', v: m.oil, hot: a.heat === 'oil' }, { l: 'No car or van', v: m.nocar, hot: !a.car }], x => Math.round(x) + '%', 100)}<p class="note">Share of households in ${esc(m.where)}. ${tag('measured')} ${L.n === 'S' ? 'Census 2022.' : 'Census 2021.'} Your own answers are in orange.</p>` : ''}
    <h2>Who plans for this here</h2><p>${t ? `Police, fire, councils, the NHS and utilities plan together as the ${esc(t[0])} resilience forum. ${A('See the risks it plans for', t[1])}.` : L.n === 'S' ? `Scotland plans through three Regional Resilience Partnerships. ${A('Ready Scotland', 'https://ready.scot/')} explains how.` : L.n === 'N' ? `Northern Ireland plans through three Emergency Preparedness Groups. ${A('Read how it works', 'https://www.executiveoffice-ni.gov.uk/articles/civil-contingencies')}.` : `Every area has a local resilience forum. ${A('Find yours', 'https://www.gov.uk/guidance/local-resilience-forums-contact-details')}.`}</p>
    <p>If people have to leave home, the council chooses a rest centre on the day to suit what has happened. Halls on this map are possible places, not promised ones.</p>
    ${sources('Places come from OpenStreetMap, which volunteers keep up to date, so some will be missing or out of date. We saved it in December 2026. We corrected the list of A&E departments by hand, and some close overnight. Flood warning areas in England are those centred within 2 km of you, and in Wales and Scotland those within 1 km. Northern Ireland’s census figures are for the whole council area.', [['OpenStreetMap', 'https://www.openstreetmap.org/'], ['Ofcom: transmitter parameters', 'https://www.ofcom.org.uk/tv-radio-and-on-demand/coverage-and-transmitters/radio-tech-parameters/'], ['GOV.UK: local resilience forums', 'https://www.gov.uk/guidance/local-resilience-forums-contact-details'], ['Environment Agency: flood monitoring', 'https://environment.data.gov.uk/flood-monitoring/doc/reference'], ['Nomis: Census 2021', 'https://www.nomisweb.co.uk/sources/census_2021']])}`;
};
const planPage = (a, L) => {
  const blank = (...t) => `<dl>${t.map(x => `<div><dt>${x}</dt><dd class="blank"></dd></div>`).join('')}</dl>`, six = new Date(Date.now() + 182 * 864e5).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  return `<p class="lead no-print">Print this, fill in the gaps by hand and put it where everyone can find it. We don’t ask for names or numbers, so nothing personal leaves your kitchen.</p>
    <button type="button" class="go2 no-print" data-print><span>Print or save as PDF</span><i aria-hidden="true">→</i></button>
    <div class="sheet"><p class="only-print">For ${esc(S.home.postcode)}. Made at tobyhs.com/resilience on ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
    <section><h2>If something happens outside</h2><p>Go in, stay in, tune in. If the danger is inside, get out, stay out and ring 999.</p></section>
    <section><h2>Who to ring</h2><dl>${helpers(a, L).map(([t, p, s]) => `<div><dt>${esc(t)}</dt><dd>${p ? esc(p) : ''}${s ? ` <small>${esc(s)}</small>` : ''}</dd></div>`).join('')}</dl><p class="note">If 999 won’t connect, go to: ${esc(['police', 'fire', 'ambulance', 'hospital'].map(k => L.near[k]).filter(Boolean).slice(0, 4).map(p => `${p.n || CAT[p.k]} (${span(p.km)}${near(p.km) ? ' walk' : ''})`).join('; ') || 'the nearest police, fire or ambulance station, or hospital')}.</p></section>
    ${L.radio4 ? `<section><h2>Radio</h2><dl>${[...L.local, L.radio4, L.radio2].map(r => `<div><dt>${esc(r.n)}</dt><dd>${r.f} FM</dd></div>`).join('')}</dl></section>` : ''}
    <section><h2>Our people</h2>${blank('We meet at', 'If we can’t get there, we meet at', 'Someone outside the area who passes on messages', 'Neighbour we check on', 'Neighbour who checks on us', ...(a.people > 2 || a.baby ? ['Who else can collect the children'] : []), 'GP surgery', 'Insurance company and policy number')}</section>
    <section><h2>How to turn things off</h2>${blank('Water stopcock is', 'Gas valve is', 'Electricity switch is', ...(a.stairs ? ['Building manager’s number'] : []))}<p class="note">Never turn the gas back on yourself. A qualified engineer has to do it.</p></section>
    ${a.meds || a.device || a.baby ? `<section><h2>Health</h2>${blank(...(a.meds ? ['Medicines and doses', '', ''] : []), ...(a.device ? ['Equipment, and who to ring about it', 'How long its battery lasts'] : []), ...(a.baby ? ['Formula brand and stage'] : []))}</section>` : ''}
    <section><h2>What we keep at home</h2><p>For ${s(a.people, 'person').replace('persons', 'people')} for three days.</p><ul class="box">${kit(L).map(k => `<li class="${has(k.id) ? 'got' : ''}">${esc(k.n)}${k.id === 'water' ? `: ${litres(a)} litres` : k.id === 'food' ? `: ${DAYS} days for each person` : ''}</li>`).join('')}</ul></section>
    <section><h2>What to do first</h2><dl>${['power', 'water', 'phones', 'transport', 'flood'].map(id => { const t = SIT(id); return `<div><dt>${t.short}</dt><dd>${esc(t.steps(a, L)[0].act.slice(0, 3).filter(x => !x.walk).map(x => x.t).join('. '))}.</dd></div>`; }).join('')}</dl></section>
    <p>Check this again in ${six}: dates on tins and water, medicines, batteries and phone numbers.</p></div>${keeper()}`;
};
const TITLES = { kit: 'What should I keep at home?', near: 'Who and what is near me?', plan: 'Our plan' };
const NEXT = { power: 'water', water: 'phones', phones: 'transport', transport: 'shops', shops: 'flood', flood: 'all', all: 'near', near: 'kit', kit: 'power', plan: 'near' };
const render = keep => {
  if (!S.home) return; const p = $('#panel'), L = about(), a = S.ans, t = S.thread, sit = SIT(t), sc = $('#side').scrollTop, act = document.activeElement?.id, open = keep ? [...p.querySelectorAll('details')].map(d => d.open) : [], left = p.querySelector('.when')?.scrollLeft;
  const nx = NEXT[t], body = sit ? situation(sit, a, L) : t === 'kit' ? kitPage(a, L) : t === 'near' ? nearPage(a, L) : t === 'plan' ? planPage(a, L) : home(a, L);
  p.innerHTML = t ? `<button type="button" class="back" data-back>← Everything</button><h1>${esc(sit ? sit.q : TITLES[t])}</h1>${body}<div class="next"><h2>Next</h2><button type="button" data-thread="${nx}"><span>${esc(SIT(nx)?.q || TITLES[nx])}</span><i aria-hidden="true">→</i></button></div>` : body;
  p.querySelectorAll('[data-w]').forEach(u => u.style.setProperty('--w', u.dataset.w + '%'));
  p.querySelectorAll('details').forEach((d, i) => { if (open[i]) d.open = true; });
  if (keep) { $('#side').scrollTop = sc; if (act && document.getElementById(act)) document.getElementById(act).focus({ preventScroll: true }); }
  const w = p.querySelector('.when'), c = w?.querySelector('[aria-current]'); if (c) w.scrollLeft = keep && left !== undefined ? left : Math.max(0, c.offsetLeft - w.offsetLeft - 60);
  S.nightTo = sit?.night && sit.steps(a, L)[S.step].dark ? 1 : sit?.night && S.step < 5 ? .2 : sit?.steps(a, L)[S.step].dark ? .75 : 0;
  cv.setAttribute('aria-label', `A map centred on ${S.home.postcode}. Lines run to ${App.nodes().filter(n => !n.dot).map(n => `${n.label}, ${n.sub}`).join('; ') || 'nothing yet'}.`);
  caption(); if (!keep || !S.sized) { setReach(reachFor()); S.sized = !!S.live.places; } wake();
};
const follow = (id, push = true) => {
  S.thread = SIT(id) || PAGES.includes(id) ? id : null; S.step = 0; render(); document.title = S.thread ? `${SIT(id)?.short || TITLES[id]} · Resilience` : 'Resilience'; up();
  if (push) { history.pushState(null, '', S.thread ? '#' + id : location.pathname + location.search); $('#panel').focus({ preventScroll: true }); }
};
const up = () => { $('#side').scrollTop = 0; if (innerWidth <= 860 && scrollY > 10) scrollTo({ top: 0 }); };
addEventListener('popstate', () => follow(location.hash.slice(1), false));
const flip = k => { const h = S.ans.have; S.ans.have = h.includes(k) ? h.filter(x => x !== k) : [...h, k]; };
$('#panel').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, a = S.ans;
  if (d.pc) { up(); return go(d.pc); } if (d.thread) return follow(d.thread); if ('back' in d) return follow(null); if ('print' in d) return print();
  if (d.step) { S.step = +d.step; render(true); const w = $('.when'), c = w.querySelector('[aria-current]'); w.scrollLeft = Math.max(0, c.offsetLeft - w.offsetLeft - 60); if (b.classList.contains('go2')) { $('.when').scrollIntoView({ block: 'start' }); if (innerWidth <= 860) scrollBy(0, -innerHeight * .36); c.focus({ preventScroll: true }); } return; }
  if (d.flip) a[d.flip] = !a[d.flip]; else if (d.heat) a.heat = d.heat; else if (d.have) flip(d.have); else if (d.add) Object.assign(a, tidy({ ...a, [d.add]: a[d.add] + +d.by })); else return;
  const at = [...$$('#panel button')].indexOf(b); save(); render(true); if (!b.id) $$('#panel button')[at]?.focus({ preventScroll: true });
});
$('#panel').addEventListener('change', e => { const t = e.target; if (t.dataset.kit) flip(t.dataset.kit); else if (t.id === 'keep') S.keep = t.checked; else if (t.id !== 'far') return; save(); render(true); });
$('#panel').addEventListener('input', e => { if (e.target.id === 'far') { S.ans.far = +e.target.value; $('#farout').textContent = farText(); } });
$('#forget').onclick = () => { S.ans = { ...FIRST, have: [] }; S.keep = false; save(); render(true); $('#pcmsg').textContent = 'Your answers are gone.'; };

/* ---------- start ---------- */
let was; try { was = JSON.parse(localStorage.getItem(BOX)); } catch { /* nothing kept, or storage is off */ }
if (was) { S.ans = tidy(was.ans); S.keep = true; }
place(START); if (location.hash) follow(location.hash.slice(1), false);
const mine = typeof was?.pc === 'string' && /^[A-Z\d]{2,4} \d[A-Z]{2}$/.test(was.pc) && was.pc; if (mine) go(mine).then(() => location.hash && follow(location.hash.slice(1), false)); else $('#pcmsg').textContent = 'This is an example, Hebden Bridge. Type your own postcode above.';
if (Date.now() > new Date('2027-06-01')) $('#unofficial').textContent = 'Unofficial, and last checked in December 2026. Look at the official sites for changes. In danger now? Ring 999.';
document.fonts?.ready.then(wake);
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__pv = { S, go, follow, SITS, KIT, about, App, namesOff: () => PLACES.filter(p => p.p && Math.abs(p.p[0] - dist(...p.ll)) > 1).map(p => p.n) };
}
