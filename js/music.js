/* Reproductor de música de fondo.
   Si STORE_CONFIG.music[tema] trae una lista de archivos (mp3), los reproduce en orden.
   Si no, compone deep house en vivo con Web Audio (kick, clap, hats, bajo, acordes, pad, reverb y delay).
   Arranca con la primera interacción de la persona (los navegadores no dejan sonar antes) y recuerda si la pausó. */
(function () {
  'use strict';
  const theme = (window.MUSIC && window.MUSIC.theme) || 'tech';
  const files = (((window.STORE_CONFIG || {}).music) || {})[theme] || [];
  const KEY = 'store_music_off';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const m2f = (n) => 440 * Math.pow(2, (n - 69) / 12);

  const THEMES = {
    tech: {
      title: 'NexTech Radio', sub: 'Deep house', bpm: 123, swing: .1, bright: 2600,
      // Fmaj9, Em7, Dm9, Cmaj9 (una por cada 2 compases)
      chords: [[53, 57, 60, 64, 67], [52, 55, 59, 62, 66], [50, 53, 57, 60, 64], [48, 52, 55, 59, 62]],
      roots: [41, 40, 38, 36], stab: [3, 10], bass: [2, 6, 10, 13, 14]
    },
    glam: {
      title: 'Dramática Lounge', sub: 'Deep house nocturno', bpm: 116, swing: .14, bright: 1700,
      // Cm9, Abmaj7, Fm9, Gm7
      chords: [[48, 51, 55, 58, 62], [44, 48, 51, 55, 58], [41, 44, 48, 51, 55], [43, 46, 50, 53, 58]],
      roots: [36, 32, 29, 31], stab: [3, 11], bass: [2, 7, 10, 14]
    },
    intima: {
      title: 'Alcoba Sessions', sub: 'House cálido', bpm: 118, swing: .16, bright: 2100,
      // Dbmaj9, Bbm9, Gbmaj7, Ab6/9 (cálido, como de tienda en la tarde)
      chords: [[49, 53, 56, 60, 63], [46, 49, 53, 56, 60], [42, 46, 49, 53, 58], [44, 48, 51, 53, 58]],
      roots: [37, 34, 30, 32], stab: [3, 10], bass: [2, 6, 10, 14]
    }
  };
  const T = THEMES[theme] || THEMES.tech;

  let ctx, out, bus, chordBus, chordFilter, revSend, dlySend, analyser, noise, audioEl, timer;
  let playing = false, started = false, step = 0, bar = 0, nextT = 0;

  /* ---------- Interfaz ---------- */
  const ui = document.createElement('div');
  ui.className = 'mplayer';
  ui.innerHTML = `
    <button class="mp-btn" type="button" aria-label="Reproducir música">
      <svg class="mp-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>
      <svg class="mp-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="3.6" height="14" rx="1" fill="currentColor"/><rect x="13.9" y="5" width="3.6" height="14" rx="1" fill="currentColor"/></svg>
    </button>
    <div class="mp-txt"><b>${T.title}</b><span>${T.sub}</span></div>
    <canvas class="mp-eq" width="96" height="40" aria-hidden="true"></canvas>
    <input class="mp-vol" type="range" min="0" max="100" value="60" aria-label="Volumen">`;
  const btn = ui.querySelector('.mp-btn'), cv = ui.querySelector('.mp-eq'), vol = ui.querySelector('.mp-vol');
  let volume = .6;
  try { const v = localStorage.getItem('store_music_vol'); if (v) { volume = +v; vol.value = Math.round(volume * 100); } } catch (e) { /* sin almacenamiento */ }

  /* ---------- Motor ---------- */
  function impulse(sec, decay) {
    const len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  function setup() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = ctx.createAnalyser(); analyser.fftSize = 128; analyser.smoothingTimeConstant = .82;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = .01; comp.release.value = .2;
    out = ctx.createGain(); out.gain.value = 0;
    out.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
    if (files.length) return;
    bus = ctx.createGain(); bus.gain.value = .9; bus.connect(out);
    // reverb
    const rev = ctx.createConvolver(); rev.buffer = impulse(theme !== 'tech' ? 3.4 : 2.6, 2.8);
    revSend = ctx.createGain(); revSend.gain.value = 1; const revOut = ctx.createGain(); revOut.gain.value = theme !== 'tech' ? .42 : .3;
    revSend.connect(rev); rev.connect(revOut); revOut.connect(out);
    // delay a 3/16
    const dly = ctx.createDelay(2); dly.delayTime.value = 60 / T.bpm * .75;
    const fb = ctx.createGain(); fb.gain.value = .38; const dlf = ctx.createBiquadFilter(); dlf.type = 'lowpass'; dlf.frequency.value = 2200;
    dlySend = ctx.createGain(); dlySend.gain.value = 1; const dlyOut = ctx.createGain(); dlyOut.gain.value = .32;
    dlySend.connect(dly); dly.connect(dlf); dlf.connect(fb); fb.connect(dly); dlf.connect(dlyOut); dlyOut.connect(out);
    // bus de acordes con filtro que respira
    chordFilter = ctx.createBiquadFilter(); chordFilter.type = 'lowpass'; chordFilter.frequency.value = T.bright; chordFilter.Q.value = 2;
    const lfo = ctx.createOscillator(); lfo.frequency.value = .045; const lfoG = ctx.createGain(); lfoG.gain.value = T.bright * .45;
    lfo.connect(lfoG); lfoG.connect(chordFilter.frequency); lfo.start();
    chordBus = ctx.createGain(); chordBus.gain.value = .9; chordBus.connect(chordFilter); chordFilter.connect(bus);
    const cs = ctx.createGain(); cs.gain.value = .5; chordFilter.connect(cs); cs.connect(revSend);
    const cd = ctx.createGain(); cd.gain.value = .35; chordFilter.connect(cd); cd.connect(dlySend);
    // ruido blanco
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0005, t + a + d); }
  function kick(t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + .12);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + .45);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + .5);
    const c = ctx.createOscillator(), cg = ctx.createGain(); c.type = 'triangle'; c.frequency.value = 1800;
    env(cg, t, .001, v * .12, .012); c.connect(cg); cg.connect(bus); c.start(t); c.stop(t + .03);
  }
  function noiseHit(t, v, type, freq, q, dec, pan, send) {
    const s = ctx.createBufferSource(); s.buffer = noise; s.playbackRate.value = .8 + Math.random() * .4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); env(g, t, .002, v, dec);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    s.connect(f); f.connect(g);
    if (p) { p.pan.value = pan; g.connect(p); p.connect(bus); } else g.connect(bus);
    if (send) { const sg = ctx.createGain(); sg.gain.value = send; g.connect(sg); sg.connect(revSend); }
    s.start(t, Math.random() * .5); s.stop(t + dec + .05);
  }
  function clap(t, v) { [0, .011, .022].forEach((o, i) => noiseHit(t + o, v * (i === 2 ? 1 : .6), 'bandpass', 1350, .9, i === 2 ? .18 : .02, 0, i === 2 ? .45 : 0)); }
  function bass(t, n, len, v) {
    const o = ctx.createOscillator(), s = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = m2f(n); s.type = 'sine'; s.frequency.value = m2f(n);
    f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(140, t + len);
    const og = ctx.createGain(); og.gain.value = .35;
    o.connect(og); og.connect(f); s.connect(f); f.connect(g); g.connect(bus);
    env(g, t, .006, v, len);
    o.start(t); s.start(t); o.stop(t + len + .05); s.stop(t + len + .05);
  }
  function stab(t, notes, v, len) {
    notes.forEach((n, i) => {
      [-7, 7].forEach((det) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = i === 0 ? 'triangle' : 'sawtooth'; o.frequency.value = m2f(n + 12); o.detune.value = det;
        env(g, t, .008, v / notes.length, len);
        o.connect(g); g.connect(chordBus); o.start(t); o.stop(t + len + .1);
      });
    });
  }
  function pad(t, notes, dur) {
    notes.forEach((n) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = m2f(n + 12);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t + dur * .35); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g); g.connect(revSend); g.connect(bus); o.start(t); o.stop(t + dur + .1);
    });
  }

  // secciones de 32 compases: intro, entra el bajo, completo, quiebre sin kick
  function section(b) {
    const k = b % 32;
    return { kick: k < 24 || k >= 30, hats: k >= 2, bass: k >= 4 && k < 26, chords: k >= 8, pad: k >= 20 || k < 4, clap: k >= 6 && k < 24, open: k >= 12 && k < 24 };
  }
  function schedule(t, s) {
    const sd = 60 / T.bpm / 4, sec = section(bar);
    const ci = Math.floor(bar / 2) % T.chords.length;
    const sw = (s % 2) ? T.swing * sd : 0, tt = t + sw;
    if (sec.kick && s % 4 === 0) kick(t, .95);
    if (sec.clap && (s === 4 || s === 12)) clap(t, .38);
    if (sec.hats) {
      if (s % 4 === 2) noiseHit(tt, sec.open ? .16 : .1, 'highpass', 7600, .7, sec.open ? .16 : .05, .15, .08);
      else if (s % 2 === 1) noiseHit(tt, .045, 'highpass', 9500, .7, .03, -.2, 0);
    }
    if (sec.bass && T.bass.includes(s)) bass(tt, T.roots[ci] + (s === 13 ? 12 : 0), sd * 1.6, .55);
    if (sec.chords && T.stab.includes(s) && !(bar % 8 === 7 && s > 8)) stab(tt, T.chords[ci], .5, sd * 2.4);
    if (sec.pad && s === 0 && bar % 2 === 0) pad(t, T.chords[ci], sd * 32);
  }
  function tick() {
    const sd = 60 / T.bpm / 4;
    while (nextT < ctx.currentTime + .14) {
      schedule(nextT, step);
      nextT += sd; step++;
      if (step === 16) { step = 0; bar++; }
    }
  }

  /* ---------- Archivos mp3 ---------- */
  let fi = 0;
  function useFiles() {
    audioEl = new Audio(); audioEl.crossOrigin = 'anonymous'; audioEl.preload = 'auto';
    audioEl.src = files[fi];
    audioEl.addEventListener('ended', () => { fi = (fi + 1) % files.length; audioEl.src = files[fi]; audioEl.play(); });
    ctx.createMediaElementSource(audioEl).connect(out);
  }

  /* ---------- Control ---------- */
  function play() {
    if (!ctx) { setup(); if (files.length) useFiles(); }
    ctx.resume();
    if (files.length) audioEl.play();
    else if (!timer) { nextT = ctx.currentTime + .08; timer = setInterval(tick, 25); }
    out.gain.cancelScheduledValues(ctx.currentTime);
    out.gain.setValueAtTime(out.gain.value, ctx.currentTime);
    out.gain.linearRampToValueAtTime(volume * .9, ctx.currentTime + (started ? .6 : 2.5));
    playing = true; started = true; ui.classList.add('on'); btn.setAttribute('aria-label', 'Pausar música');
    draw();
  }
  function pause() {
    if (!ctx) return;
    out.gain.cancelScheduledValues(ctx.currentTime);
    out.gain.setValueAtTime(out.gain.value, ctx.currentTime);
    out.gain.linearRampToValueAtTime(0, ctx.currentTime + .5);
    setTimeout(() => { if (!playing) { clearInterval(timer); timer = null; if (audioEl) audioEl.pause(); ctx.suspend(); } }, 600);
    playing = false; ui.classList.remove('on'); btn.setAttribute('aria-label', 'Reproducir música');
  }
  btn.addEventListener('click', () => {
    if (playing) { pause(); try { localStorage.setItem(KEY, '1'); } catch (e) { /* */ } }
    else { play(); try { localStorage.removeItem(KEY); } catch (e) { /* */ } }
  });
  vol.addEventListener('input', () => {
    volume = vol.value / 100;
    try { localStorage.setItem('store_music_vol', String(volume)); } catch (e) { /* */ }
    if (ctx && playing) { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(volume * .9, ctx.currentTime, .05); }
  });

  /* ---------- Ecualizador real (lee la música) ---------- */
  const c2 = cv.getContext('2d'); let data;
  function draw() {
    if (!analyser) return;
    data = data || new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);
    const w = cv.width, h = cv.height, n = 14, bw = w / n;
    c2.clearRect(0, 0, w, h);
    c2.fillStyle = getComputedStyle(ui).getPropertyValue('--mp-bar').trim() || '#1d1d1f';
    for (let i = 0; i < n; i++) {
      const v = data[Math.floor(Math.pow(i / n, 1.6) * (data.length * .7)) + 1] / 255;
      const bh = Math.max(3, v * h * .95);
      const x = i * bw + bw * .22, r = Math.min(3, bw * .28);
      c2.beginPath(); c2.roundRect ? c2.roundRect(x, (h - bh) / 2, bw * .56, bh, r) : c2.rect(x, (h - bh) / 2, bw * .56, bh); c2.fill();
    }
    if (playing || (out && out.gain.value > .01)) requestAnimationFrame(draw);
  }

  /* ---------- Arranque con la primera interacción ---------- */
  function arm() {
    let off = false; try { off = localStorage.getItem(KEY) === '1'; } catch (e) { /* */ }
    if (off) return;
    const go = (e) => {
      ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => removeEventListener(ev, go, true));
      if (ui.contains(e.target) || playing) return; // el botón se encarga
      play();
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, go, true));
  }

  window.addEventListener('DOMContentLoaded', () => {
    document.body.appendChild(ui);
    requestAnimationFrame(() => ui.classList.add('ready'));
    if (!reduced) arm();
  });
})();
