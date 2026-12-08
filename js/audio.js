(function (global) {
  'use strict';

  var XmasApp = (global.XmasApp = global.XmasApp || {});

  var NOTE_FREQ = {
    G3: 196.00, A3: 220.00, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, 'F#4': 369.99, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, 'F#5': 739.99, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51, G6: 1567.98, A6: 1760.00
  };

  // Full arrangement of "We Wish You a Merry Christmas" in G major / 3/4 waltz time
  // Each entry: [beatOffset, melodyNote, bassNoteOrNull, durationBeats]
  // Total loop length = 48 beats (16 bars of 3/4)
  var MELODY_EVENTS = [
    // Pickup (beat 0)
    [0, 'D5', null, 1],
    // Bar 1: G - "We wish you a"
    [1, 'G5', 'G3', 1],
    [2, 'G5', 'D4', 0.5],
    [2.5, 'A5', null, 0.5],
    [3, 'G5', 'B4', 0.5],
    [3.5, 'F#5', null, 0.5],
    // Bar 2: C - "merry Christmas"
    [4, 'E5', 'C4', 1],
    [5, 'E5', 'G4', 1],
    [6, 'E5', 'C5', 1],
    // Bar 3: A7/D - "We wish you a"
    [7, 'A5', 'A3', 1],
    [8, 'A5', 'E4', 0.5],
    [8.5, 'B5', null, 0.5],
    [9, 'A5', 'G4', 0.5],
    [9.5, 'G5', null, 0.5],
    // Bar 4: D7 - "merry Christmas"
    [10, 'F#5', 'D4', 1],
    [11, 'D5', 'A4', 1],
    [12, 'D5', 'F#4', 1],
    // Bar 5: B7/Em - "We wish you a"
    [13, 'B5', 'B3', 1],
    [14, 'B5', 'F#4', 0.5],
    [14.5, 'C6', null, 0.5],
    [15, 'B5', 'A4', 0.5],
    [15.5, 'A5', null, 0.5],
    // Bar 6: Em - "merry Christmas"
    [16, 'G5', 'E4', 1],
    [17, 'E5', 'B4', 1],
    [18, 'D5', 'G4', 0.5],
    [18.5, 'D5', null, 0.5],
    // Bar 7: C - D7 - "and a happy new"
    [19, 'E5', 'C4', 1],
    [20, 'A5', 'D4', 1],
    [21, 'F#5', 'A4', 1],
    // Bar 8: G - "year!"
    [22, 'G5', 'G3', 2],
    [23, null, 'D4', 1],

    // Bridge (Section B): "Good tidings we bring to you and your kin"
    [24, 'D5', 'B4', 1],
    // Bar 9
    [25, 'G5', 'G3', 1],
    [26, 'G5', 'D4', 1],
    [27, 'G5', 'B4', 1],
    // Bar 10
    [28, 'F#5', 'D4', 2],
    [29, null, 'A4', 1],
    [30, 'F#5', 'F#4', 1],
    // Bar 11
    [31, 'G5', 'E4', 1],
    [32, 'F#5', 'B4', 1],
    [33, 'E5', 'G4', 1],
    // Bar 12
    [34, 'D5', 'D4', 2],
    [35, null, 'A4', 1],
    [36, 'A5', 'F#4', 1],
    // Bar 13: "Good tidings for Christmas"
    [37, 'B5', 'G3', 1],
    [38, 'A5', 'D4', 1],
    [39, 'G5', 'B4', 1],
    // Bar 14
    [40, 'D6', 'C4', 1],
    [41, 'D5', 'G4', 1],
    [42, 'D5', 'E4', 0.5],
    [42.5, 'D5', null, 0.5],
    // Bar 15: "and a happy new"
    [43, 'E5', 'C4', 1],
    [44, 'A5', 'D4', 1],
    [45, 'F#5', 'A4', 1],
    // Bar 16: "year!"
    [46, 'G5', 'G3', 2.2],
    [47, null, 'D4', 1]
  ];

  var LOOP_BEATS = 48;
  var BPM = 130;
  var SEC_PER_BEAT = 60 / BPM;
  var PENTATONIC_HIGH = ['C6', 'D6', 'E6', 'G6', 'A6'];

  var ctx = null;
  var masterGain = null;
  var musicBus = null;
  var reverbSend = null;
  var iosUnlockAudio = null;
  var isMuted = false;
  var isStarted = false;
  var bgmRunning = false;
  var schedulerTimer = null;
  var nextLoopStart = 0;
  var nextEventIndex = 0;
  var lastSparkleTime = 0;
  var stateListeners = [];

  function notifyListeners() {
    var playing = isStarted && !isMuted;
    for (var i = 0; i < stateListeners.length; i++) {
      try {
        stateListeners[i](playing);
      } catch (e) {
        // ignore listener error
      }
    }
  }

  function initAudioContext() {
    if (ctx) return ctx;
    var AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();

    var compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.15;

    masterGain = ctx.createGain();
    masterGain.gain.value = isMuted ? 0.0001 : 0.96;

    musicBus = ctx.createGain();
    musicBus.gain.value = 1.0;

    // Warm music-box stereo room echo feedback loop
    reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.32;

    var delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.23;

    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2600;

    var feedback = ctx.createGain();
    feedback.gain.value = 0.28;

    reverbSend.connect(delay);
    delay.connect(filter);
    filter.connect(feedback);
    feedback.connect(delay);
    filter.connect(compressor);

    musicBus.connect(compressor);
    musicBus.connect(reverbSend);

    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    return ctx;
  }

  function playMusicBoxNote(freq, startTime, velocity, releaseSec) {
    if (!ctx || !freq) return;
    var rel = releaseSec || 1.35;
    var vol = velocity || 0.22;

    // Fundamental sine (warm music box body)
    var osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    var g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, startTime);
    g1.gain.linearRampToValueAtTime(vol, startTime + 0.008);
    g1.gain.exponentialRampToValueAtTime(0.0001, startTime + rel);

    // 2nd harmonic triangle (subtle celesta shimmer)
    var osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.002, startTime);

    var g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, startTime);
    g2.gain.linearRampToValueAtTime(vol * 0.24, startTime + 0.005);
    g2.gain.exponentialRampToValueAtTime(0.0001, startTime + rel * 0.52);

    // 4th harmonic metallic tine ping (tiny crisp attack)
    var osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 4.0, startTime);

    var g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.0001, startTime);
    g3.gain.linearRampToValueAtTime(vol * 0.09, startTime + 0.003);
    g3.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.065);

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);

    g1.connect(musicBus);
    g2.connect(musicBus);
    g3.connect(musicBus);

    osc1.start(startTime);
    osc2.start(startTime);
    osc3.start(startTime);

    var stopAt = startTime + rel + 0.08;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
  }

  function scheduleLoop() {
    if (!ctx || !bgmRunning) return;
    var lookahead = 0.22;
    var now = ctx.currentTime;

    while (true) {
      var ev = MELODY_EVENTS[nextEventIndex];
      var evTime = nextLoopStart + ev[0] * SEC_PER_BEAT;
      if (evTime > now + lookahead) break;

      if (evTime >= now - 0.05) {
        var playAt = Math.max(now + 0.01, evTime);
        var melNote = ev[1];
        var bassNote = ev[2];
        var durBeats = ev[3];
        if (melNote && NOTE_FREQ[melNote]) {
          playMusicBoxNote(NOTE_FREQ[melNote], playAt, 0.34, Math.min(2.1, 0.85 + durBeats * 0.48));
        }
        if (bassNote && NOTE_FREQ[bassNote]) {
          playMusicBoxNote(NOTE_FREQ[bassNote], playAt, 0.18, 1.45);
        }
      }

      nextEventIndex++;
      if (nextEventIndex >= MELODY_EVENTS.length) {
        nextEventIndex = 0;
        nextLoopStart += LOOP_BEATS * SEC_PER_BEAT;
      }
    }
  }

  function startBgm(delaySec) {
    if (!ctx || bgmRunning) return;
    bgmRunning = true;
    nextEventIndex = 0;
    nextLoopStart = ctx.currentTime + (delaySec || 0.9);
    scheduleLoop();
    schedulerTimer = global.setInterval(scheduleLoop, 60);
  }

  function playIgniteChime() {
    if (!ctx || isMuted) return;
    var notes = ['C4', 'E4', 'G4', 'B4', 'D5', 'E5', 'G5', 'B5', 'C6'];
    var base = ctx.currentTime + 0.02;
    for (var i = 0; i < notes.length; i++) {
      var freq = NOTE_FREQ[notes[i]];
      playMusicBoxNote(freq, base + i * 0.085, 0.17 + i * 0.008, 1.65);
    }
  }

  function playSparkle(normX) {
    if (!ctx || isMuted || ctx.state !== 'running') return;
    var nowMs = Date.now();
    if (nowMs - lastSparkleTime < 90) return;
    lastSparkleTime = nowMs;

    var x = typeof normX === 'number' ? Math.max(0, Math.min(0.999, normX)) : Math.random();
    var idx = Math.floor(x * PENTATONIC_HIGH.length);
    var freq = NOTE_FREQ[PENTATONIC_HIGH[idx]];
    var t = ctx.currentTime + 0.005;
    playMusicBoxNote(freq, t, 0.12, 0.72);
    // Gentle octave twinkle pair
    if (Math.random() > 0.45) {
      playMusicBoxNote(freq * 1.5, t + 0.055, 0.06, 0.55);
    }
  }

  function playCardOpen() {
    if (!ctx || isMuted || ctx.state !== 'running') return;
    var t = ctx.currentTime + 0.01;
    playMusicBoxNote(NOTE_FREQ.G5, t, 0.14, 0.95);
    playMusicBoxNote(NOTE_FREQ.C6, t + 0.09, 0.15, 1.2);
  }

  function unlockIosPlaybackChannel() {
    // Playing a tiny silent WAV via <audio> flips iOS WebKit / WeChat from Ambient
    // (muted by the hardware Silent Switch) to Media Playback channel.
    if (typeof document === 'undefined') return;
    try {
      if (!iosUnlockAudio) {
        iosUnlockAudio = document.createElement('audio');
        iosUnlockAudio.setAttribute('playsinline', '');
        iosUnlockAudio.setAttribute('webkit-playsinline', '');
        iosUnlockAudio.preload = 'auto';
        // Minimal valid 44-byte header + 16 bytes silent 8kHz mono PCM WAV
        iosUnlockAudio.src =
          'data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YRAAAAAAAAAAAAAAAAAAAAAAAAAA';
      }
      var p = iosUnlockAudio.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) {
      // ignore
    }
  }

  function unlockAndPlay() {
    unlockIosPlaybackChannel();
    var audioCtx = initAudioContext();
    isStarted = true;
    if (!audioCtx) {
      notifyListeners();
      return;
    }

    var begin = function () {
      if (!isMuted && masterGain && ctx) {
        masterGain.gain.setTargetAtTime(0.96, ctx.currentTime, 0.04);
        playIgniteChime();
      }
      startBgm(1.1);
      notifyListeners();
    };

    if (audioCtx.state === 'suspended') {
      audioCtx.resume().then(begin, begin);
    } else {
      begin();
    }
  }

  function toggleMute() {
    unlockIosPlaybackChannel();
    initAudioContext();
    if (!isStarted) {
      isStarted = true;
      isMuted = false;
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(0.96, ctx.currentTime, 0.05);
      }
      startBgm(0.15);
      notifyListeners();
      return true;
    }

    isMuted = !isMuted;
    if (ctx && masterGain) {
      if (!isMuted && ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      masterGain.gain.setTargetAtTime(isMuted ? 0.0001 : 0.96, ctx.currentTime, 0.05);
    }
    notifyListeners();
    return !isMuted;
  }

  function onStateChange(fn) {
    if (typeof fn === 'function') stateListeners.push(fn);
  }

  // Auto-pause in background (crucial for WeChat mobile browser)
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () {
      if (!ctx || !isStarted) return;
      if (document.hidden) {
        if (ctx.state === 'running') {
          ctx.suspend().catch(function () {});
        }
      } else if (!isMuted && ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
        nextLoopStart = ctx.currentTime + 0.15;
        nextEventIndex = 0;
      }
    });
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('pagehide', function () {
      if (ctx && ctx.state === 'running') {
        ctx.suspend().catch(function () {});
      }
    });
  }

  XmasApp.Audio = {
    unlockAndPlay: unlockAndPlay,
    toggleMute: toggleMute,
    playIgniteChime: playIgniteChime,
    playSparkle: playSparkle,
    playCardOpen: playCardOpen,
    onStateChange: onStateChange,
    isPlaying: function () {
      return isStarted && !isMuted;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
