/**
 * ARCHIVE-0 / Mode 1: Arctic survival.
 * Story: 1897 balloon and sled expedition journal (10 scenes, 5 endings).
 * Procedural: daily-seed shift and endless patrol crisis generator.
 * Persistence: localStorage (endings, documents, coordinate clues, best scores).
 */
const KEY = 'archive0_arctic_v1';
const fmt = (v, d = 1) => v.toFixed(d).replace('.', ',');
const sgn = (v, d = 1) => (v < 0 ? '−' : '+') + fmt(Math.abs(v), d);

const ENDINGS = {
  freeze: ['Donma', 'Çekirdek ısın kritik eşiğin altına indi. Son kayıt, yazıldığı sayfada donup kaldı. Ekip seni kızağın yanında buldu, ama yürümeye artık güçleri yoktu.'],
  starve: ['Açlık', 'Erzak tükendi. Son günlerde yemek yerine yalnızca sessizlik paylaşıldı. Defterin son satırı yarım kaldı.'],
  mutiny: ['İsyan', 'Moral eşiğin altına düştü. Brandt kızakları kuzeye çevirdi ve komutayı yitirdin. Ekip bölündü, günlük seninle kaldı.'],
  rescue: ['Kurtarılış', 'Fişek gri gökte uzun bir çizgi çekti. Bir balina avcısı gemisi ışığı gördü ve ekibi aldı. Günlük, ilk limanda kopyalandı.'],
  island: ['Beyaz Ada', 'Kıyıdaki taş yığınının altına gömdüğün defter, yıllar sonra bir avcı ekibi tarafından bulunacak. İçindeki son tarih, ekibin ne kadar yaklaştığını gösteriyor.'],
};

const DOCS = {
  doc_engineer: ['Mühendisin notu', 'Halvorsen: "Zarf kendiliğinden yırtılmadı. Gaz valfi dışarıdan açılmıştı. Bunu henüz kimseye söylemedim."'],
  doc_logbook: ['Donmuş seyir defteri', 'Önceki ekibin kaydı: "Depo 79°40′K, 14°D. Sancakta büyük kaya. Fişekleri son güne sakla."'],
  doc_brandt: ['Brandt’ın mektubu', 'Brandt’ın cebindeki mektup: "Dönersem o ağaçlı yolu yeniden yürüyeceğim. Kimse bana kutupta neden olduğumu sormasın."'],
  doc_whaler: ['Telgraf taslağı', '"Eos ekibi sağ. Konum 80°12′K. Güneybatı buz kenarı. Işık görürseniz yanıt verin."'],
};

