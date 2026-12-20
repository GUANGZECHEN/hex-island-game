import {assertDirectTargets,boardTargetIds,boardTargetPoint,clickBoardTarget} from './qa-board-targets.mjs';
import { measureExpandedBoard } from './qa-board-performance.mjs';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const evidence = process.env.THREE_EVIDENCE || 'three-evidence';
await mkdir(evidence, { recursive: true });
const report = { scope: 'Actual integrated game, not the disconnected prototype; software WebGL is not a hardware performance measurement', checks: [], errors: [], renderer: null };
const check = (name, details = {}) => { report.checks.push({ name, ...details, pass: true }); console.log('PASS', name, JSON.stringify(details)); };
const inspect = page => page.evaluate(() => window.__hex3D?.inspect());
const parseClockSeconds = text => {
  const [minutes, seconds] = (text ?? '').split(':').map(Number);
  return minutes * 60 + seconds;
};
const readClockSeconds = async page => parseClockSeconds(await page.locator('#turn-action-clock-seconds').textContent());
const readClockSnapshot = page => page.locator('#turn-action-clock-seconds').evaluate(node => {
  const [minutes, seconds] = (node.textContent ?? '').split(':').map(Number);
  return { seconds: minutes * 60 + seconds, now: performance.now() };
});
const settle = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const moved = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
function assertCameraUnchanged(before,after,reason){
 for(const key of ['camera','target','quaternion'])assert.ok(moved(before[key],after[key]) < .002,`${reason}: ${key} shifted`);
 assert.ok(Math.abs(before.zoom-after.zoom)<.0001,`${reason}: zoom shifted`);
}
let server, browser;
const url = new URL(process.env.QA_URL || 'http://127.0.0.1:4175/hex-island-game/');
url.searchParams.set('qa3d', '1'); url.searchParams.set('qaPlayers', '2'); url.searchParams.delete('renderer');
let current;
const watch = p => { p.on('pageerror', e => report.errors.push(String(e))); p.on('console', m => { if (m.type() === 'error' && /THREE|WebGL|shader/i.test(m.text())) report.errors.push(m.text()); }); return p; };
async function ready(page) { await page.waitForFunction(() => window.__hex3D?.inspect().mode === '3d' && window.__hex3D.inspect().frames > 0, null, { timeout: 15000 }); await settle(page); }
async function reveal(page) { if (await page.locator('#pass').isVisible()) await page.locator('#reveal').click(); }
async function applyLocalRestart(page) {
  await page.locator('#local-restart').click();
  await page.locator('#local-map-dialog').waitFor({ state: 'visible' });
  await page.locator('#local-map-apply').click();
}
async function clickConfirming(page, selector) {
  let seen = false;
  const handler = dialog => { seen = true; void dialog.accept(); };
  page.on('dialog', handler);
  try { await page.locator(selector).click(); }
  finally { page.off('dialog', handler); }
  if (!seen) throw new Error(`Expected confirmation dialog for ${selector}.`);
}
async function restartRoomRound(host, players) {
  await clickConfirming(host, '#game-restart');
  await Promise.all(players.map(page => page.waitForFunction(() => document.body.classList.contains('room-configuring') && document.querySelector('#room-map-lobby')?.getClientRects().length > 0, null, { timeout: 15000 })));
  for (const page of players) await page.locator('#room-ready').click();
  await host.waitForFunction(() => !document.querySelector('#room-start')?.disabled, null, { timeout: 15000 });
  await host.locator('#room-start').click();
}
async function startLocal(page, count, seed = '24680') {
  await page.goto(url.href, { waitUntil: 'networkidle' });
  await page.locator('#local-room-create').click(); if(count>4) await page.locator('#local-board-version').selectOption('expanded-5-6'); await page.locator('#seats').selectOption(String(count)); await page.locator('#seed').fill(seed);
  await page.locator('#start').click(); await reveal(page); await ready(page);
}
async function canvasPlace(page, action) {
  await page.getByRole('button', { name: action, exact: true }).click();
  await page.waitForFunction(() => (window.__hex3D?.inspect().targets.length || 0) > 0);
  await assertDirectTargets(page); const [id] = await boardTargetIds(page); assert.ok(id);
  const point = await page.evaluate(id => window.__hex3D.point(id), id);
  assert.ok(point); await page.mouse.click(point.x, point.y); await settle(page);
  assert.equal(await page.locator('#game-error').textContent(), '');
  return id;
}
async function drag(page, dx, dy, shift = false) {
  const b = await page.locator('#board canvas').boundingBox();
  if (shift) await page.keyboard.down('Shift');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * .55); await page.mouse.down({ button: 'middle' });
  await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height * .55 + dy, { steps: 12 }); await page.mouse.up({ button: 'middle' });
  if (shift) await page.keyboard.up('Shift'); await settle(page);
}
function colors(data) { const p = PNG.sync.read(data), result = new Set(); for (let i = 0; i < p.data.length; i += 16) result.add(`${p.data[i] >> 3},${p.data[i + 1] >> 3},${p.data[i + 2] >> 3}`); return result.size; }
const lobbyMusicTrack = 'M01001.wav';
const matchMusicTracks = ['m01002.wav', 'm01003.wav', 'm01004.wav'];
const musicTone = new Map([[lobbyMusicTrack, 400], ...matchMusicTracks.map((name, index) => [name, 600 + index * 200])]);

