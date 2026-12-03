import { AudioEngine } from './audio.js';

const audio = new AudioEngine();
const $ = (s, r = document) => r.querySelector(s);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? 0 : ms));
const pct = (v, d = 1) => '%' + v.toFixed(d).replace('.', ',');
const num = (v, d = 1) => v.toFixed(d).replace('.', ',');

/* ---------- Data ---------- */
const MODES = [
  {
    id: 'arctic', code: 'ARC-01', title: 'Arktik hayatta kalma', tag: 'Kaynak yönetimi', sound: 'arctic',
    status: { label: 'Hazır', tone: 'ok' },
    brief: 'Kuzey kıyısındaki terk edilmiş bir araştırma istasyonunda mahsur kalan teknisyeni yönetirsin. Isı, yakıt ve görüş her saat azalır; her karar başka bir kaynaktan öder.',
    params: [['Süre', '38–52 dk'], ['Risk', '%71,4'], ['Kıtlık katsayısı', '1,63'], ['Kayıt', '6 kontrol noktası'], ['Girdi', 'Fare, klavye, dokunma']],
    rules: ['Kontrol noktaları dışındaki ilerleme kaybolur.', 'Fırtına evresinde envanter erişimi kısıtlanır.', 'Ölümde son kontrol noktasına dönülür; harcanan kaynak geri gelmez.'],
  },
  {
    id: 'radio', code: 'RAD-02', title: 'Telsiz frekans operatörü', tag: 'Sinyal çözümleme', sound: 'radio',
    status: { label: 'Hazır', tone: 'ok' },
    brief: 'Gece vardiyasında bir kısa dalga istasyonunu işletirsin. Gelen yayınlar bozuk ve kaynakları belirsiz; hangisine yanıt vereceğin hikâyenin yönünü değiştirir.',
    params: [['Süre', '25–40 dk'], ['Risk', '%48,9'], ['Bant', '3 000–9 000 kHz'], ['Kayıt', 'Her yayından sonra'], ['Girdi', 'Kadran, kulaklık önerilir']],
    rules: ['Her yayın için yanıt süresi 90 saniyedir.', 'Yanlış frekansa verilen yanıt sonraki yayının içeriğini değiştirir.', 'Sessiz kalmak da bir yanıttır.'],
  },
  {
    id: 'archive', code: 'DET-03', title: 'Arşiv dedektifi', tag: 'Kanıt ilişkilendirme', sound: 'archive',
    status: { label: 'İndeksleniyor', tone: 'warn' },
    brief: 'Kapatılmış bir kurumun 1 482 kaydını tararsın. Kayıtlardaki tutarsızlıklar tek bir olaya işaret ediyor; hangi belgeye güveneceğin sana kalmış.',
    params: [['Süre', '45–70 dk'], ['Risk', '%22,7'], ['Kayıt sayısı', '1 482'], ['İpucu hakkı', '3'], ['Girdi', 'Arama, filtre, kanıt panosu']],
    rules: ['Çelişen iki belge aynı anda doğrulanamaz.', 'Her belge panoya yalnızca bir kez iliştirilir.', 'İpuçları sınırlıdır; her biri bir kayıt kilidini açar.'],
  },
];
const byId = (id) => MODES.find((m) => m.id === id);

const RECORDS = [
  ['REC-4471', '14.02.1987', 'Kuzey sektör, istasyon 3', 'Hasarlı'],
  ['REC-4472', '14.02.1987', 'Kuzey sektör, istasyon 3', 'Eksik'],
  ['REC-5108', '02.11.1991', 'Depo B, raf 17', 'Doğrulandı'],
  ['REC-5113', '03.11.1991', 'Depo B, raf 17', 'Çelişkili'],
  ['REC-6290', '21.06.1996', 'Yönetim katı, oda 204', 'Doğrulandı'],
  ['REC-6291', '21.06.1996', 'Yönetim katı, oda 204', 'Hasarlı'],
  ['REC-7034', '09.01.1999', 'Alt zemin, kazan dairesi', 'Eksik'],
  ['REC-7420', '30.03.2001', 'Yönetim katı, oda 209', 'Çelişkili'],
];

/* ---------- Status log ---------- */
function log(msg) {
  const t = new Date().toLocaleTimeString('tr-TR');
  $('#status-log').textContent = `${t}  ${msg}`;
}