/* ---------- Story (10 scenes) ---------- */
const FLARE = 'İşaret Fişeği', SEXT = 'Kırık Sekstant', LOG = 'Donmuş Seyir Defteri';
const SC = {
  s1: { day: 1, title: 'Buzun üzerinde ilk gece', wind: 0.35,
    text: 'Eos balonu 83°K yakınlarında buza indi. Zarf yırtık, gondol yan yatmış. Dört kişisiniz: sen, mühendis Halvorsen, hekim Reuter ve fotoğrafçı Brandt. Sıcaklık eksi otuz bir.',
    choices: [
      { t: 'Gondolu boşalt, kızağa ne varsa yükle', fx: { fuel: -4, food: 1.5, morale: 2, temp: -0.5, days: 1 }, next: 's2' },
      { t: 'Zarfı keserek çadır yap, geceyi bekle', fx: { fuel: -6, morale: 4, temp: 0.3, days: 1 }, next: 's2' },
      { t: 'Önceki günlükte kayıtlı koordinata doğru yürü', req: 'clue:coord', fx: { food: -1.5, fuel: -5, morale: 3, days: 2 }, next: 's5', sfx: 'tension' },
    ] },
  s2: { day: 2, title: 'Gondol enkazı', wind: 0.4,
    text: 'Bagaj bölmesi yarı gömülü. Eksi otuz derecede metale çıplak elle dokunmak cilt kaybettirir. Hepsini çıkaracak zaman yok.',
    choices: [
      { t: 'Fişek kutusunu çıkar', give: FLARE, fx: { temp: -0.6, days: 0.5 }, next: 's3' },
      { t: 'Kırık sekstantı ve aletleri kurtar', give: SEXT, doc: 'doc_engineer', fx: { temp: -0.6, morale: 1, days: 0.5 }, next: 's3' },
      { t: 'İkisini de al, geceyi uzat', give: FLARE, give2: SEXT, doc: 'doc_engineer', fx: { temp: -1.9, fuel: -6, morale: -3, days: 1 }, next: 's3' },
    ] },
  s3: { day: 3, title: 'Siyah yarık', wind: 0.45,
    text: 'Önünüzde açık suyun siyah şeridi uzanıyor. Buz her yeri çatırdatıyor. Reuter yarığın daralan bir yerini göstermek istiyor ama gözle bulmak zor.',
    choices: [
      { t: 'Kızakları hızla karşıya sür', fx: { temp: -1.4, morale: 2, food: -0.3, days: 0.5 }, next: 's4', sfx: 'tension' },
      { t: 'Batıya dolan, yarığı çevir', fx: { food: -2, fuel: -5, temp: -0.5, days: 2 }, next: 's4' },
      { t: 'Yıldız ölçümüyle en dar noktayı bul', req: 'item:' + SEXT, clue: 'coord', fx: { food: -0.5, morale: 3, temp: -0.4, days: 1 }, next: 's4' },
    ] },
  s4: { day: 5, title: 'Kutup fırtınası', wind: 0.95, sfx: 'storm',
    text: 'Rüzgâr çadırı yerinden söküyor. Halvorsen ocağı açık tutmak istiyor; Reuter yakıtın bitmesinden korkuyor. Karar senin.',
    choices: [
      { t: 'Ocağı yak, çadırda bekle', fx: { fuel: -14, temp: 0.4, morale: -2, food: -1, days: 2 }, next: 's5' },
      { t: 'Kızak altına siper kur, yakıtı koru', fx: { fuel: -4, temp: -1.8, morale: -5, food: -1, days: 2 }, next: 's5' },
    ] },
  s5: { day: 7, title: 'Gömülü depo', wind: 0.3,
    text: 'Kar altından bir bez köşesi çıkıyor: önceki bir ekibin bıraktığı depo. Kutuların üstünde buz tabakası var.',
    choices: [
      { t: 'Depoyu kaz, her şeyi çıkar', give: LOG, doc: 'doc_logbook', clue: 'coord', fx: { food: 3, fuel: 10, morale: 4, temp: -1, days: 1 }, next: 's6' },
      { t: 'Yalnızca erzakı al, yürümeye devam et', fx: { food: 3, temp: -0.3, days: 0.5 }, next: 's6' },
    ] },
  s6: { day: 9, title: 'Brandt’ın kararı', wind: 0.35,
    text: 'Brandt yürümeyi reddediyor: "Her gün aynı beyazlık. Neye doğru gidiyoruz?" Halvorsen ona sert yanıt veriyor. Kamp ikiye bölünmek üzere.',
    choices: [
      { t: 'Dinlenme günü ver', fx: { food: -1, fuel: -3, morale: 9, temp: 0.3, days: 1 }, next: 's7' },
      { t: 'Yürüyüşe zorla', fx: { morale: -12, food: -0.4, days: 0.5 }, next: 's7', sfx: 'tension' },
      { t: 'Önceki ekibin son sayfasını yüksek sesle oku', req: 'item:' + LOG, doc: 'doc_brandt', fx: { morale: 12, food: -0.3, days: 0.5 }, next: 's7' },
    ] },
  s7: { day: 11, title: 'Kamp yanında ayı', wind: 0.3,
    text: 'Gece kızakların yanında ağır ayak sesleri. Beyaz bir ayı erzak kutusunu koklıyor. Köpekler susmuş.',
    choices: [
      { t: 'Avla', fx: { food: 4, morale: 3, temp: -1.2, fuel: -2, days: 1 }, next: 's8', sfx: 'tension' },
      { t: 'Gürültüyle kov, erzakı kurtar', fx: { morale: -3, temp: -0.4, days: 0.5 }, next: 's8' },
      { t: 'Fişek at, ayıyı uzaklaştır', req: 'item:' + FLARE, use: FLARE, fx: { morale: 2, food: -0.2, days: 0.5 }, next: 's8', sfx: 'crackle' },
    ] },
  s8: { day: 13, title: 'Kavşak', wind: 0.4,
    text: 'Doğuda iki günlük mesafede alçak bir kıyı çizgisi görünüyor. Güneybatıda ise balina avcılarının geçtiği söylenen buz kenarı var. Yanlış yönde tek bir gün bile pahalıya patlar.',
    choices: [
      { t: 'Doğuya: kıyıya yönel', fx: { food: -2, fuel: -8, temp: -1, days: 2 }, next: 's9i' },
      { t: 'Güneybatıya: buz kenarına yönel', fx: { food: -2.5, fuel: -6, temp: -1, days: 2.5 }, next: 's9r' },
      { t: 'Koordinat ve sekstantla tam rotayı hesapla', req: ['item:' + SEXT, 'clue:coord'], doc: 'doc_whaler', fx: { food: -1.5, fuel: -4, temp: -0.6, morale: 4, days: 1.5 }, next: 's9r' },
    ] },
  s9r: { day: 15, title: 'Buz kenarı', wind: 0.5,
    text: 'Gri ufukta ince bir duman izi var. Gemi çok uzakta ve saatler içinde dönebilir.',
    choices: [
      { t: 'Fişeği ateşle', req: 'item:' + FLARE, end: 'rescue', fx: { days: 0.2 }, sfx: 'crackle' },
      { t: 'Ateş yak ve gemiye doğru yürü', fx: { fuel: -10, temp: -1.5, food: -2, days: 2 }, next: 's9i', sfx: 'tension' },
    ] },
  s9i: { day: 16, title: 'Beyaz Ada', wind: 0.55,
    text: 'Kıyıya vardınız. Taşlar karla örtülü; yakınlarda yalnızca martı çığlıkları. Defteri nereye bırakacağını biliyorsun.',
    choices: [
      { t: 'Fişeği adanın tepesinden ateşle', req: 'item:' + FLARE, end: 'rescue', fx: { days: 0.3 }, sfx: 'crackle' },
      { t: 'Günlüğü taş yığınının altına göm, yazmaya devam et', end: 'island', fx: { days: 1 } },
    ] },
};