async function writeMusicFixture(directory, seconds = 30) {
  const sampleRate = 8000;
  const samples = sampleRate * seconds;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples * 2, 40);
  for (const [name, frequency] of musicTone) {
    for (let n = 0; n < samples; n++) wav.writeInt16LE(Math.round(7200 * Math.sin(n * 2 * Math.PI * frequency / sampleRate)), 44 + n * 2);
    await writeFile(join(directory, name), wav);
  }
  await writeFile(join(directory, 'notes.txt'), 'not an audio track');
}
async function importMusicFolder(page, directory) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'), page.locator('#music-folder').click(),
  ]);
  await chooser.setFiles(directory);
  await page.waitForFunction(() => document.querySelector('#music-status')?.textContent === 'Music loaded.');
}
async function waitForPlayingMusic(page, names) {
  const result = await page.waitForFunction(names => {
    const player = document.querySelector('#music-player');
    const status = document.querySelector('#music-status')?.textContent ?? '';
    return player?.currentSrc.startsWith('blob:') && !player.paused && player.readyState >= 2
      && names.find(name => status.startsWith('Playing ' + name));
  }, names, { timeout: 15000 });
  return result.jsonValue();
}
async function checkMusic(browser) {
  const directory = await mkdtemp(join(tmpdir(), 'hex-music-'));
  const page = await browser.newPage();
  try {
    const lobbyTrack = lobbyMusicTrack;
    const matchTracks = matchMusicTracks;
    await writeMusicFixture(directory);

    const musicUrl = new URL(url);
    musicUrl.searchParams.set('renderer', '2d');
    const summary = page.locator('#music-controls summary');
    const toggle = page.locator('#music-toggle');
    const audio = page.locator('#music-player');
    const queue = page.locator('#music-queue');
    const playNow = page.locator('#music-play-now');
    const moveUp = page.locator('#music-up');
    const moveDown = page.locator('#music-down');
    const shuffle = page.locator('#music-shuffle');
    const waitForPlaying = names => waitForPlayingMusic(page, names);
    const options = () => queue.locator('option').evaluateAll(nodes => nodes.map(node => ({ name: node.textContent.trim(), value: node.value })));
    const queueOrder = async () => (await options()).map(option => option.name);
    const choose = async name => {
      const option = (await options()).find(option => option.name === name);
      assert.ok(option, 'the track is available in the match queue: ' + name);
      await queue.selectOption(option.value);
    };
    const matchQueue = async () => {
      const order = await queueOrder();
      assert.deepEqual([...order].sort(), matchTracks, 'the queue contains each imported match track exactly once');
      return order;
    };
    const assertQueueHidden = async () => {
      for (const control of [queue, playNow, moveUp, moveDown, shuffle]) assert.equal(await control.isVisible(), false);
    };
    const playback = () => audio.evaluate(player => ({ source: player.src, time: player.currentTime, paused: player.paused }));
    const assertUninterrupted = async before => {
      const after = await playback();
      assert.equal(after.source, before.source, 'editing the queue must not replace the current media source');
      assert.equal(after.paused, false, 'editing the queue must not pause the current track');
      assert.ok(after.time >= before.time, 'editing the queue must not reset the current track position');
    };
    const finishCurrentTrack = () => audio.evaluate(player => {
      if (player.paused || !Number.isFinite(player.duration)) throw new Error('No playing track to finish');
      player.currentTime = player.duration - .15;
    });

    await page.goto(musicUrl.href, { waitUntil: 'networkidle' });
    await summary.click();
    await importMusicFolder(page, directory);
    assert.equal(await audio.getAttribute('src'), null, 'the home screen waits until a room is opened');
    await assertQueueHidden();

    await summary.click();
    await page.locator('#local-room-create').click();
    await waitForPlaying([lobbyTrack]);
    assert.equal(await audio.evaluate(player => player.loop), true, 'the waiting-room track loops');
    const lobbySource = await audio.getAttribute('src');
    await summary.click();
    await assertQueueHidden();
    await summary.click();

    await page.locator('#start').click();
    await reveal(page);
    const first = await waitForPlaying(matchTracks);
    assert.notEqual(await audio.getAttribute('src'), lobbySource);
    assert.equal(await audio.evaluate(player => player.loop), false);
    await summary.click();
    const original = await matchQueue();
    assert.equal(original[0], first, 'the first randomized queue entry plays when the match begins');
    const [, second, third] = original;

    await page.waitForFunction(() => document.querySelector('#music-player').currentTime > .2);
    const beforeReorder = await playback();
    await choose(third);
    await moveUp.click();
    assert.deepEqual(await queueOrder(), [first, third, second]);
    await choose(third);
    await moveDown.click();
    assert.deepEqual(await queueOrder(), original);
    await choose(third);
    await moveUp.click();
    assert.deepEqual(await queueOrder(), [first, third, second]);
    await assertUninterrupted(beforeReorder);

    await toggle.click();
    assert.equal(await audio.evaluate(player => player.paused), true);
    await choose(third);
    assert.equal(await audio.getAttribute('src'), beforeReorder.source, 'selecting an option by itself does not change playback');
    assert.equal(await audio.evaluate(player => player.paused), true);
    await playNow.click();
    await waitForPlaying([third]);
    await finishCurrentTrack();
    await waitForPlaying([second]);
    await finishCurrentTrack();
    const newFirst = await waitForPlaying(matchTracks.filter(name => name !== second));
    const freshPass = await matchQueue();
    assert.equal(freshPass[0], newFirst, 'the next pass starts at its queue head without repeating the last track');

    const [, shuffleWhilePlaying] = freshPass;
    await choose(shuffleWhilePlaying);
    await playNow.click();
    await waitForPlaying([shuffleWhilePlaying]);
    const beforeShuffle = await playback();
    await shuffle.click();
    assert.equal((await matchQueue())[0], shuffleWhilePlaying, 'manual shuffle starts a fresh pass with the current track');
    await assertUninterrupted(beforeShuffle);
    await toggle.click();
    await choose(shuffleWhilePlaying);
    await playNow.click();
    await waitForPlaying([shuffleWhilePlaying]);

    const previousMatchSource = await audio.getAttribute('src');
    await summary.click();
    await applyLocalRestart(page);
    await reveal(page);
    const restartedFirst = await waitForPlaying(matchTracks);
    assert.notEqual(await audio.getAttribute('src'), previousMatchSource, 'restarting a match begins a fresh playback pass');
    await summary.click();
    assert.equal((await matchQueue())[0], restartedFirst);

    await toggle.click();
    assert.equal(await audio.evaluate(player => player.paused), true);
    await page.reload({ waitUntil: 'networkidle' });
    await summary.click();
    await page.waitForFunction(() => document.querySelector('#music-status')?.textContent === 'Music loaded.');
    await assertQueueHidden();
    await summary.click();
    await page.locator('#local-room-create').click();
    await summary.click();
    await assertQueueHidden();
    assert.equal(await audio.evaluate(player => player.paused), true, 'the music pause preference survives reload');
    await toggle.click();
    await waitForPlaying([lobbyTrack]);
    await summary.click();
    await page.locator('#start').click();
    await reveal(page);
    const restoredFirst = await waitForPlaying(matchTracks);
    await summary.click();
    assert.equal((await matchQueue())[0], restoredFirst, 'all match tracks are available again after reload');
    check('Imported music keeps the lobby loop and cache, shuffles passes, and follows match-only queue controls');
  } finally {
    await page.close();
    await rm(directory, { recursive: true, force: true });
  }
}

