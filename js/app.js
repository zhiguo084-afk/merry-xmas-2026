(function (global) {
  'use strict';

  var XmasApp = (global.XmasApp = global.XmasApp || {});

  var PRESETS = [
    {
      name: '温暖走心',
      text: '愿这棵为你点亮的圣诞树，把冬夜所有的温柔与星光都送到你身边。圣诞快乐，愿岁末常欢喜，新的一年万事顺遂、平安喜乐！'
    },
    {
      name: '俏皮老友',
      text: '叮咚！圣诞老人托我给你送来一棵不会凋谢的星光圣诞树～愿你烦恼全消、好运爆棚，吃好喝好天天开心，Merry Christmas！'
    },
    {
      name: '极简文艺',
      text: '冬夜漫长，幸有星光与挚友相伴。愿凛冬散尽，星河长明，圣诞快乐，岁岁平安。'
    },
    {
      name: '岁末迎新',
      text: '借这一树璀璨流光，祝你圣诞快乐！愿2026年末所有的美好如期而至，新岁皆得所愿，温暖常伴左右。'
    }
  ];

  var DEFAULT_STATE = {
    to: '亲爱的朋友',
    from: '你的朋友',
    msg: PRESETS[0].text
  };

  function clampStr(str, maxLen) {
    return Array.from(String(str || '').trim()).slice(0, maxLen).join('');
  }

  // UTF-8 Base64URL encode / decode (zero external dependencies)
  function utf8ToBase64Url(str) {
    var bytes;
    if (typeof TextEncoder !== 'undefined') {
      bytes = new TextEncoder().encode(str);
    } else {
      var encoded = unescape(encodeURIComponent(str));
      bytes = new Uint8Array(encoded.length);
      for (var i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
    }
    var bin = '';
    for (var j = 0; j < bytes.length; j++) {
      bin += String.fromCharCode(bytes[j]);
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToUtf8(b64) {
    var norm = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
    while (norm.length % 4 !== 0) norm += '=';
    var bin = atob(norm);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8').decode(bytes);
    }
    return decodeURIComponent(escape(bin));
  }

  function encodeCompactPayload(state) {
    var to = clampStr(state.to, 16) || DEFAULT_STATE.to;
    var from = clampStr(state.from, 16) || DEFAULT_STATE.from;
    var msg = clampStr(state.msg, 96) || DEFAULT_STATE.msg;

    // Compress preset messages to 2-char tag "#0".."#3" for ultra-crisp QR codes
    var msgToken = msg;
    for (var i = 0; i < PRESETS.length; i++) {
      if (msg === PRESETS[i].text) {
        msgToken = '#' + i;
        break;
      }
    }

    var raw = to + '\n' + from + '\n' + msgToken;
    return utf8ToBase64Url(raw);
  }

  function decodeCompactPayload(token) {
    try {
      var raw = base64UrlToUtf8(token);
      var parts = raw.split('\n');
      if (parts.length < 3) return null;
      var to = clampStr(parts[0], 16) || DEFAULT_STATE.to;
      var from = clampStr(parts[1], 16) || DEFAULT_STATE.from;
      var msgPart = parts.slice(2).join('\n');
      var msg = DEFAULT_STATE.msg;
      if (/^#[0-3]$/.test(msgPart)) {
        var idx = parseInt(msgPart.slice(1), 10);
        msg = PRESETS[idx] ? PRESETS[idx].text : DEFAULT_STATE.msg;
      } else {
        msg = clampStr(msgPart, 96) || DEFAULT_STATE.msg;
      }
      return { to: to, from: from, msg: msg };
    } catch (e) {
      return null;
    }
  }

  function parseCardStateFromSearch(searchStr) {
    var params = new URLSearchParams(searchStr || '');
    var compact = params.get('c');
    if (compact) {
      var decoded = decodeCompactPayload(compact);
      if (decoded) return decoded;
    }

    var to = clampStr(params.get('to'), 16);
    var from = clampStr(params.get('from'), 16);
    var msg = clampStr(params.get('msg'), 96);
    return {
      to: to || DEFAULT_STATE.to,
      from: from || DEFAULT_STATE.from,
      msg: msg || DEFAULT_STATE.msg
    };
  }

  function buildShareUrl(state, baseHref) {
    var base = String(baseHref || global.location.href).split('?')[0].split('#')[0];
    var isDefault =
      state.to === DEFAULT_STATE.to &&
      state.from === DEFAULT_STATE.from &&
      state.msg === DEFAULT_STATE.msg;
    if (isDefault) return base;
    return base + '?c=' + encodeCompactPayload(state);
  }

  // Export URL codec helpers for automated testing
  XmasApp.Codec = {
    PRESETS: PRESETS,
    DEFAULT_STATE: DEFAULT_STATE,
    encodeCompactPayload: encodeCompactPayload,
    decodeCompactPayload: decodeCompactPayload,
    parseCardStateFromSearch: parseCardStateFromSearch,
    buildShareUrl: buildShareUrl
  };

  function copyToClipboard(text) {
    if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return fallbackCopy(text); }
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.top = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  function initApp() {
    if (typeof document === 'undefined') return;

    var canvas = document.getElementById('treeCanvas');
    if (!canvas) return;

    var state = parseCardStateFromSearch(global.location.search);
    var lastPosterDataUrl = '';
    var hintTimer = null;
    var toastTimer = null;

    // Elements
    var introOverlay = document.getElementById('introOverlay');
    var introRecipient = document.getElementById('introRecipient');
    var btnIgnite = document.getElementById('btnIgnite');
    var btnMusic = document.getElementById('btnMusic');
    var interactHint = document.getElementById('interactHint');
    var bottomDock = document.getElementById('bottomDock');
    var btnOpenCard = document.getElementById('btnOpenCard');
    var unreadDot = document.getElementById('unreadDot');
    var btnPoster = document.getElementById('btnPoster');
    var btnCreate = document.getElementById('btnCreate');

    var cardModal = document.getElementById('cardModal');
    var cardTo = document.getElementById('cardTo');
    var cardMsg = document.getElementById('cardMsg');
    var cardFrom = document.getElementById('cardFrom');
    var btnCloseCard = document.getElementById('btnCloseCard');
    var btnCloseCardX = document.getElementById('btnCloseCardX');
    var btnCardPoster = document.getElementById('btnCardPoster');

    var createModal = document.getElementById('createModal');
    var btnCloseCreateX = document.getElementById('btnCloseCreateX');
    var createForm = document.getElementById('createForm');
    var inputTo = document.getElementById('inputTo');
    var inputMsg = document.getElementById('inputMsg');
    var inputFrom = document.getElementById('inputFrom');
    var msgCount = document.getElementById('msgCount');
    var presetChips = document.getElementById('presetChips');
    var btnPreviewCustom = document.getElementById('btnPreviewCustom');
    var shareResultBox = document.getElementById('shareResultBox');
    var shareLinkInput = document.getElementById('shareLinkInput');
    var btnCopyAgain = document.getElementById('btnCopyAgain');

    var posterModal = document.getElementById('posterModal');
    var btnClosePoster = document.getElementById('btnClosePoster');
    var btnClosePosterX = document.getElementById('btnClosePosterX');
    var posterLoading = document.getElementById('posterLoading');
    var posterPreviewImg = document.getElementById('posterPreviewImg');
    var posterLocalHint = document.getElementById('posterLocalHint');
    var btnDownloadPoster = document.getElementById('btnDownloadPoster');

    var toastEl = document.getElementById('toast');

    function showToast(text) {
      toastEl.textContent = text;
      toastEl.classList.add('is-show');
      if (toastTimer) global.clearTimeout(toastTimer);
      toastTimer = global.setTimeout(function () {
        toastEl.classList.remove('is-show');
      }, 2800);
    }

    function applyStateToDOM() {
      introRecipient.textContent = '送给 ' + state.to + ' 的圣诞惊喜';
      cardTo.textContent = state.to;
      cardMsg.textContent = state.msg;
      cardFrom.textContent = state.from;
      document.title = '送给 ' + state.to + ' 的圣诞树 ✦ Merry Christmas';
    }

    function openModal(el) {
      el.classList.add('is-open');
    }

    function closeModal(el) {
      el.classList.remove('is-open');
    }

    function hideHint() {
      interactHint.classList.remove('is-visible');
      if (hintTimer) {
        global.clearTimeout(hintTimer);
        hintTimer = null;
      }
    }

    // Initialize 3D Particle Tree
    var tree = XmasApp.Tree3D.create(canvas, {
      onIgniteComplete: function () {
        bottomDock.classList.add('is-visible');
        interactHint.classList.add('is-visible');
        hintTimer = global.setTimeout(hideHint, 5500);
      },
      onFirstInteract: function () {
        hideHint();
      }
    });

    // Sync Music Button UI
    if (XmasApp.Audio) {
      XmasApp.Audio.onStateChange(function (playing) {
        btnMusic.classList.toggle('is-playing', playing);
      });
    }

    btnMusic.addEventListener('click', function () {
      if (!XmasApp.Audio) return;
      var playing = XmasApp.Audio.toggleMute();
      showToast(playing ? '🎵 八音盒音乐已开启' : '🔇 音乐已静音');
    });

    // Opening Ignition Click
    btnIgnite.addEventListener('click', function () {
      introOverlay.classList.add('is-hidden');
      if (XmasApp.Audio) {
        XmasApp.Audio.unlockAndPlay();
      }
      tree.ignite();
    });

    // Open Greeting Card
    function handleOpenCard() {
      unreadDot.classList.add('is-read');
      if (XmasApp.Audio) XmasApp.Audio.playCardOpen();
      openModal(cardModal);
    }

    btnOpenCard.addEventListener('click', handleOpenCard);
    btnCloseCard.addEventListener('click', function () { closeModal(cardModal); });
    btnCloseCardX.addEventListener('click', function () { closeModal(cardModal); });
    cardModal.addEventListener('click', function (e) {
      if (e.target === cardModal) closeModal(cardModal);
    });

    // Keepsake Poster Generation
    function handleOpenPoster() {
      closeModal(cardModal);
      closeModal(createModal);
      posterLoading.classList.remove('hidden');
      posterPreviewImg.classList.add('hidden');
      if (global.location.protocol === 'file:') {
        posterLocalHint.classList.remove('hidden');
      } else {
        posterLocalHint.classList.add('hidden');
      }
      openModal(posterModal);

      // Delay one animation frame so modal transition stays smooth
      global.requestAnimationFrame(function () {
        var treeCanvas = tree.captureCanvas();
        var shareUrl = buildShareUrl(state);
        XmasApp.Poster.generate({
          to: state.to,
          msg: state.msg,
          from: state.from,
          shareUrl: shareUrl,
          treeCanvas: treeCanvas
        })
          .then(function (dataUrl) {
            lastPosterDataUrl = dataUrl;
            posterPreviewImg.src = dataUrl;
            posterLoading.classList.add('hidden');
            posterPreviewImg.classList.remove('hidden');
          })
          .catch(function () {
            posterLoading.textContent = '生成失败，请稍后重试';
          });
      });
    }

    btnPoster.addEventListener('click', handleOpenPoster);
    btnCardPoster.addEventListener('click', handleOpenPoster);
    btnClosePoster.addEventListener('click', function () { closeModal(posterModal); });
    btnClosePosterX.addEventListener('click', function () { closeModal(posterModal); });
    posterModal.addEventListener('click', function (e) {
      if (e.target === posterModal) closeModal(posterModal);
    });

    btnDownloadPoster.addEventListener('click', function () {
      if (!lastPosterDataUrl) return;
      var a = document.createElement('a');
      a.href = lastPosterDataUrl;
      a.download = '圣诞树贺卡-' + state.to + '-2026.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('💾 海报已开始下载（微信内请长按图片保存）');
    });

    // Creator Modal ("我也做一张")
    function updateMsgCount() {
      var len = Array.from(inputMsg.value || '').length;
      msgCount.textContent = len + '/96';
    }

    function syncPresetActiveChip() {
      var chips = presetChips.querySelectorAll('.preset-chip');
      var cur = (inputMsg.value || '').trim();
      for (var i = 0; i < chips.length; i++) {
        chips[i].classList.toggle('is-active', cur === PRESETS[i].text);
      }
    }

    // Render 4 preset chips
    for (var p = 0; p < PRESETS.length; p++) {
      (function (preset) {
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'preset-chip';
        chip.textContent = preset.name;
        chip.addEventListener('click', function () {
          inputMsg.value = preset.text;
          updateMsgCount();
          syncPresetActiveChip();
        });
        presetChips.appendChild(chip);
      })(PRESETS[p]);
    }

    inputMsg.addEventListener('input', function () {
      updateMsgCount();
      syncPresetActiveChip();
    });

    function readFormState() {
      return {
        to: clampStr(inputTo.value, 16) || DEFAULT_STATE.to,
        from: clampStr(inputFrom.value, 16) || DEFAULT_STATE.from,
        msg: clampStr(inputMsg.value, 96) || DEFAULT_STATE.msg
      };
    }

    function openCreateModal() {
      inputTo.value = state.to;
      inputMsg.value = state.msg;
      inputFrom.value = state.from;
      updateMsgCount();
      syncPresetActiveChip();
      shareResultBox.classList.add('hidden');
      openModal(createModal);
    }

    btnCreate.addEventListener('click', openCreateModal);
    btnCloseCreateX.addEventListener('click', function () { closeModal(createModal); });
    createModal.addEventListener('click', function (e) {
      if (e.target === createModal) closeModal(createModal);
    });

    btnPreviewCustom.addEventListener('click', function () {
      state = readFormState();
      applyStateToDOM();
      closeModal(createModal);
      handleOpenCard();
      showToast('✨ 已切换为你的定制贺卡预览');
    });

    createForm.addEventListener('submit', function (e) {
      e.preventDefault();
      state = readFormState();
      applyStateToDOM();
      var url = buildShareUrl(state);

      // Update address bar smoothly when served over http(s)
      if (global.history && global.history.replaceState && global.location.protocol !== 'file:') {
        try {
          global.history.replaceState(null, '', url);
        } catch (err) {
          // ignore
        }
      }

      shareLinkInput.value = url;
      shareResultBox.classList.remove('hidden');

      copyToClipboard(url).then(function (ok) {
        if (ok) {
          showToast('🎉 专属链接已复制，快发给朋友吧！');
        } else {
          showToast('✨ 链接已生成，请长按下方输入框复制');
        }
      });
    });

    btnCopyAgain.addEventListener('click', function () {
      var url = shareLinkInput.value;
      if (!url) return;
      copyToClipboard(url).then(function (ok) {
        showToast(ok ? '✅ 链接已复制到剪贴板' : '请手动选中上方链接复制');
      });
    });

    applyStateToDOM();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initApp);
    } else {
      initApp();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