/* ---------- Persistence ---------- */
const blank = () => ({ endings: [], docs: [], clues: [], runs: 0, endless: 0, daily: {} });
function load() {
  try { return { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return blank(); }
}
function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }
export function getArchiveSummary() {
  const s = load();
  return { endings: s.endings.length, endingsTotal: Object.keys(ENDINGS).length, docs: s.docs.length, docsTotal: Object.keys(DOCS).length };
}

/* ---------- Procedural generator ---------- */
const seedFrom = (s) => { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return h >>> 0; };
const rngOf = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const dateKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function crisis(st) {
  const r = st.rng, pick = (a) => a[Math.floor(r() * a.length)], range = (a, b) => a + Math.floor(r() * (b - a + 1));
  const n = st.shift, roll = r();
  if (n > 0 && n % 4 === 0) {
    return { title: 'Terk edilmiş depo', wind: 0.3, text: `Kar altında ${pick(['bir ambar', 'bir kızak yığını', 'bir taş sığınak'])} buldunuz. Kapağı donmuş.`,
      choices: [{ t: 'Depoyu boşalt', fx: { food: 2, fuel: 9, morale: 5, temp: -0.8, days: 0.5 } }, { t: 'Yalnızca yakıtı al', fx: { fuel: 12, days: 0.2 } }] };
  }
  if (roll < 0.4) {
    const w = range(55, 110), k = w / 80;
    return { title: 'Kutup fırtınası', wind: 0.95, sfx: 'storm', text: `Rüzgâr ${w} km/s. Barometre üç saatte ${range(8, 19)} hPa düştü.`,
      choices: [
        { t: 'Kamp kur ve bekle', fx: { fuel: -9, food: -0.5, morale: -3, temp: -0.2, days: 1 } },
        { t: 'Yürüyüşe devam et', fx: { morale: 2, food: -0.3, days: 0.5 }, roll: { p: 0.45, fail: { temp: -2.2 * k, morale: -6, days: 0.5 } } },
        { t: 'Kızak altına siper kur', fx: { fuel: -3, temp: -0.7, morale: -2, days: 1 }, roll: { p: 0.75, fail: { temp: -1.6 * k, fuel: -4, days: 1 } } },
      ] };
  }
  if (roll < 0.7) {
    const gear = pick(['Primus ocağı', 'Kızak koşusu', 'Buz baltası', 'Çadır direği']);
    return { title: 'Ekipman arızası', wind: 0.4, text: `${gear} çalışmıyor. Hava eksi ${range(24, 41)} derece; elleriniz sertleşiyor.`,
      choices: [
        { t: 'Parçala ve onar', fx: { fuel: -2, morale: 3, days: 0.5 }, roll: { p: 0.6, fail: { fuel: -8, temp: -0.8, days: 0.5 } } },
        { t: 'Yedek parça kullan', fx: { food: -0.6, morale: -2, days: 0.5 } },
        { t: 'Arızayı yok say', fx: { days: 0.3 }, roll: { p: 0.3, fail: { temp: -1.8, morale: -5, days: 0.5 } } },
      ] };
  }
  const lat = 78 + r() * 4, err = range(6, 28);
  return { title: 'Koordinat krizi', wind: 0.35, text: `Öğle ölçümü ${fmt(lat)}°K veriyor, fakat pusula ${err} mil fark gösteriyor.`,
    choices: [
      { t: 'Ölçümü yenile', fx: { morale: 2, food: -0.4, days: 0.5 }, roll: { p: 0.7, fail: { morale: -4, food: -0.8, days: 1 } } },
      { t: 'Pusulaya güven', fx: { days: 0.3 }, roll: { p: 0.5, fail: { food: -1.2, morale: -4, fuel: -3, days: 1 } } },
      { t: 'Ekip oyuna sunulsun', fx: { morale: 4, food: -0.7, fuel: -2, days: 0.7 } },
    ] };
}

