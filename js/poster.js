(function (global) {
  'use strict';

  var XmasApp = (global.XmasApp = global.XmasApp || {});

  var SERIF_FONT = '"Noto Serif SC", "Songti SC", "STSong", "PingFang SC", "Microsoft YaHei", Georgia, serif';
  var SANS_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif';

  function drawRoundedRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawFourPointStar(ctx, cx, cy, outerR, innerR, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var r = i % 2 === 0 ? outerR : innerR;
      var a = (i * Math.PI) / 4;
      var x = cx + Math.cos(a) * r;
      var y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    var paragraphs = String(text || '').replace(/\r\n/g, '\n').split('\n');
    var lines = [];

    for (var p = 0; p < paragraphs.length; p++) {
      var para = paragraphs[p];
      if (!para) {
        if (lines.length < maxLines) lines.push('');
        continue;
      }
      var current = '';
      var chars = Array.from(para);
      for (var i = 0; i < chars.length; i++) {
        var ch = chars[i];
        var test = current + ch;
        if (ctx.measureText(test).width > maxWidth && current.length > 0) {
          lines.push(current);
          current = ch;
          if (lines.length >= maxLines) {
            break;
          }
        } else {
          current = test;
        }
      }
      if (lines.length < maxLines && current.length > 0) {
        lines.push(current);
      }
      if (lines.length >= maxLines) break;
    }

    // Add ellipsis if original text was truncated
    var joined = lines.join('');
    var normalizedOrig = String(text || '').replace(/\r?\n/g, '');
    if (lines.length === maxLines && joined.length < normalizedOrig.length) {
      var last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = last + '…';
    }

    return lines;
  }

  function generate(options) {
    return new Promise(function (resolve, reject) {
      try {
        var opts = options || {};
        var W = 1080;
        var H = 1620;

        var canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        var ctx = canvas.getContext('2d');

        // 1. Deep night base fill
        ctx.fillStyle = '#040a14';
        ctx.fillRect(0, 0, W, H);

        // 2. Snapshot of the live 3D particle Christmas tree
        var src = opts.treeCanvas;
        if (src && src.width > 0 && src.height > 0) {
          var srcRatio = src.width / src.height;
          var targetAreaH = 1280;
          var targetRatio = W / targetAreaH;
          var drawW, drawH, drawX, drawY;

          if (srcRatio > targetRatio) {
            // Landscape source: fit height, center horizontally
            drawH = targetAreaH;
            drawW = targetAreaH * srcRatio;
            drawX = (W - drawW) * 0.5;
            drawY = 40;
          } else {
            // Portrait source: fit width, shift slightly upward so tree crown sits nicely
            drawW = W;
            drawH = W / srcRatio;
            drawX = 0;
            drawY = Math.min(20, (targetAreaH - drawH) * 0.35);
          }
          ctx.drawImage(src, drawX, drawY, drawW, drawH);
        }

        // 3. Top and bottom atmospheric gradient vignettes for crisp typography
        var topGrad = ctx.createLinearGradient(0, 0, 0, 230);
        topGrad.addColorStop(0, 'rgba(4, 10, 20, 0.78)');
        topGrad.addColorStop(1, 'rgba(4, 10, 20, 0)');
        ctx.fillStyle = topGrad;
        ctx.fillRect(0, 0, W, 230);

        var botGrad = ctx.createLinearGradient(0, 910, 0, H);
        botGrad.addColorStop(0, 'rgba(4, 10, 20, 0)');
        botGrad.addColorStop(0.28, 'rgba(4, 10, 20, 0.72)');
        botGrad.addColorStop(0.55, 'rgba(4, 10, 20, 0.90)');
        botGrad.addColorStop(1, 'rgba(4, 10, 20, 0.96)');
        ctx.fillStyle = botGrad;
        ctx.fillRect(0, 910, W, H - 910);

        // 4. Double champagne-gold luxury border + corner stars
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 211, 128, 0.48)';
        ctx.lineWidth = 2;
        ctx.strokeRect(34, 34, W - 68, H - 68);

        ctx.strokeStyle = 'rgba(245, 211, 128, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(48, 48, W - 96, H - 96);
        ctx.restore();

        drawFourPointStar(ctx, 48, 48, 12, 4, '#f5d380');
        drawFourPointStar(ctx, W - 48, 48, 12, 4, '#f5d380');
        drawFourPointStar(ctx, 48, H - 48, 12, 4, '#f5d380');
        drawFourPointStar(ctx, W - 48, H - 48, 12, 4, '#f5d380');

        // 5. Top festive header badge
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 26px ' + SERIF_FONT;
        ctx.fillStyle = '#f6d687';
        ctx.shadowColor = 'rgba(246, 214, 135, 0.45)';
        ctx.shadowBlur = 14;
        ctx.fillText('✦   MERRY CHRISTMAS  ·  2026   ✦', W * 0.5, 104);
        ctx.restore();

        // 6. Subtle horizontal golden hairline divider
        var lineGrad = ctx.createLinearGradient(84, 0, W - 84, 0);
        lineGrad.addColorStop(0, 'rgba(245, 211, 128, 0)');
        lineGrad.addColorStop(0.2, 'rgba(245, 211, 128, 0.42)');
        lineGrad.addColorStop(0.8, 'rgba(245, 211, 128, 0.42)');
        lineGrad.addColorStop(1, 'rgba(245, 211, 128, 0)');
        ctx.fillStyle = lineGrad;
        ctx.fillRect(84, 1094, W - 168, 1.5);

        // 7. Greeting content on the left side
        var leftX = 88;
        var textMaxW = 668;
        var toText = 'To: ' + (opts.to || '亲爱的朋友');
        var fromText = 'From: ' + (opts.from || '你的朋友') + '  ·  2026.12';

        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        // Recipient title
        ctx.font = '600 40px ' + SERIF_FONT;
        ctx.fillStyle = '#f8d884';
        ctx.fillText(toText, leftX, 1168, textMaxW);

        // Blessing body (max 5 lines)
        ctx.font = '400 30px ' + SANS_FONT;
        ctx.fillStyle = '#f4eee3';
        var lines = wrapLines(ctx, opts.msg || '', textMaxW, 5);
        var lineY = 1234;
        var lineH = 48;
        for (var i = 0; i < lines.length; i++) {
          ctx.fillText(lines[i], leftX, lineY + i * lineH);
        }

        // Sender signature & date
        ctx.font = '500 26px ' + SERIF_FONT;
        ctx.fillStyle = 'rgba(235, 206, 145, 0.90)';
        ctx.fillText(fromText, leftX, 1510, textMaxW);
        ctx.restore();

        // 8. Bottom-right refined QR code badge
        var qrBoxX = 796;
        var qrBoxY = 1262;
        var qrBoxW = 200;
        var qrBoxH = 248;

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 8;
        drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxW, qrBoxH, 16);
        ctx.fillStyle = '#fdf8ec';
        ctx.fill();
        ctx.restore();

        ctx.save();
        drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxW, qrBoxH, 16);
        ctx.strokeStyle = 'rgba(229, 190, 103, 0.85)';
        ctx.lineWidth = 2;
        ctx.stroke();

        var qrCanvas = document.createElement('canvas');
        var qrSize = 168;
        if (XmasApp.QRCode) {
          XmasApp.QRCode.drawToCanvas(qrCanvas, opts.shareUrl || global.location.href, {
            size: qrSize,
            margin: 2,
            darkColor: '#081b26',
            lightColor: '#fdf8ec'
          });
        }
        ctx.drawImage(qrCanvas, qrBoxX + 16, qrBoxY + 16, qrSize, qrSize);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '500 18px ' + SANS_FONT;
        ctx.fillStyle = '#253c47';
        ctx.fillText('扫码点亮 3D 圣诞树', qrBoxX + qrBoxW * 0.5, qrBoxY + 216);
        ctx.restore();

        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        reject(err);
      }
    });
  }

  XmasApp.Poster = {
    generate: generate
  };
})(typeof window !== 'undefined' ? window : globalThis);