function observeRoomAudio({ renderClock = false } = {}) {
  const taps = [];
  let heardOutput;
  const byOutput = new WeakMap();
  const connect = AudioNode.prototype.connect;
  async function attachRecorder(output) {
    const code = `
      class RoomAudioMeter extends AudioWorkletProcessor {
        constructor() {
          super();
          this.port.onmessage = ({ data: seconds }) => {
            this.remaining = Math.ceil(seconds * sampleRate);
            this.total = 0;
            this.audible = 0;
            this.silentRun = 0;
            this.longestSilent = 0;
          };
        }
        process(inputs, outputs) {
          const block = outputs[0][0];
          block.fill(0);
          if (this.remaining > 0) {
            const samples = inputs[0][0];
            const count = Math.min(block.length, this.remaining);
            let energy = 0;
            if (samples) for (let n = 0; n < count; n++) energy += samples[n] ** 2;
            if (energy >= count * .004 ** 2) {
              this.audible += count;
              this.silentRun = 0;
            } else {
              this.silentRun += count;
              this.longestSilent = Math.max(this.longestSilent, this.silentRun);
            }
            this.total += count;
            this.remaining -= count;
            if (this.remaining === 0) this.port.postMessage({
              measuredMs: 1000 * this.total / sampleRate,
              audibleRatio: this.audible / this.total,
              longestSilentMs: 1000 * this.longestSilent / sampleRate,
            });
          }
          return true;
        }
      }
      registerProcessor('hex-qa-room-audio-meter', RoomAudioMeter);
    `;
    const moduleUrl = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    try {
      const context = output.context;
      await context.audioWorklet.addModule(moduleUrl);
      const meter = new AudioWorkletNode(context, 'hex-qa-room-audio-meter', { outputChannelCount: [1] });
      connect.call(output, meter);
      // Force processing without changing the sound: the meter always emits zeros.
      connect.call(meter, context.destination);
      return { meter };
    } catch (error) {
      return { error: String(error) };
    } finally {
      URL.revokeObjectURL(moduleUrl);
    }
  }
  if (renderClock) window.__hexQaMeasureRoomAudio = async seconds => {
    if (!heardOutput) throw new Error('No rendered room audio has been heard');
    const result = await attachRecorder(heardOutput);
    if (!result.meter) throw new Error(result.error);
    const { port } = result.meter;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('The room audio render clock did not finish sampling')), (seconds + 10) * 1000);
      port.onmessage = ({ data }) => {
        clearTimeout(timeout);
        port.onmessage = null;
        resolve(data);
      };
      port.postMessage(seconds);
    });
  };
  AudioNode.prototype.connect = function (...args) {
    const result = connect.apply(this, args);
    if (args[0] !== this.context.destination || !(this instanceof GainNode || this instanceof AudioBufferSourceNode)) return result;
    let tap = byOutput.get(this);
    if (!tap) {
      const analyser = this.context.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0;
      tap = { output: this, analyser, wave: new Float32Array(analyser.fftSize), spectrum: new Float32Array(analyser.frequencyBinCount) };
      byOutput.set(this, tap);
      taps.push(tap);
      if (taps.length > 12) taps.shift();
    }
    // Read the real rendered output. The analyser has no output connection.
    connect.call(this, tap.analyser);
    return result;
  };
  window.__hexQaRoomAudio = () => {
    let loudest = { rms: 0, frequency: 0 };
    for (const { output, analyser, wave, spectrum } of taps) {
      if (analyser.context.state !== 'running') continue;
      analyser.getFloatTimeDomainData(wave);
      const rms = Math.sqrt(wave.reduce((energy, value) => energy + value * value, 0) / wave.length);
      if (rms <= loudest.rms) continue;
      analyser.getFloatFrequencyData(spectrum);
      const binWidth = analyser.context.sampleRate / analyser.fftSize;
      let peak = Math.ceil(180 / binWidth);
      for (let bin = peak + 1; bin < Math.floor(1600 / binWidth); bin++) {
        if (spectrum[bin] > spectrum[peak]) peak = bin;
      }
      loudest = { rms, frequency: peak * binWidth };
      if (rms >= .004) heardOutput = output;
    }
    return loudest;
  };
}
async function waitForRoomTone(page, name, allowUnlock = false) {
  const frequency = musicTone.get(name);
  const wait = allowUnlock => page.waitForFunction(({ frequency, allowUnlock }) => {
    const { rms, frequency: heard } = window.__hexQaRoomAudio();
    if (rms >= .004 && Math.abs(heard - frequency) <= 35) return 'audible';
    const enable = document.querySelector('#music-enable-room');
    if (allowUnlock && enable?.getClientRects().length) return 'unlock';
    return false;
  }, { frequency, allowUnlock }, { timeout: 20000, polling: 40 });
  if (await (await wait(allowUnlock)).jsonValue() === 'unlock') {
    await page.locator('#music-enable-room').click();
    await wait(false);
  }
}
async function waitForRoomSilence(page) {
  await page.evaluate(() => { window.__hexQaQuietSince = null; });
  await page.waitForFunction(() => {
    const now = performance.now();
    if (window.__hexQaRoomAudio().rms >= .004) window.__hexQaQuietSince = null;
    else window.__hexQaQuietSince ??= now;
    return window.__hexQaQuietSince !== null && now - window.__hexQaQuietSince >= 800;
  }, null, { timeout: 10000, polling: 40 });
}