/* ---------- Scenes (modular: add a key with mount(stage, api) -> cleanup) ---------- */
const SCENES = {
  arctic: {
    mount(stage, api) {
      stage.innerHTML = `
        <div class="scene-grid">
          <table class="data"><caption>Durum göstergeleri</caption><tbody>
            <tr><th scope="row">Çekirdek ısısı</th><td id="a-heat"></td></tr>
            <tr><th scope="row">Isı kaybı</th><td id="a-loss"></td></tr>
            <tr><th scope="row">Görüş mesafesi</th><td id="a-vis"></td></tr>
            <tr><th scope="row">Yakıt</th><td>18,7 L</td></tr>
          </tbody></table>
          <div class="control">
            <label for="wind">Rüzgar şiddeti</label>
            <output id="wind-out" for="wind"></output>
            <input id="wind" type="range" min="0" max="100" value="35">
          </div>
        </div>`;
      const wind = $('#wind', stage);
      const update = () => {
        const w = +wind.value;
        api.audio.setWind(w / 100);
        $('#wind-out', stage).textContent = pct(w);
        $('#a-heat', stage).textContent = num(36.9 - 0.021 * w) + ' °C';
        $('#a-loss', stage).textContent = num(84 + 1.37 * w) + ' W';
        $('#a-vis', stage).textContent = Math.round(240 - 1.9 * w) + ' m';
      };
      wind.addEventListener('input', update);
      update();
      return () => api.audio.setWind(0.35);
    },
  },

  radio: {
    mount(stage, api) {
      const target = 3600 + Math.round(Math.random() * 4800);
      stage.innerHTML = `
        <div class="scene-grid">
          <table class="data"><caption>Alıcı durumu</caption><tbody>
            <tr><th scope="row">Frekans</th><td id="r-freq"></td></tr>
            <tr><th scope="row">Sinyal gücü</th><td id="r-sig"></td></tr>
            <tr><th scope="row">Durum</th><td id="r-state"></td></tr>
          </tbody></table>
          <div class="control">
            <label for="tune">Kadran (kHz)</label>
            <input id="tune" type="range" min="3000" max="9000" step="1" value="3000">
            <div class="nudge">
              ${[-10, -1, 1, 10].map((d) => `<button class="btn btn-sm" type="button" data-d="${d}">${d > 0 ? '+' : '−'}${Math.abs(d)}</button>`).join('')}
            </div>
          </div>
        </div>`;
      const tune = $('#tune', stage);
      const stat = api.audio.createStatic();
      let locked = false;
      const update = () => {
        const f = +tune.value;
        const s = Math.max(0, 1 - Math.abs(f - target) / 140);
        stat.setLevel(1 - s * 0.92);
        stat.setTone(s > 0.8 ? (s - 0.8) * 5 : 0);
        $('#r-freq', stage).textContent = f.toLocaleString('tr-TR') + ' kHz';
        $('#r-sig', stage).textContent = pct(s * 100);
        $('#r-state', stage).textContent = s > 0.8 ? 'Taşıyıcı bulundu' : s > 0.3 ? 'Zayıf sinyal' : 'Yalnızca gürültü';
        if (s > 0.8 && !locked) { locked = true; api.audio.tension(0.7); api.log('Taşıyıcı bulundu'); }
        if (s <= 0.6) locked = false;
      };
      tune.addEventListener('input', update);
      stage.querySelectorAll('[data-d]').forEach((b) =>
        b.addEventListener('click', () => {
          tune.value = Math.min(9000, Math.max(3000, +tune.value + +b.dataset.d));
          api.audio.click('key');
          update();
        })
      );
      update();
      return () => stat.stop();
    },
  },

  archive: {
    mount(stage, api) {
      stage.innerHTML = `
        <div class="control">
          <label for="q">Kayıt ara (numara, tarih, konum veya durum)</label>
          <input id="q" class="field" type="search" autocomplete="off" placeholder="Örnek: Depo B">
          <output id="q-count"></output>
        </div>
        <table class="data" style="margin-top:1.5rem">
          <thead><tr><th scope="col">Kayıt</th><th scope="col">Tarih</th><th scope="col">Konum</th><th scope="col" style="text-align:right">Durum</th></tr></thead>
          <tbody id="q-rows"></tbody>
        </table>`;
      const input = $('#q', stage);
      const rows = $('#q-rows', stage);
      const render = () => {
        const q = input.value.trim().toLocaleLowerCase('tr');
        const list = RECORDS.filter((r) => r.join(' ').toLocaleLowerCase('tr').includes(q));
        rows.innerHTML = list.length
          ? list.map((r) => `<tr class="is-click"><td style="text-align:left">${r[0]}</td><td style="text-align:left">${r[1]}</td><td style="text-align:left;font-family:var(--font-body)">${r[2]}</td><td>${r[3]}</td></tr>`).join('')
          : '<tr><td colspan="4" class="empty">Eşleşen kayıt yok. Aramayı kısaltın veya temizleyin.</td></tr>';
        $('#q-count', stage).textContent = `${list.length} / ${RECORDS.length} kayıt gösteriliyor (toplam arşiv: 1 482)`;
      };
      input.addEventListener('input', render);
      rows.addEventListener('click', (e) => e.target.closest('tr.is-click') && api.audio.click('key'));
      render();
      return () => {};
    },
  },
};