/* ---------- Game ---------- */
const METERS = [
  ['temp', 'Vücut ısısı', '°C', (v) => fmt(v), (v) => (v - 32) / 5.2, 34.5, 33],
  ['fuel', 'Yakıt', '%', (v) => fmt(v), (v) => v / 100, 25, 10],
  ['food', 'Erzak', 'gün', (v) => fmt(v), (v) => v / 12, 3, 1.5],
  ['morale', 'Ekip morali', '%', (v) => fmt(v), (v) => v / 100, 35, 20],
];

export function mountArctic(stage, api) {
  const { audio, log } = api;
  let st = null, store = load(), view = 'menu', tick = null, base = 0.35, windTimer = null;

  const has = (r) => !r || [].concat(r).every((q) => { const [k, v] = q.split(':'); return k === 'item' ? st.inv.includes(v) : store.clues.includes(v); });
  const cur = () => (typeof st.scene === 'string' ? SC[st.scene] : st.scene);
  const opts = () => cur().choices.filter((c) => has(c.req));

  function setBase(w) { base = w; audio.setWind(w); }
  function sfx(kind) {
    audio.click('key');
    if (kind === 'storm') { audio.setWind(0.95); clearTimeout(windTimer); windTimer = setTimeout(() => audio.setWind(base), 2500); }
    if (kind === 'tension') audio.tension(0.7);
    if (kind === 'crackle') audio.crackle(0.7, 0.25);
  }

  function apply(fx) {
    const d = fx.days || 0;
    st.food -= d; st.fuel -= d * 2; st.morale -= d; st.temp -= d * 0.25 + (st.fuel <= 0 ? d * 0.8 : 0);
    st.temp += fx.temp || 0; st.fuel += fx.fuel || 0; st.food += fx.food || 0; st.morale += fx.morale || 0;
    st.day += d;
    clamp();
  }
  function clamp() {
    st.temp = Math.min(37.2, Math.max(28, st.temp)); st.fuel = Math.min(100, Math.max(0, st.fuel));
    st.food = Math.min(12, Math.max(0, st.food)); st.morale = Math.min(100, Math.max(0, st.morale));
  }
  const check = () => (st.temp <= 32 ? 'freeze' : st.food <= 0 ? 'starve' : st.morale <= 10 ? 'mutiny' : null);
  function alerts() {
    METERS.forEach(([k, label, , , , , crit]) => {
      if (st[k] < crit && !st.alerts[k]) { st.alerts[k] = true; audio.tension(0.5); log(`${label} kritik seviyede`); }
    });
  }
  const addUnique = (arr, v) => { if (!arr.includes(v)) { arr.push(v); return true; } return false; };

  function start(mode) {
    st = { temp: 36.8, fuel: 72, food: 9.5, morale: 68, day: 1, inv: [], mode, shift: 0, scene: 's1', alerts: {}, result: '', fresh: [], seed: '' };
    if (mode !== 'story') {
      st.seed = mode === 'daily' ? dateKey() : Math.random().toString(36).slice(2, 8);
      st.rng = rngOf(seedFrom('ARC0-' + st.seed));
      st.scene = crisis(st);
    }
    store.runs++; save(store);
    view = 'game';
    clearInterval(tick);
    tick = setInterval(() => {
      if (view !== 'game') return;
      st.temp = Math.max(28, st.temp - (st.fuel > 0 ? 0.05 : 0.15));
      alerts();
      const a = check();
      if (a) finish(a); else renderHud();
    }, 8000);
    audio.click('latch'); audio.tension(0.6);
    log(mode === 'story' ? 'Eos günlüğü başladı' : `Vardiya başladı (tohum ${st.seed})`);
    render();
  }

  function choose(i) {
    const sc = cur(), c = opts()[i];
    if (!c) return;
    const prev = { ...st };
    let fx = c.fx || {}, note = '';
    if (c.roll) { const ok = st.rng() < c.roll.p; fx = ok ? c.fx : c.roll.fail; note = ok ? 'Başarılı. ' : 'Başarısız. '; }
    sfx(c.sfx || sc.sfx);
    apply(fx);
    [c.give, c.give2].forEach((g) => g && addUnique(st.inv, g));
    if (c.use) st.inv = st.inv.filter((x) => x !== c.use);
    if (c.doc && addUnique(store.docs, c.doc)) st.fresh.push(DOCS[c.doc][0]);
    if (c.clue && addUnique(store.clues, c.clue)) st.fresh.push('Koordinat ipucu: 79°40′K, 14°D');
    if (c.doc || c.clue) save(store);
    const parts = [['temp', '°C', 1], ['fuel', '%', 0], ['food', 'gün', 1], ['morale', '%', 0]]
      .map(([k, u, d]) => [k, st[k] - prev[k], u, d]).filter(([, dv]) => Math.abs(dv) >= 0.05)
      .map(([k, dv, u, d]) => `${METERS.find((m) => m[0] === k)[1]} ${sgn(dv, d)} ${u}`);
    st.result = note + parts.join(', ');
    alerts();
    const auto = check();
    if (auto) return finish(auto);
    if (c.end) return finish(c.end);
    if (st.mode === 'story') st.scene = c.next; else { st.shift++; st.scene = crisis(st); }
    render();
  }

  function finish(key) {
    view = 'end'; clearInterval(tick);
    const isNew = addUnique(store.endings, key);
    if (st.mode === 'daily') store.daily[st.seed] = Math.max(store.daily[st.seed] || 0, st.shift);
    if (st.mode === 'endless') store.endless = Math.max(store.endless, st.shift);
    save(store);
    audio.tension(1); audio.setWind(0.35);
    log(`Son: ${ENDINGS[key][0]}`);
    renderEnd(key, isNew);
  }

  /* ---------- Views ---------- */
  function hudHTML() {
    return METERS.map(([k, label, unit, f, ratio, warn, crit]) => {
      const cls = st[k] < crit ? 'crit' : st[k] < warn ? 'warn' : '';
      return `<div class="meter ${cls}"><div class="meter-top"><span>${label}</span><output>${f(st[k])} ${unit}</output></div><div class="meter-bar"><div class="meter-fill" style="width:${Math.max(2, Math.min(100, ratio(st[k]) * 100))}%"></div></div></div>`;
    }).join('');
  }
  function renderHud() { const h = stage.querySelector('#hud'); if (h) h.innerHTML = hudHTML(); }

  function render() {
    if (view === 'menu') return renderMenu();
    const sc = cur();
    setBase(sc.wind ?? 0.35);
    if (sc.sfx === 'storm') sfx('storm');
    const o = opts();
    const head = st.mode === 'story' ? `Gün ${Math.floor(st.day)}` : `Vardiya ${st.shift + 1} (${st.mode === 'daily' ? 'günlük tohum ' : 'tohum '}${st.seed})`;
    stage.innerHTML = `<div class="game">
      <section class="story" aria-live="polite">
        <p class="meta">${head}</p>
        <h3 class="story-title">${sc.title}</h3>
        <p class="story-text">${sc.text}</p>
        <div class="choices">${o.map((c, i) => `<button class="choice${c.req ? ' secret' : ''}" type="button" data-i="${i}"><span class="choice-key">${i + 1}</span><span>${c.t}</span><span class="choice-tag">${c.req ? 'Gizli seçenek' : ''}</span></button>`).join('')}</div>
      </section>
      <aside class="side">
        <div id="hud" class="hud">${hudHTML()}</div>
        <div><h3>Envanter</h3>${st.inv.length ? `<ul class="inv">${st.inv.map((x) => `<li>${x}</li>`).join('')}</ul>` : '<p class="empty">Envanter boş.</p>'}</div>
        <div><h3>Son karar</h3><p class="delta">${st.result || 'Henüz karar verilmedi.'}</p></div>
      </aside></div>`;
    const first = stage.querySelector('.choice');
    if (first) first.focus({ preventScroll: true });
  }

  function renderEnd(key, isNew) {
    const [title, text] = ENDINGS[key];
    const sum = getArchiveSummary();
    stage.innerHTML = `<div class="game"><section class="story">
      <p class="meta">${st.mode === 'story' ? 'Günlük kapandı' : 'Vardiya sona erdi: ' + st.shift + ' kriz atlatıldı'}</p>
      <h3 class="ending-title">${title}</h3>
      <p class="story-text">${text}</p>
      <table class="data"><tbody>
        <tr><th scope="row">Gün</th><td>${Math.floor(st.day)}</td></tr>
        <tr><th scope="row">Vücut ısısı</th><td>${fmt(st.temp)} °C</td></tr>
        <tr><th scope="row">Yakıt</th><td>${fmt(st.fuel)} %</td></tr>
        <tr><th scope="row">Erzak</th><td>${fmt(st.food)} gün</td></tr>
        <tr><th scope="row">Ekip morali</th><td>${fmt(st.morale)} %</td></tr>
      </tbody></table>
      <p class="delta" style="margin-top:1rem">${isNew ? 'Bu son arşive işlendi.' : 'Bu son arşivde zaten kayıtlı.'}${st.fresh.length ? ' Yeni kayıt: ' + st.fresh.join(', ') + '.' : ''} Arşiv: ${sum.endings} / ${sum.endingsTotal} son, ${sum.docs} / ${sum.docsTotal} belge.</p>
      <div class="actions"><button class="btn btn-primary" type="button" data-menu>Yeni oyun</button><button class="btn" type="button" data-lobby>Lobiye dön</button></div>
    </section></div>`;
    stage.querySelector('[data-menu]').focus({ preventScroll: true });
  }

  function renderMenu() {
    store = load();
    const daily = store.daily[dateKey()];
    stage.innerHTML = `<div class="game"><section class="story">
      <p class="meta">1897 kutup keşif seferi</p>
      <h3 class="story-title">Eos günlüğü</h3>
      <p class="story-text">Balon buza indi, geri dönüş yolu yok. Isını, yakıtı, erzakı ve ekibin morali birlikte yönet. Bulduğun belgeler ve koordinatlar bir sonraki oynayışta yeni seçeneklerin kilidini açar.</p>
      <div class="choices">
        <button class="choice" type="button" data-mode="story"><span class="choice-key">1</span><span>Ana senaryo: Eos günlüğü</span><span class="choice-tag">10 sahne</span></button>
        <button class="choice" type="button" data-mode="daily"><span class="choice-key">2</span><span>Günlük vardiya (tohum ${dateKey()})</span><span class="choice-tag">${daily != null ? 'En iyi: ' + daily : 'Oynanmadı'}</span></button>
        <button class="choice" type="button" data-mode="endless"><span class="choice-key">3</span><span>Sonsuz devriye (rastgele tohum)</span><span class="choice-tag">En iyi: ${store.endless}</span></button>
      </div></section>
      <aside class="side">
        <div><h3>Sonlar</h3><table class="data"><tbody>${Object.entries(ENDINGS).map(([k, v]) => `<tr><th scope="row">${store.endings.includes(k) ? v[0] : 'Bulunmadı'}</th><td>${store.endings.includes(k) ? 'Kayıtlı' : '-'}</td></tr>`).join('')}</tbody></table></div>
        <div><h3>Belgeler</h3><table class="data"><tbody>${Object.entries(DOCS).map(([k, v]) => `<tr><th scope="row">${store.docs.includes(k) ? v[0] : 'Bulunmadı'}</th><td>${store.docs.includes(k) ? `<button class="btn btn-sm" type="button" data-doc="${k}">Oku</button>` : '-'}</td></tr>`).join('')}</tbody></table><p id="doc-view" class="docbox" hidden></p></div>
        <p class="meta">Toplam oynayış: ${store.runs}</p>
      </aside></div>`;
    stage.querySelector('.choice').focus({ preventScroll: true });
  }

  /* ---------- Events ---------- */
  stage.addEventListener('click', (e) => {
    const t = e.target;
    const ch = t.closest('.choice[data-i]'); if (ch) return choose(+ch.dataset.i);
    const m = t.closest('[data-mode]'); if (m) return start(m.dataset.mode);
    const d = t.closest('[data-doc]');
    if (d) { const box = stage.querySelector('#doc-view'); box.hidden = false; box.textContent = DOCS[d.dataset.doc][1]; return audio.click('key'); }
    if (t.closest('[data-menu]')) { view = 'menu'; audio.click('latch'); return render(); }
    if (t.closest('[data-lobby]')) document.getElementById('btn-back').click();
  });
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-9]$/.test(e.key)) return;
    const i = +e.key - 1;
    if (view === 'game') choose(i);
    else if (view === 'menu') { const m = ['story', 'daily', 'endless'][i]; if (m) start(m); }
  };
  document.addEventListener('keydown', onKey);

  render();
  return () => {
    clearInterval(tick); clearTimeout(windTimer);
    document.removeEventListener('keydown', onKey);
    audio.setWind(0.35);
  };
}