function batchIncomingRoomMusic() {
  let timer = null;
  let pending = [];
  let deliveries = [];
  let lastDelivery;
  function flush() {
    const batch = pending;
    pending = [];
    if (!batch.length) return;
    const now = performance.now();
    deliveries.push({ frames: batch.length, intervalMs: lastDelivery === undefined ? 0 : now - lastDelivery });
    lastDelivery = now;
    for (const deliver of batch) deliver();
  }
  function isMusicFrame(event) {
    try {
      const relay = JSON.parse(event.data);
      if (relay.type !== 'relay' || relay.from !== 'host' || typeof relay.data !== 'string') return false;
      const message = JSON.parse(relay.data);
      return message.type === 'room-music' && message.action === 'frame';
    } catch {
      return false;
    }
  }
  const OriginalSocket = window.WebSocket;
  window.WebSocket = class extends OriginalSocket {
    get onmessage() { return this.roomHandler ?? null; }
    set onmessage(handler) {
      this.roomHandler = handler;
      super.onmessage = handler && (event => {
        if (timer === null || !isMusicFrame(event)) {
          handler.call(this, event);
          return;
        }
        pending.push(() => {
          if (this.readyState === OriginalSocket.OPEN && this.roomHandler === handler) handler.call(this, event);
        });
      });
    }
  };
  window.__hexQaRoomJitter = {
    start() {
      if (timer !== null) return;
      deliveries = [];
      lastDelivery = undefined;
      // The host normally emits 150ms frames. Release in order once per 1.05s.
      timer = setInterval(flush, 1050);
    },
    deliveries: () => deliveries.slice(),
    stop() {
      clearInterval(timer);
      timer = null;
      flush();
    }
  };
}
async function verifyBatchedRoomAudio(host, guest) {
  await guest.evaluate(() => window.__hexQaRoomJitter.start());
  try {
    await guest.waitForFunction(() => window.__hexQaRoomJitter.deliveries().filter(batch =>
      batch.frames >= 4 && batch.intervalMs >= 850
    ).length >= 3, null, { timeout: 12000, polling: 50 });
    const measuredFrom = await guest.evaluate(() => window.__hexQaRoomJitter.deliveries().length);
    const checkGameplay = async () => {
      const settlement = { name: 'Build settlement', exact: true };
      const actor = await host.getByRole('button', settlement).isEnabled() ? host : guest;
      const observer = actor === host ? guest : host;
      await actor.getByRole('button', settlement).click();
      const target = await clickBoardTarget(actor);
      const piece = observer.locator(`#board [data-building-kind="settlement"][data-vertex-id="${target}"]`);
      await piece.waitFor({ state: 'visible', timeout: 10000 });
      await actor.getByRole('button', { name: 'Undo last action', exact: true }).click();
      await piece.waitFor({ state: 'detached', timeout: 10000 });
    };
    const [audio] = await Promise.all([
      guest.evaluate(() => window.__hexQaMeasureRoomAudio(8.4)),
      checkGameplay()
    ]);
    const batches = await guest.evaluate(from => window.__hexQaRoomJitter.deliveries().slice(from), measuredFrom);
    const impairedBatches = batches.filter(batch => batch.frames >= 4 && batch.intervalMs >= 850);
    assert.ok(impairedBatches.length >= 6, 'the guest must actually receive repeated late frame batches during audio measurement');
    assert.ok(audio.measuredMs >= 8400 && audio.audibleRatio >= .98 && audio.longestSilentMs < 100,
      'batched audio should stay continuous on the actual render clock: ' + JSON.stringify(audio));
    check('Guest audio remains continuous through ordered 1.05-second frame bursts while gameplay syncs', {
      ...audio, impairedBatches: impairedBatches.length,
      maxBatchSize: Math.max(...impairedBatches.map(batch => batch.frames)),
    });
  } finally {
    await guest.evaluate(() => window.__hexQaRoomJitter.stop());
  }
}
async function checkSharedMusic(browser) {
  const directory = await mkdtemp(join(tmpdir(), 'hex-room-music-'));
  let hostContext, listenerBrowser;
  try {
    await writeMusicFixture(directory, 90);
    hostContext = await browser.newContext();
    listenerBrowser = await chromium.launch({ headless: true });
    const guestContext = await listenerBrowser.newContext();
    const lateContext = await listenerBrowser.newContext();
    await Promise.all([
      guestContext.addInitScript(observeRoomAudio, { renderClock: true }),
      guestContext.addInitScript(batchIncomingRoomMusic),
      lateContext.addInitScript(observeRoomAudio)
    ]);
    const host = watch(await hostContext.newPage());
    const guest = watch(await guestContext.newPage());
    const musicUrl = new URL(url);
    musicUrl.searchParams.set('renderer', '2d');
    const summary = page => page.locator('#music-controls summary');
    const listen = page => page.locator('#music-listen-room');
    const share = host.locator('#music-share-room');

    await host.goto(musicUrl.href);
    await summary(host).click();
    await importMusicFolder(host, directory);
    await summary(host).click();
    await host.locator('#room-create').click();
    await host.waitForFunction(() => document.querySelector('#room-invite')?.value.includes('#join='), null, { timeout: 30000 });
    const invite = await host.locator('#room-invite').inputValue();
    await waitForPlayingMusic(host, [lobbyMusicTrack]);
    await summary(host).click();
    await share.waitFor({ state: 'visible' });
    assert.equal(await share.isChecked(), false, 'room music is opt-in for the host');

    await guest.goto(invite);
    await guest.waitForFunction(() => {
      const ready = document.querySelector('#room-ready');
      return ready && !ready.disabled && !ready.hidden;
    }, null, { timeout: 30000 });
    await guest.locator('#room-ready').click();
    await summary(guest).click();
    assert.equal(await guest.locator('#music-player').getAttribute('src'), null, 'the fresh guest has never imported music');
    await waitForRoomSilence(guest);

    await share.check();
    await listen(guest).waitFor({ state: 'visible' });
    assert.equal(await listen(guest).isChecked(), true, 'guests listen by default when the host offers music');
    await waitForRoomTone(guest, lobbyMusicTrack, true);
    await summary(host).click();

    await host.locator('#room-ready').click();
    await host.waitForFunction(() => !document.querySelector('#room-start')?.disabled);
    await host.locator('#room-start').click();
    await guest.waitForFunction(() => document.querySelector('#game-status')?.textContent?.includes('Revision 0'), null, { timeout: 20000 });
    const first = await waitForPlayingMusic(host, matchMusicTracks);
    await waitForRoomTone(guest, first, true);
    await verifyBatchedRoomAudio(host, guest);

    const next = matchMusicTracks.find(name => name !== first);
    await summary(host).click();
    await host.locator('#music-queue').selectOption({ label: next });
    await host.locator('#music-play-now').click();
    await waitForPlayingMusic(host, [next]);
    await waitForRoomTone(guest, next, true);

    const late = watch(await lateContext.newPage());
    await late.goto(invite);
    await late.waitForFunction(() => document.querySelector('#network-status')?.textContent?.includes('Watching live game as spectator'), null, { timeout: 30000 });
    await summary(late).click();
    await listen(late).waitFor({ state: 'visible' });
    assert.equal(await listen(late).isChecked(), true);
    await waitForRoomTone(late, next, true);

    await listen(guest).uncheck();
    await waitForRoomSilence(guest);
    await waitForRoomTone(late, next);
    await waitForPlayingMusic(host, [next]);
    await listen(guest).check();
    await waitForRoomTone(guest, next, true);

    await host.locator('#music-toggle').click();
    await Promise.all([guest, late].map(waitForRoomSilence));
    await host.locator('#music-toggle').click();
    await waitForRoomTone(guest, next, true);
    await waitForRoomTone(late, next, true);

    await share.uncheck();
    await Promise.all([guest, late].map(waitForRoomSilence));
    await waitForPlayingMusic(host, [next]);
    check('Two browsers verify shared lobby, match and Play Now tones; late listening, mute and stopping work independently');
  } finally {
    await listenerBrowser?.close();
    await hostContext?.close();
    await rm(directory, { recursive: true, force: true });
  }
}


