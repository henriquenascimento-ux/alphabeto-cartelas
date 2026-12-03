(function (root) {
  "use strict";

  var HPGL_UNITS_PER_MM = 40.0;
  var SUPPORTED = [".r01", ".r02", ".plt", ".hpg", ".hpgl", ".hp2"];
  var R_SERIES_RE = /\.r\d{2}$/i;
  var NUMBER_RE = /[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][-+]?\d+)?/g;

  function HpglError(message) {
    this.name = "HpglError";
    this.message = message || "Erro HPGL";
    if (Error.captureStackTrace) Error.captureStackTrace(this, HpglError);
  }
  HpglError.prototype = Object.create(Error.prototype);
  HpglError.prototype.constructor = HpglError;

  function numbers(params) {
    var matches = String(params || "").match(NUMBER_RE) || [];
    var out = [];
    for (var i = 0; i < matches.length; i++) out.push(parseFloat(matches[i]));
    return out;
  }

  function commands(text) {
    var result = [];
    var index = 0;
    var labelTerminator = "\x03";
    var size = text.length;

    while (index < size) {
      while (index < size && !(index + 1 < size && /[A-Za-z]/.test(text.charAt(index)) && /[A-Za-z]/.test(text.charAt(index + 1)))) index++;
      if (index + 1 >= size) break;

      var command = text.substr(index, 2).toUpperCase();
      if (!/^[A-Z]{2}$/.test(command)) { index++; continue; }
      index += 2;

      if (command === "LB") {
        var lbEnd = text.indexOf(labelTerminator, index);
        if (lbEnd < 0) lbEnd = text.indexOf(";", index);
        if (lbEnd < 0) lbEnd = size;
        result.push([command, text.substring(index, lbEnd)]);
        index = Math.min(size, lbEnd + 1);
        continue;
      }

      var end = index;
      while (end < size) {
        if (text.charAt(end) === ";") break;
        if (end + 1 < size) {
          var a = text.charAt(end), b = text.charAt(end + 1);
          if (/[A-Za-z]/.test(a) && /[A-Za-z]/.test(b)) {
            var pair = text.substr(end, 2);
            if (pair === pair.toUpperCase()) break;
          }
        }
        end++;
      }
      var params = text.substring(index, end);
      result.push([command, params]);
      if (command === "DT" && params) {
        var trimmed = params.replace(/^[ ,]+/, "");
        if (trimmed) labelTerminator = trimmed.charAt(0);
      }
      index = (end < size && text.charAt(end) === ";") ? end + 1 : end;
    }
    return result;
  }

  function Parser(sourceName) {
    this.sourceName = sourceName || "HPGL";
    this.x = 0;
    this.y = 0;
    this.absolute = true;
    this.penDown = false;
    this.pen = 1;
    this.strokes = [];
    this.active = null;
    this.commandCount = 0;
  }

  Parser.prototype.finish = function () {
    if (this.active && this.active.length > 1) {
      var cleaned = [this.active[0]];
      for (var i = 1; i < this.active.length; i++) {
        var p = this.active[i], last = cleaned[cleaned.length - 1];
        if (p[0] !== last[0] || p[1] !== last[1]) cleaned.push(p);
      }
      if (cleaned.length > 1) this.strokes.push({ points: cleaned, pen: this.pen });
    }
    this.active = null;
  };

  Parser.prototype.moveTo = function (tx, ty, draw) {
    var shouldDraw = (typeof draw === "boolean") ? draw : this.penDown;
    if (shouldDraw) {
      if (!this.active) this.active = [[this.x, this.y]];
      this.active.push([tx, ty]);
    } else {
      this.finish();
    }
    this.x = tx; this.y = ty;
  };

  Parser.prototype.coordinates = function (params, draw) {
    var vals = numbers(params);
    for (var i = 0; i + 1 < vals.length; i += 2) {
      var tx = vals[i], ty = vals[i + 1];
      if (!this.absolute) { tx += this.x; ty += this.y; }
      this.moveTo(tx, ty, draw);
    }
  };

  Parser.prototype.arc = function (params, relativeCenter) {
    var vals = numbers(params);
    if (vals.length < 3) return;
    var cx = vals[0], cy = vals[1], sweep = vals[2];
    if (relativeCenter) { cx += this.x; cy += this.y; }
    var chord = (vals.length > 3 && vals[3]) ? Math.abs(vals[3]) : 5.0;
    var start = Math.atan2(this.y - cy, this.x - cx);
    var radius = Math.sqrt(Math.pow(this.x - cx, 2) + Math.pow(this.y - cy, 2));
    if (radius <= 0) return;
    var steps = Math.max(2, Math.min(720, Math.ceil(Math.abs(sweep) / Math.max(0.5, chord))));
    for (var s = 1; s <= steps; s++) {
      var angle = start + (sweep * Math.PI / 180) * s / steps;
      this.moveTo(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle), true);
    }
  };

  Parser.prototype.circle = function (params) {
    var vals = numbers(params);
    if (!vals.length || vals[0] <= 0) return;
    var radius = vals[0];
    var chord = (vals.length > 1 && vals[1]) ? Math.abs(vals[1]) : 5.0;
    var steps = Math.max(16, Math.min(720, Math.ceil(360.0 / Math.max(0.5, chord))));
    var pts = [];
    for (var s = 0; s <= steps; s++) {
      var angle = 2 * Math.PI * s / steps;
      pts.push([this.x + radius * Math.cos(angle), this.y + radius * Math.sin(angle)]);
    }
    this.finish();
    this.strokes.push({ points: pts, pen: this.pen });
  };

  Parser.prototype.rectangle = function (params, relative) {
    var vals = numbers(params);
    if (vals.length < 2) return;
    var cx = vals[0], cy = vals[1];
    if (relative) { cx += this.x; cy += this.y; }
    var pts = [[this.x, this.y], [cx, this.y], [cx, cy], [this.x, cy], [this.x, this.y]];
    this.finish();
    this.strokes.push({ points: pts, pen: this.pen });
  };

  Parser.prototype.bezier = function (vals, relative) {
    for (var off = 0; off + 5 < vals.length; off += 6) {
      var sx = this.x, sy = this.y;
      var c = vals.slice(off, off + 6);
      if (relative) {
        c[0] += sx; c[1] += sy; c[2] += sx; c[3] += sy; c[4] += sx; c[5] += sy;
      }
      var c1x = c[0], c1y = c[1], c2x = c[2], c2y = c[3], ex = c[4], ey = c[5];
      for (var step = 1; step <= 24; step++) {
        var t = step / 24, inv = 1 - t;
        var x = inv * inv * inv * sx + 3 * inv * inv * t * c1x + 3 * inv * t * t * c2x + t * t * t * ex;
        var y = inv * inv * inv * sy + 3 * inv * inv * t * c1y + 3 * inv * t * t * c2y + t * t * t * ey;
        this.moveTo(x, y, true);
      }
    }
  };

  Parser.prototype.feed = function (command, params) {
    this.commandCount++;
    var vals = numbers(params);
    switch (command) {
      case "IN": this.finish(); this.x = 0; this.y = 0; this.absolute = true; this.penDown = false; this.pen = 1; break;
      case "SP": this.finish(); this.pen = vals.length ? Math.max(1, Math.floor(vals[0])) : 1; break;
      case "PA": this.absolute = true; this.coordinates(params); break;
      case "PR": this.absolute = false; this.coordinates(params); break;
      case "PU": this.penDown = false; this.coordinates(params, false); break;
      case "PD": this.penDown = true; this.coordinates(params, true); break;
      case "CI": this.circle(params); break;
      case "AA": this.arc(params, false); break;
      case "AR": this.arc(params, true); break;
      case "EA": case "RA": this.rectangle(params, false); break;
      case "ER": case "RR": this.rectangle(params, true); break;
      case "BZ": if (vals.length >= 6) this.bezier(vals, false); break;
      case "BR": if (vals.length >= 6) this.bezier(vals, true); break;
    }
  };

  Parser.prototype.document = function () {
    this.finish();
    if (!this.strokes.length) throw new HpglError("Nenhuma linha de desenho foi encontrada neste arquivo HPGL.");
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, pointCount = 0;
    for (var i = 0; i < this.strokes.length; i++) {
      var pts = this.strokes[i].points;
      pointCount += pts.length;
      for (var j = 0; j < pts.length; j++) {
        var x = pts[j][0], y = pts[j][1];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    if (!(maxX > minX) || !(maxY > minY)) throw new HpglError("A geometria HPGL não possui dimensões válidas.");
    var widthUnits = Math.max(1, maxX - minX), heightUnits = Math.max(1, maxY - minY);
    return {
      sourceName: this.sourceName,
      strokes: this.strokes,
      bounds: [minX, minY, maxX, maxY],
      widthUnits: widthUnits,
      heightUnits: heightUnits,
      widthMm: widthUnits / HPGL_UNITS_PER_MM,
      heightMm: heightUnits / HPGL_UNITS_PER_MM,
      widthCm: widthUnits / HPGL_UNITS_PER_MM / 10,
      heightCm: heightUnits / HPGL_UNITS_PER_MM / 10,
      commandCount: this.commandCount,
      pointCount: pointCount
    };
  };

  function parse(text, sourceName) {
    if (!text) throw new HpglError("O arquivo está vazio.");
    var parser = new Parser(sourceName);
    var list = commands(text);
    for (var i = 0; i < list.length; i++) parser.feed(list[i][0], list[i][1]);
    return parser.document();
  }

  function escXml(value) {
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;");
  }

  function toSvg(doc, options) {
    options = options || {};
    var preserveRealSize = options.preserveRealSize !== false;
    var width = doc.widthMm, height = doc.heightMm;
    var minX = doc.bounds[0], maxY = doc.bounds[3];
    var paths = [];
    for (var i = 0; i < doc.strokes.length; i++) {
      var pts = doc.strokes[i].points, d = [];
      for (var j = 0; j < pts.length; j++) {
        var sx = (pts[j][0] - minX) / HPGL_UNITS_PER_MM;
        var sy = (maxY - pts[j][1]) / HPGL_UNITS_PER_MM;
        d.push((j === 0 ? "M " : "L ") + sx.toFixed(4) + " " + sy.toFixed(4));
      }
      paths.push('    <path d="' + escXml(d.join(" ")) + '" data-pen="' + doc.strokes[i].pen + '"/>');
    }
    var sizeAttrs = preserveRealSize ? (' width="' + width.toFixed(4) + 'mm" height="' + height.toFixed(4) + 'mm"') : (' width="' + width.toFixed(4) + '" height="' + height.toFixed(4) + '"');
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="http://www.w3.org/2000/svg"' + sizeAttrs + ' viewBox="0 0 ' + width.toFixed(4) + ' ' + height.toFixed(4) + '">\n' +
      '  <title>' + escXml(doc.sourceName || "HPGL") + '</title>\n' +
      '  <g fill="none" stroke="#000000" stroke-width="0.25" stroke-linecap="round" stroke-linejoin="round">\n' +
      paths.join("\n") + '\n  </g>\n</svg>\n';
  }

  function renderPreview(canvas, doc) {
    if (!canvas || !doc) return;
    var rect = canvas.getBoundingClientRect();
    var ratio = (root.devicePixelRatio || 1);
    var cw = Math.max(20, Math.round(rect.width * ratio));
    var ch = Math.max(20, Math.round(rect.height * ratio));
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = "#f6f6f4"; ctx.fillRect(0, 0, cw, ch);
    var pad = 18 * ratio;
    var sx = (cw - pad * 2) / doc.widthUnits;
    var sy = (ch - pad * 2) / doc.heightUnits;
    var scale = Math.max(0.000001, Math.min(sx, sy));
    var dw = doc.widthUnits * scale, dh = doc.heightUnits * scale;
    var ox = (cw - dw) / 2, oy = (ch - dh) / 2;
    var minX = doc.bounds[0], maxY = doc.bounds[3];
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = Math.max(1, ratio);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    for (var i = 0; i < doc.strokes.length; i++) {
      var pts = doc.strokes[i].points;
      if (pts.length < 2) continue;
      ctx.beginPath();
      for (var j = 0; j < pts.length; j++) {
        var x = ox + (pts[j][0] - minX) * scale;
        var y = oy + (maxY - pts[j][1]) * scale;
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  function isSupportedFileName(name) {
    var value = String(name || "");
    var lower = value.toLowerCase();
    if (R_SERIES_RE.test(lower)) return true;
    for (var i = 0; i < SUPPORTED.length; i++) if (lower.slice(-SUPPORTED[i].length) === SUPPORTED[i]) return true;
    return false;
  }

  function looksLikeHPGL(text) {
    var sample = String(text || "").slice(0, 65536).toUpperCase();
    if (!sample) return false;
    if (/(^|;)IN(?=;|,|\s|$)/.test(sample) && /(^|;)(PU|PD|PA|PR)(?=;|,|[-+0-9.\s])/.test(sample)) return true;
    var matches = sample.match(/(^|;)(PU|PD|PA|PR|SP|IP|SC|LT|CI|AA|AR)(?=;|,|[-+0-9.\s])/g) || [];
    return matches.length >= 4 && /(^|;)(PD|PA|PR)(?=;|,|[-+0-9.\s])/.test(sample);
  }

  var api = {
    HPGL_UNITS_PER_MM: HPGL_UNITS_PER_MM,
    SUPPORTED_EXTENSIONS: SUPPORTED.slice(0),
    HpglError: HpglError,
    parse: parse,
    toSvg: toSvg,
    renderPreview: renderPreview,
    isSupportedFileName: isSupportedFileName,
    looksLikeHPGL: looksLikeHPGL
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.AlphaHPGL = api;
})(this);
