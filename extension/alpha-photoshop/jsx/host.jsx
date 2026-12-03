/* Photoshop ExtendScript bridge for the ALPHABETO color identifier. */
function alphaPsQuote(value) {
  return '"' + String(value == null ? '' : value)
    .replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    .replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t') + '"';
}
function alphaPsJson(value) {
  if (value === null || typeof value === 'undefined') return 'null';
  if (typeof value === 'string') return alphaPsQuote(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value instanceof Array) {
    var parts = []; for (var i = 0; i < value.length; i++) parts.push(alphaPsJson(value[i]));
    return '[' + parts.join(',') + ']';
  }
  var fields = [];
  for (var key in value) if (value.hasOwnProperty(key)) fields.push(alphaPsQuote(key) + ':' + alphaPsJson(value[key]));
  return '{' + fields.join(',') + '}';
}
function alphaPsHex(color) {
  try { return '#' + String(color.rgb.hexValue).replace(/^#/, '').toUpperCase(); }
  catch (ignored) { return null; }
}
function alphaPsForeground() {
  try {
    var hex = alphaPsHex(app.foregroundColor);
    return alphaPsJson(hex ? { hex: hex } : { error: 'Não foi possível ler a cor atual do Photoshop.' });
  } catch (error) { return alphaPsJson({ error: String(error) }); }
}
function alphaPsInspectDocument(encodedPath) {
  var duplicate = null, original = null, oldDialogs = null;
  try {
    if (!app.documents.length) return alphaPsJson({ error: 'Abra uma imagem no Photoshop primeiro.' });
    original = app.activeDocument;
    var sourcePath = '';
    try { sourcePath = original.fullName.fsName; } catch (ignored) {}
    var spots = [];
    for (var i = 0; i < original.channels.length; i++) {
      try {
        var channel = original.channels[i];
        if (channel.kind === ChannelType.SPOTCOLOR) {
          var hex = alphaPsHex(channel.color);
          if (hex) spots.push({ name: channel.name, hex: hex });
        }
      } catch (ignoredChannel) {}
    }
    var width = original.width.as('px'), height = original.height.as('px');
    var previewPath = '', previewError = '';
    try {
      oldDialogs = app.displayDialogs;
      app.displayDialogs = DialogModes.NO;
      duplicate = original.duplicate('ALPHABETO - prévia temporária', true);
      try { duplicate.changeMode(ChangeMode.RGB); } catch (ignoredMode) {}
      try { duplicate.bitsPerChannel = BitsPerChannelType.EIGHT; } catch (ignoredBits) {}
      try { duplicate.flatten(); } catch (ignoredFlatten) {}
      var scale = Math.min(1, 1800 / Math.max(width, height));
      if (scale < 1) duplicate.resizeImage(UnitValue(Math.max(1, Math.round(width * scale)), 'px'), UnitValue(Math.max(1, Math.round(height * scale)), 'px'), undefined, ResampleMethod.BICUBIC);
      var target = new File(decodeURIComponent(encodedPath));
      var options = new PNGSaveOptions();
      options.interlaced = false;
      duplicate.saveAs(target, options, true, Extension.LOWERCASE);
      previewPath = target.fsName;
    } catch (previewFailure) { previewError = String(previewFailure); }
    finally {
      if (duplicate) { try { duplicate.close(SaveOptions.DONOTSAVECHANGES); } catch (ignoredClose) {} }
      if (oldDialogs !== null) app.displayDialogs = oldDialogs;
      try { app.activeDocument = original; } catch (ignoredActivate) {}
    }
    return alphaPsJson({ name: original.name, sourcePath: sourcePath, width: width, height: height, spots: spots, previewPath: previewPath, previewError: previewError });
  } catch (error) {
    if (duplicate) { try { duplicate.close(SaveOptions.DONOTSAVECHANGES); } catch (ignored2) {} }
    if (oldDialogs !== null) { try { app.displayDialogs = oldDialogs; } catch (ignored3) {} }
    return alphaPsJson({ error: String(error) });
  }
}