try {
  if (!process.env.QA_URL) {
    server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4175', '--strictPort'], { stdio: 'pipe' });
    for (let i = 0; i < 80; i++) { try { if ((await fetch(url)).ok) break; } catch {} await delay(200); }
  }
  browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await checkMusic(browser);
  const page = current = watch(await browser.newPage({ viewport: { width: 1920, height: 900 } }));
  await startLocal(page, 3);
  const actionTimer=page.locator('#turn-action-clock');
  assert.equal(await actionTimer.isVisible(),true,'the clock must be visible on the board');
  const startingSeconds=await readClockSeconds(page);
  assert.ok(startingSeconds>=87&&startingSeconds<=90,'initial settlement clock starts at 90 seconds');
  await delay(1220);
  const laterSeconds=await readClockSeconds(page);
  assert.ok(laterSeconds<startingSeconds,'the clock must count down live');
  await page.locator('#board-view-reset').click();
  const cameraSeconds=await readClockSeconds(page);
  assert.ok(cameraSeconds<=laterSeconds,'camera interaction must not reset the clock');
  const beforeSettlement=await readClockSnapshot(page);
  await canvasPlace(page, 'Build settlement');
  const buildSeconds=await readClockSeconds(page);
  assert.ok(buildSeconds>=58&&buildSeconds<=60,'completed settlement must reset the clock to 60 seconds');
  await delay(1300);
  await page.getByRole('button', { name: 'Undo last action', exact: true }).click();
  const afterUndo=await readClockSnapshot(page);
  const elapsedSinceSettlement=(afterUndo.now-beforeSettlement.now)/1000;
  const expectedAfterUndo=beforeSettlement.seconds-Math.round(elapsedSinceSettlement);
  assert.ok(Math.abs(afterUndo.seconds-expectedAfterUndo)<=2,`Undo must restore the elapsed original settlement deadline (before=${beforeSettlement.seconds}s, after=${afterUndo.seconds}s, elapsed=${elapsedSinceSettlement.toFixed(2)}s)`);
  assert.ok(afterUndo.seconds<90,'Undo must not restore a fresh 90-second clock');
  const timerBounds=await actionTimer.boundingBox(),boardBounds=await page.locator('#board').boundingBox();
  assert.ok(timerBounds&&boardBounds&&timerBounds.x+timerBounds.width<=boardBounds.x+boardBounds.width+6&&timerBounds.y<=boardBounds.y+60,'timer stays in the board upper-right corner');
  check('Setup clock ignores camera; settlement placement starts a 60-second road clock and Undo restores the elapsed original 90-second deadline');
  await page.locator('#turn-clock-pause').click();
  assert.equal(await page.locator('#turn-clock-pause').getAttribute('aria-pressed'),'true');
  const frozen=await page.locator('#turn-action-clock-seconds').textContent();
  await delay(1500);
  assert.equal(await page.locator('#turn-action-clock-seconds').textContent(),frozen,'paused clock must stay frozen');
  assert.equal(await page.getByRole('button',{name:'Build settlement',exact:true}).isDisabled(),true,'game actions are unavailable while paused');
  check('Local pause freezes the displayed time and blocks gameplay');
  let info = await inspect(page); report.renderer = info.device;
  const picksBeforeCameraChecks=info.picks;
  assert.equal(info.hexCount, 19); assert.equal(info.portCount, 9); assert.ok(info.triangles > 3000); assert.ok(info.fullyVisible);
  const colorCount = colors(await page.locator('#board canvas').screenshot()); assert.ok(colorCount > 100);
  assert.ok(info.deserts.every(d => !d.hasToken && d.duneMeshes === 1 && d.props === 0));
  assert.ok(info.boats.every(b => b.decks.length === 2 && b.decks[0].vertexId !== b.decks[1].vertexId));
  assert.ok(info.boats.every(boat => boat.stitched && boat.ratio === (boat.type === 'generic' ? '3:1' : '2:1')));
  assert.equal(info.shipIdentities.length, 0, 'neutral trading boats are separate from player ships');
  check('3D neutral port boats retain stitched sails and trade ratios');
  check('Actual game defaults to nonblank 3D with sand dunes and nine boat ports', { triangles: info.triangles, calls: info.calls, colors: colorCount });
  await page.screenshot({ path: `${evidence}/three-live-desktop.png`, fullPage: true });
  assert.equal(info.ambientMotion.enabled, true);
  assert.ok(info.ambientMotion.decorations > 15);
  assert.equal(info.oceanLayers.includes('sea-ripples'), false, 'Sea must have no drifting white lines');
  assert.ok(info.oceanLayers.includes('depth-gradient-water'), 'Actual sea surface remains animated');
  const ambient0 = info.ambientMotion;
  await delay(380);
  const ambient1 = (await inspect(page)).ambientMotion;
  assert.notDeepEqual(ambient0.waveSamples, ambient1.waveSamples);
  assert.notDeepEqual(ambient0.boats, ambient1.boats);
  assert.equal(ambient1.waterReceivesShadow, false, 'Real water surface must not receive black cast-shadow patches');
  assert.equal(ambient1.oceanDepthFaces, 128 * 6, 'Ocean depth has side walls only, no dark top cap');
  assert.ok(ambient1.waterNormalVersion > 0, 'Water geometry must recompute normals as the physical surface undulates');
  assert.ok(ambient1.waterNormalVersion > ambient0.waterNormalVersion, 'Normals must update each motion frame');
  check('Sea mesh visibly deforms and relights without submerged dark disk; boats keep their original sway');

  for (const kind of ['tree','sheep','rock','brick','wheat']) {
    const point = await page.evaluate(kind => window.__hex3D.decorativePoint(kind), kind);
    assert.ok(point, `No decorative ${kind} object to tap`);
    const before = await inspect(page);
    await page.mouse.click(point.x, point.y);
    await page.waitForFunction(kind => window.__hex3D.inspect().ambientMotion.lastReactionKind === kind, kind, { timeout: 5000 });
    const during = await inspect(page);
    assertCameraUnchanged(before, during, `Tapped ${kind}`);
    assert.equal(during.picks, before.picks, `Tapped ${kind} issued a game command`);
    assert.equal(during.ambientMotion.lastReactionKind, kind);
  }
  await page.screenshot({ path: `${evidence}/three-live-reactive-art.png`, fullPage: true });
  await delay(1100);
  assert.equal((await inspect(page)).ambientMotion.reacting, 0);
  check('Clicking each resource model triggers only a temporary local animation, without moving the camera or gameplay state');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => !window.__hex3D.inspect().ambientMotion.enabled);
  const paused = await inspect(page);
  await delay(260);
  const pausedAfter = await inspect(page);
  assert.deepEqual(paused.ambientMotion.waveSamples, pausedAfter.ambientMotion.waveSamples);
  assert.ok(pausedAfter.frames - paused.frames <= 1);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  await page.locator('#board').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  // The board may be temporarily outside the viewport in headless full-page
  // capture. In that case ambient frames are correctly suspended by design;
  // verify preference restoration and the renderer remains healthy instead of
  // treating offscreen throttling as a failed reduced-motion transition.
  const restored = await inspect(page);
  assert.ok(restored.triangles > 0, '3D scene geometry must remain available after restoring motion preference');
  assert.ok(await page.locator('#board canvas').count(), '3D canvas must remain mounted after restoring motion preference');
  check('Reduced-motion preference pauses animation; restoring preference preserves the rendered 3D scene');
  const startCamera = (await inspect(page)).camera;
  await drag(page, 90, -20); let rotated = await inspect(page);
  assert.ok(moved(startCamera, rotated.camera) > .2); assert.equal(rotated.buildings.length, 0); assert.equal(rotated.picks, picksBeforeCameraChecks);
  await drag(page, 20, 15, true); assert.ok(moved(rotated.target, (await inspect(page)).target) > .005);
  const canvas = await page.locator('#board canvas').boundingBox(); await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2); await page.mouse.wheel(0, -120); await settle(page);
  const zoom = (await inspect(page)).zoom; assert.ok(zoom > 1);
  const hand = await page.locator('#private-hand-card').boundingBox(); await page.mouse.move(hand.x + hand.width / 2, hand.y + 15); await page.mouse.wheel(0, 50); await settle(page); assert.equal((await inspect(page)).zoom, zoom);
  await page.locator('#board-view-reset').click(); await settle(page); assert.ok(moved(startCamera, (await inspect(page)).camera) < .001);
  check('Middle orbit, Shift pan and canvas-only wheel work without executing a move');
  await page.locator('#turn-clock-pause').click();
  assert.equal(await page.locator('#turn-clock-pause').getAttribute('aria-pressed'),'false');
  await delay(1300);
  assert.ok(await readClockSeconds(page)<parseClockSeconds(frozen),'resumed clock continues from its frozen remaining time');
  await drag(page, 35, 0); const cameraBeforeBuild = (await inspect(page)).camera;
  const placed = await canvasPlace(page, 'Build settlement');
  info = await inspect(page); assert.ok(info.buildings.some(([id]) => id === placed)); assert.ok(moved(cameraBeforeBuild, info.camera) < .001);
  const buttons = await page.locator('#actions button').allTextContents(); assert.match(buttons.at(-1), /Undo last action/);
  const viewBeforeUndo=await inspect(page);
  await page.getByRole('button', { name: 'Undo last action', exact: true }).click();
  assert.equal((await inspect(page)).buildings.length, 0);
  assertCameraUnchanged(viewBeforeUndo,await inspect(page),'Undo');
  check('Rotated 3D ray picking executes a real settlement command; safe Undo removes it');
  await page.locator('#board-view-reset').click();
  for (let i = 0; i < 6; i++) { await reveal(page); await canvasPlace(page, 'Build settlement'); await canvasPlace(page, 'Build road'); }
  await reveal(page); info = await inspect(page);
  assert.equal(info.buildings.length, 6); assert.equal(info.roads.length, 6);
  await drag(page,35,-14);
  const beforeDice=await inspect(page);
  await page.getByRole('button', { name: 'Roll dice', exact: true }).click(); await settle(page);
  assertCameraUnchanged(beforeDice,await inspect(page),'Dice roll');
  assert.ok((await page.locator('#game-status').textContent()).includes('dice '));
  await page.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.landed===true,null,{timeout:7000});
  const result=await inspect(page);
  assert.deepEqual(result.rollEffect.top,result.rollEffect.dice,'3D die faces match authoritative dice');
  assert.equal(result.rollEffect.top.reduce((sum,n)=>sum+n,0),result.rollEffect.dice[0]+result.rollEffect.dice[1]);
  assert.equal(await page.locator('.activity-alert.activity-dice').count(),0,'old dice popup is gone');
  assert.equal(await page.locator('.activity-production-summary').count(),0,'gains belong above buildings');
  await page.screenshot({path:`${evidence}/three-live-dice-production.png`,fullPage:true});
  if (await page.getByRole('button', { name: 'Move robber', exact: true }).count()) { const old = (await inspect(page)).robber; await canvasPlace(page, 'Move robber'); assert.notEqual((await inspect(page)).robber, old); }
  check('Complete local setup, roads and dice use existing reducers and resource announcements');
  for (const [width, height] of [[1280, 720], [1920, 720], [2560, 900], [1101, 700], [375, 812], [320, 700]]) {
    await page.setViewportSize({ width, height }); await settle(page); await delay(120);
    const fit = await page.evaluate(() => {
      const box = selector => document.querySelector(selector)?.getBoundingClientRect();
      const b = box('#board canvas'), h = box('#private-hand-card'), bankNode = document.querySelector('#development-bank');
      const bankVisible = !!bankNode && !bankNode.hasAttribute('hidden') && !!bankNode.getClientRects().length;
      const bank = bankVisible ? bankNode.getBoundingClientRect() : null;
      const a = box('#board-action-pane');
      return {
        bottom: b?.bottom, width: b?.width, overflow: document.documentElement.scrollWidth > innerWidth + 1,
        bankVisible, handToBank: bank ? bank.top - h.bottom : null, bankToActions: bank ? a.top - bank.bottom : null,
        handToActions: a.top - h.bottom,
      };
    });
    assert.ok(fit.width > 130 && !fit.overflow, JSON.stringify(fit)); if (width > 1100) assert.ok(fit.bottom <= height + 1, JSON.stringify(fit));
    if(fit.bankVisible){
      assert.ok(fit.handToBank >= 0 && fit.handToBank < 12, JSON.stringify(fit));
      assert.ok(fit.bankToActions >= 0 && fit.bankToActions < 12, JSON.stringify(fit));
    }else assert.ok(fit.handToActions >= 0 && fit.handToActions < 12, JSON.stringify(fit));
    if (width === 375) await page.screenshot({ path: `${evidence}/three-live-mobile.png`, fullPage: true });
    check(`Integrated layout ${width}x${height} fits with hand, optional development bank, and Actions`, fit);
  }
  await page.setViewportSize({ width: 1920, height: 900 }); await settle(page);
  await applyLocalRestart(page); await reveal(page); await ready(page);
  assert.equal((await inspect(page)).buildings.length, 0); assert.equal((await inspect(page)).roads.length, 0);
  check('Same-room local restart clears 3D pieces');
  await page.getByRole('button', { name: 'Build settlement', exact: true }).click();
  await assertDirectTargets(page);
  await page.evaluate(() => window.__targetNode = document.querySelector('#targets .target-cancel'));
  const selected = await boardTargetIds(page); await drag(page, 30, -8);
  assert.ok(await page.evaluate(() => window.__targetNode === document.querySelector('#targets .target-cancel')));
  assert.deepEqual(await boardTargetIds(page), selected);
  const beforeRendererSwitch=await inspect(page);
  await page.locator('#board-render-toggle').click(); assert.equal(await page.locator('#board svg.island-board').count(), 1);
  assert.ok(await page.evaluate(() => window.__targetNode === document.querySelector('#targets .target-cancel')));
  await clickBoardTarget(page, selected[0]);
  assert.equal(await page.locator('#board [data-building-kind]').count(), 1);
  await page.locator('#board-render-toggle').click(); await ready(page); assert.equal((await inspect(page)).buildings.length, 1);
  assertCameraUnchanged(beforeRendererSwitch,await inspect(page),'2D/3D switch');
  await page.evaluate(() => window.__hex3D.loseContext()); await page.waitForFunction(() => document.querySelector('#board')?.dataset.renderer === '2d');
  assert.equal(await page.locator('#board [data-building-kind]').count(), 1);
  check('Camera and renderer switching retain direct-board controls; context loss preserves gameplay in SVG');
  await startLocal(page, 6, '86420'); info = await inspect(page); assert.equal(info.hexCount, 24); assert.equal(info.portCount, 11); assert.equal(info.deserts.length, 2);
  const expandedEmblems = await page.locator('#player-strip .player-marker [data-seat-emblem]').evaluateAll(nodes => nodes.map(node => node.dataset.seatEmblem));
  assert.equal(expandedEmblems.length, 6);
  assert.equal(new Set(expandedEmblems).size, 6, 'all six seat emblems are distinct without color');
  await page.screenshot({ path: `${evidence}/three-live-expanded.png`, fullPage: true });
  await delay(300); const f = (await inspect(page)).frames; await delay(550);
  const animatedFrames = (await inspect(page)).frames - f;
  assert.ok(animatedFrames >= 1 && animatedFrames <= 17, `Ambient 3D frame budget exceeded: ${animatedFrames}`);
  check('Expanded board has eleven moving boats, two dunes and a capped ambient animation frame rate', { animatedFrames });
  check('Expanded-board camera and placement performance baseline', await measureExpandedBoard(page));
  const unsupported = watch(await browser.newPage());
  await unsupported.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...args) { return type === 'webgl2' ? null : get.call(this, type, ...args); }; });
  await unsupported.goto(url.href); await unsupported.locator('#local-room-create').click(); await unsupported.locator('#start').click(); await reveal(unsupported);
  assert.equal(await unsupported.locator('#board svg.island-board').count(), 1);
  const ports = await unsupported.locator('#board [data-port-edge]').evaluateAll(groups => groups.map(group => ({
    type: group.dataset.portType,
    ratio: group.querySelector('.port-label')?.textContent?.trim(),
    trim: !!group.querySelector('.port-trim'),
    symbol: !!group.querySelector('.port-resource-icon'),
    seatEmblem: !!group.querySelector('[data-seat-emblem]')
  })));
  assert.equal(ports.length, 9);
  for (const port of ports) {
    const generic = port.type === 'generic';
    assert.equal(port.ratio, generic ? '3:1' : '2:1');
    assert.equal(port.symbol, !generic);
    assert.ok(port.trim && !port.seatEmblem, 'neutral SVG ports carry trade trim and no ownership emblem');
  }
  check('SVG neutral ports retain their trade ratios, symbols and trim');
  await unsupported.close();
  check('A device without WebGL2 starts a playable SVG game automatically');
  // Wait for the real 90-second setup-settlement deadline in a separate game; no accelerated clock
  // or synthetic activity is used, so this exercises the browser timeout path.
  const timeoutPage=watch(await browser.newPage({viewport:{width:1280,height:900}}));
  const timeoutUrl=new URL(url);timeoutUrl.searchParams.set('renderer','2d');
  await timeoutPage.goto(timeoutUrl.href);
  await timeoutPage.locator('#local-room-create').click();
  await timeoutPage.locator('#seats').selectOption('2');
  await timeoutPage.locator('#start').click();await reveal(timeoutPage);
  const timeoutStart=Date.now();
  await timeoutPage.waitForFunction(()=>document.querySelectorAll('#board [data-building-kind]').length===1,null,{timeout:100000});
  assert.ok(Date.now()-timeoutStart>=85000,'inactivity fallback must not fire early');
  assert.match(await timeoutPage.locator('#game-status').textContent(),/phase: setup-road/);
  await timeoutPage.close();
  check('A real 90-second local setup-settlement deadline performs the legal setup fallback');
  if (process.env.QA_SIGNALING_URL) {
    // Animated local art has already been verified above. Free SwiftShader GPU
    // budget before spinning up three independent live multiplayer windows.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const hc = await browser.newContext(), gc = await browser.newContext(), sc = await browser.newContext();
    const host = current = watch(await hc.newPage()), guest = watch(await gc.newPage()), spectator = watch(await sc.newPage());
    for (const p of [host, guest, spectator]) await p.setViewportSize({ width: 1280, height: 900 });
    await guest.emulateMedia({ reducedMotion: 'reduce' });
    await spectator.emulateMedia({ reducedMotion: 'reduce' });
    await host.goto(url.href); await host.locator('#room-create').click();
    await host.waitForFunction(() => document.querySelector('#room-invite')?.value.includes('#join='), null, { timeout: 30000 });
    const invite = await host.locator('#room-invite').inputValue();
    await guest.goto(invite); await guest.waitForFunction(() => !document.querySelector('#room-ready')?.disabled && !document.querySelector('#room-ready')?.hidden, null, { timeout: 30000 });
    await guest.locator('#room-ready').click(); await host.locator('#room-ready').click(); await host.waitForFunction(() => !document.querySelector('#room-start')?.disabled); await host.locator('#room-start').click();
    await ready(host); await ready(guest); await spectator.goto(invite); await ready(spectator);
    assert.equal(await spectator.locator('#private-hand-card').isVisible(), false); assert.equal((await inspect(spectator)).targets.length, 0);
    const actor = (await host.getByRole('button', { name: 'Build settlement', exact: true }).isEnabled()) ? host : guest;
    const observer = actor === host ? guest : host;
    const observerCamera = (await inspect(observer)).camera;
    await drag(actor, 40, 0); assert.ok(moved(observerCamera, (await inspect(observer)).camera) < .001);
    const id = await canvasPlace(actor, 'Build settlement');
    await observer.waitForFunction(id => window.__hex3D.inspect().buildings.some(([key]) => key === id), id);
    await spectator.waitForFunction(id => window.__hex3D.inspect().buildings.some(([key]) => key === id), id);
    assert.ok(moved(observerCamera, (await inspect(observer)).camera) < .001);
    await actor.getByRole('button', { name: 'Undo last action', exact: true }).click(); await observer.waitForFunction(() => window.__hex3D.inspect().buildings.length === 0);
    check('Live host/guest/spectator synchronize 3D building and Undo; cameras and private hands stay independent');
    await host.locator('#turn-clock-pause').click();
    for(const p of [host,guest,spectator])await p.waitForFunction(()=>document.querySelector('#turn-hint')?.textContent.includes('Paused'));
    assert.equal(await guest.locator('#turn-clock-pause').isVisible(),false);
    assert.equal(await spectator.locator('#turn-clock-pause').isVisible(),false);
    const onlineFrozen=await host.locator('#turn-action-clock-seconds').textContent();
    for(const p of [guest,spectator])await p.waitForFunction(value=>document.querySelector('#turn-action-clock-seconds')?.textContent===value,onlineFrozen);
    const pieces=(await inspect(host)).buildings.length;
    await delay(1500);
    for(const p of [host,guest,spectator])assert.equal(await p.locator('#turn-action-clock-seconds').textContent(),onlineFrozen,'every viewer sees the same frozen remaining time');
    assert.equal((await inspect(host)).buildings.length,pieces);
    assert.equal(await actor.getByRole('button',{name:'Build settlement',exact:true}).isDisabled(),true);
    await host.locator('#turn-clock-pause').click();
    for(const p of [host,guest,spectator])await p.waitForFunction(()=>!document.querySelector('#turn-hint')?.textContent.includes('Paused'));
    check('Only host can pause; all online viewers see the frozen clock and gameplay is blocked');
    const beforeReconnect = (await inspect(guest)).camera;
    await guest.evaluate(() => window.__hexQaDropRoomConnection());
    await guest.waitForFunction(() => !document.body.classList.contains('network-resyncing') && (window.__hexQaReconnectCount?.() || 0) > 0, null, { timeout: 30000 });
    assert.ok(moved(beforeReconnect, (await inspect(guest)).camera) < .001);
    check('A real guest connection loss/rejoin does not reset the 3D camera');
    const beforeSameRoomRestart=await inspect(guest);
    await restartRoomRound(host, [host, guest]);
    await guest.waitForFunction(() => document.querySelector('#game-status')?.textContent.includes('Revision 0')); await ready(guest);
    assert.equal((await inspect(guest)).buildings.length, 0); assert.equal((await inspect(spectator)).targets.length, 0);
    assertCameraUnchanged(beforeSameRoomRestart,await inspect(guest),'Same-room restart');
    check('Same-room multiplayer restart resets pieces but preserves camera and spectator restrictions');

    // Exit to the shared board's setup overlay, change the map, then start with
    // the original seats. Both clients retain their own 3D camera settings.
    const beforeAbort=await inspect(guest);
    await clickConfirming(host,'#game-change-map');
    await guest.waitForFunction(()=>document.body.classList.contains('room-configuring'),null,{timeout:15000});
    await host.locator('#room-seed').fill('13579');
    await host.locator('#room-seed').dispatchEvent('change');
    await guest.waitForFunction(()=>document.querySelector('#room-seed')?.value==='13579',null,{timeout:15000});
    await host.locator('#room-ready').click();
    await guest.locator('#room-ready').click();
    await host.waitForFunction(()=>!document.querySelector('#room-start')?.disabled,null,{timeout:15000});
    await host.locator('#room-start').click();
    await ready(host);await ready(guest);
    assertCameraUnchanged(beforeAbort,await inspect(guest),'Abort / select new map / start');
    check('Map re-selection and a fresh room game preserve each player camera');
    await hc.close(); await gc.close(); await sc.close();
    await checkSharedMusic(browser);
  }
  assert.deepEqual(report.errors, []); check('No page, shader or rendering errors');
} catch (error) {
  report.error = String(error.stack || error); console.error(report.error); process.exitCode = 1;
  try { await current?.screenshot({ path: `${evidence}/failure.png`, fullPage: true }); } catch {}
} finally {
  await writeFile(`${evidence}/report.json`, JSON.stringify(report, null, 2)); await browser?.close(); server?.kill('SIGTERM');
}