let selectedId = null;
let cleanup = null;

function openScene(id) {
  const m = byId(id);
  $('#lobby').hidden = true;
  $('#scene').hidden = false;
  $('#scene-title').textContent = m.title;
  $('#scene-meta').textContent = m.code;
  const stage = $('#scene-stage');
  stage.innerHTML = '';
  cleanup = SCENES[id].mount(stage, { audio, log });
  audio.click('latch');
  audio.tension(0.6);
  $('#scene-title').focus();
  log(`${m.code} açıldı`);
}

function closeScene() {
  if (cleanup) { cleanup(); cleanup = null; }
  $('#scene-stage').innerHTML = '';
  $('#scene').hidden = true;
  $('#lobby').hidden = false;
  audio.click('latch');
  const row = $(`.row[data-id="${selectedId}"]`);
  if (row) row.focus();
  log('Lobiye dönüldü');
}

/* ---------- Lobby ---------- */
function renderRegistry() {
  const wrap = $('#registry');
  wrap.innerHTML = '';
  MODES.forEach((m) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'row';
    b.dataset.id = m.id;
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="row-code">${m.code}</span><span class="row-main"><span class="row-title">${m.title}</span><span class="row-tag">${m.tag}</span></span><span class="status status-${m.status.tone}">${m.status.label}</span>`;
    b.addEventListener('click', () => select(m.id));
    wrap.append(b);
  });
}

function renderDossier(m) {
  $('#dossier').innerHTML = `
    <header class="panel-head"><h2>${m.title}</h2><span class="meta">${m.code}</span></header>
    <p class="brief">${m.brief}</p>
    <dl class="params">${m.params.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <h3>Kurallar</h3>
    <ul class="rules">${m.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
    <div class="actions">
      <button class="btn btn-primary" type="button" data-act="open">Dosyayı aç</button>
      <button class="btn" type="button" data-act="preview">Ses profilini dinle</button>
    </div>`;
}

function select(id, { silent = false } = {}) {
  selectedId = id;
  document.querySelectorAll('.row').forEach((r) => r.setAttribute('aria-pressed', String(r.dataset.id === id)));
  renderDossier(byId(id));
  if (!silent) { audio.click('key'); log(`${byId(id).code} seçildi`); }
}

$('#dossier').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  if (btn.dataset.act === 'open') openScene(selectedId);
  if (btn.dataset.act === 'preview') {
    if (!audio.enabled || audio.muted) return log('Önizleme için sesi aç');
    audio.profile(byId(selectedId).sound);
    log(`${byId(selectedId).code} ses profili çalıyor`);
  }
});

/* ---------- Audio controls ---------- */
function syncAudioUI() {
  const on = audio.enabled && !audio.muted;
  const btn = $('#btn-audio');
  btn.textContent = on ? 'Ses açık' : 'Ses kapalı';
  btn.setAttribute('aria-pressed', String(on));
  $('#status-audio').textContent = `Ses: ${on ? 'açık' : 'kapalı'}`;
  $('#sig-state').textContent = on ? 'Dinleniyor' : 'Ses kapalı';
}

async function startAudio() {
  await audio.init();
  if (!audio.enabled) return log('Bu tarayıcı Web Audio desteklemiyor');
  await audio.resume();
  audio.setMuted(false);
  audio.fadeIn();
  audio.startAmbient();
}

$('#btn-audio').addEventListener('click', async () => {
  if (!audio.enabled) { await startAudio(); audio.click('latch'); }
  else audio.setMuted(!audio.muted);
  syncAudioUI();
});
$('#vol').addEventListener('input', (e) => audio.setVolume(+e.target.value / 100));
document.addEventListener('visibilitychange', () => {
  if (!audio.enabled) return;
  document.hidden ? audio.ctx.suspend() : audio.ctx.resume();
});

/* ---------- Signal scope ---------- */
function startScope() {
  const cv = $('#scope');
  const cx = cv.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const faint = css.getPropertyValue('--text-faint').trim();
  const dim = css.getPropertyValue('--text-dim').trim();
  const accent = css.getPropertyValue('--accent').trim();
  let w = 0, h = 0, lastKv = 0;

  const resize = () => {
    const r = cv.getBoundingClientRect();
    const d = window.devicePixelRatio || 1;
    w = r.width; h = r.height;
    cv.width = Math.max(1, w * d);
    cv.height = Math.max(1, h * d);
    cx.setTransform(d, 0, 0, d, 0, 0);
  };
  new ResizeObserver(resize).observe(cv);
  resize();

  const BINS = 64;
  const frame = (now) => {
    requestAnimationFrame(frame);
    if ($('#lobby').hidden || document.hidden) return;
    const data = audio.spectrum();
    cx.clearRect(0, 0, w, h);
    const step = w / BINS;
    let peak = 0, peakIdx = 0, sum = 0;
    for (let i = 0; i < BINS; i++) {
      const v = data[i];
      sum += v;
      if (v > peak) { peak = v; peakIdx = i; }
      const bar = (v / 255) * (h - 10);
      const x = Math.round(i * step) + 0.5;
      cx.strokeStyle = v > 200 ? accent : v > 40 ? dim : faint;
      cx.beginPath();
      cx.moveTo(x, h - 4);
      cx.lineTo(x, h - 4 - Math.max(1, bar));
      cx.stroke();
    }
    if (now - lastKv > 250) {
      lastKv = now;
      const on = audio.enabled && !audio.muted;
      $('#kv-level').textContent = on ? pct((sum / BINS / 255) * 100) : '-';
      $('#kv-peak').textContent = on && peak > 8 ? Math.round((peakIdx * audio.ctx.sampleRate) / 256).toLocaleString('tr-TR') + ' Hz' : '-';
      $('#kv-rate').textContent = audio.enabled ? audio.ctx.sampleRate.toLocaleString('tr-TR') + ' Hz' : '-';
    }
  };
  requestAnimationFrame(frame);
}

/* ---------- Boot sequence ---------- */
const BOOT = [
  'ARCHIVE-0 çekirdeği yükleniyor',
  'Bellek bloğu doğrulandı: 4 096 KB',
  'Ses alt sistemi bekleniyor',
  'Dosya dizini okundu: 3 kayıt',
  'Hat izleme hazır',
  'Oturum açılmaya hazır',
];

async function boot() {
  const out = $('#boot-log');
  for (const [i, line] of BOOT.entries()) {
    out.textContent += `[${(0.12 + i * 0.37).toFixed(2)}]  ${line}\n`;
    await sleep(420);
  }
  $('#intro-actions').hidden = false;
  $('#btn-start').focus();
}

async function enter(withAudio) {
  if (withAudio) {
    await startAudio();
    if (audio.enabled) { audio.crackle(0.9, 0.22); audio.tension(0.8); }
  }
  syncAudioUI();
  const intro = $('#intro');
  intro.classList.add('leaving');
  setTimeout(() => {
    intro.hidden = true;
    const app = $('#app');
    app.hidden = false;
    app.classList.add('enter');
    select(MODES[0].id, { silent: true });
    $('.row').focus();
    log('Oturum açıldı');
  }, reduceMotion ? 0 : 700);
}

/* ---------- Init ---------- */
function init() {
  $('#session-id').textContent = 'S-' + Math.floor(Math.random() * 0xffffff).toString(16).toUpperCase().padStart(6, '0');
  const tick = () => { $('#clock').textContent = new Date().toLocaleTimeString('tr-TR'); };
  tick();
  setInterval(tick, 1000);

  renderRegistry();
  startScope();
  boot();

  $('#btn-start').addEventListener('click', () => enter(true));
  $('#btn-silent').addEventListener('click', () => enter(false));
  $('#btn-back').addEventListener('click', closeScene);

  document.addEventListener('keydown', (e) => {
    if ($('#app').hidden) return;
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
    if (!$('#scene').hidden) {
      if (e.key === 'Escape') closeScene();
      return;
    }
    if (typing) return;
    if (['1', '2', '3'].includes(e.key)) select(MODES[+e.key - 1].id);
    if (e.key === 'Enter' && document.activeElement === document.body) openScene(selectedId);
  });
}

init();
