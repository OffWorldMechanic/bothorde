/* BotHorde whole-horde zip helper.
   Fetches many bot zips with limited concurrency, then packs them store-only
   (no recompression) so a 40-bot horde stays smooth on a phone. */
(function (root) {
  'use strict';
  var HZ = {};
  HZ.CONCURRENCY = 4;

  HZ.safeName = function (name) {
    var s = String(name || 'bot')
      .replace(/[\/\\?%*:|"<>]/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\.+$/, '')
      .slice(0, 120);
    return s || 'bot';
  };

  HZ.fileNameFor = function (bot) {
    var base = (bot && bot.name) ? ('BotHorde-' + bot.name) : ((bot && bot.slug) || 'bot');
    var ver = (bot && bot.versionLabel) ? ('-' + bot.versionLabel) : '';
    return HZ.safeName(base + ver) + '.zip';
  };

  HZ.tick = function () {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  };

  HZ.mapPool = async function (items, limit, fn) {
    var out = new Array(items.length);
    var next = 0;
    async function worker() {
      for (;;) {
        var idx = next++;
        if (idx >= items.length) return;
        out[idx] = await fn(items[idx], idx);
      }
    }
    var n = Math.max(1, Math.min(limit || HZ.CONCURRENCY, items.length || 1));
    var workers = [];
    for (var w = 0; w < n; w++) workers.push(worker());
    await Promise.all(workers);
    return out;
  };

  HZ.shouldRetry = function (err) {
    var code = err && err.code;
    if (code === 'slow_down' || code === 'sign_in_required' || code === 'not_owned' ||
        code === 'no_approved_revision' || code === 'no_longer_available' || code === 'not_found') {
      return false;
    }
    return true;
  };

  HZ.withRetry = async function (fn) {
    try {
      return await fn();
    } catch (err) {
      if (!HZ.shouldRetry(err)) throw err;
      await new Promise(function (resolve) { setTimeout(resolve, 350); });
      return await fn();
    }
  };

  function uniqueName(name, used) {
    var key = name.toLowerCase();
    if (!used[key]) return name;
    var m = name.match(/^(.*?)(\.[^.]+)?$/);
    var stem = (m && m[1]) || name;
    var ext = (m && m[2]) || '';
    var n = 2, cand;
    do {
      cand = stem + '-' + n + ext;
      n++;
    } while (used[cand.toLowerCase()]);
    return cand;
  }

  function fflateLib() {
    if (typeof root.fflate !== 'undefined') return root.fflate;
    if (typeof require === 'function') {
      try { return require('./vendor/fflate-0.8.2.min.js'); } catch (e) {}
    }
    return null;
  }

  /* Pack already-zipped bot files with method STORE (no recompression).
     Yields between files so the UI can paint. */
  HZ.zipStore = async function (files, opts) {
    var lib = fflateLib();
    if (!lib || !lib.Zip || !lib.ZipPassThrough) throw new Error('fflate is missing');
    var onFile = opts && opts.onFile;
    return new Promise(function (resolve, reject) {
      var chunks = [];
      var zip = new lib.Zip(function (err, chunk, final) {
        if (err) { reject(err); return; }
        if (chunk && chunk.length) chunks.push(chunk);
        if (final) {
          var total = 0, i;
          for (i = 0; i < chunks.length; i++) total += chunks[i].length;
          var out = new Uint8Array(total);
          var off = 0;
          for (i = 0; i < chunks.length; i++) { out.set(chunks[i], off); off += chunks[i].length; }
          resolve(out);
        }
      });
      (async function () {
        var used = Object.create(null);
        for (var i = 0; i < files.length; i++) {
          var f = files[i];
          var name = uniqueName(HZ.safeName(f.name || ('bot-' + (i + 1) + '.zip')), used);
          used[name.toLowerCase()] = true;
          var entry = new lib.ZipPassThrough(name);
          zip.add(entry);
          entry.push(f.data || new Uint8Array(0), true);
          if (onFile) onFile(i + 1, files.length, name);
          await HZ.tick();
        }
        zip.end();
      })().catch(reject);
    });
  };

  /* items: array of {name, slug, ...}. downloadFn(item) -> {name, data: Uint8Array}.
     Retries a failed download once. Failures are named; the rest still zip. */
  HZ.collectAndZip = async function (items, downloadFn, onProgress) {
    var total = items.length;
    var done = 0;
    var failed = [];
    var packed = [];
    if (!total) return { zip: null, files: [], failed: [] };
    var results = await HZ.mapPool(items, HZ.CONCURRENCY, async function (item) {
      try {
        var file = await HZ.withRetry(function () { return downloadFn(item); });
        if (!file || !file.data) throw new Error('empty');
        return { ok: true, file: file, item: item };
      } catch (err) {
        return { ok: false, item: item, error: err };
      } finally {
        done++;
        if (onProgress) onProgress({ phase: 'download', done: done, total: total, name: item && item.name });
      }
    });
    for (var i = 0; i < results.length; i++) {
      var r = results[i];
      if (r.ok) packed.push(r.file);
      else failed.push({ name: (r.item && (r.item.name || r.item.slug)) || 'Unknown bot', error: r.error });
    }
    if (!packed.length) return { zip: null, files: [], failed: failed };
    if (onProgress) onProgress({ phase: 'pack', done: 0, total: packed.length });
    var zip = await HZ.zipStore(packed, {
      onFile: function (n, t) { if (onProgress) onProgress({ phase: 'pack', done: n, total: t }); }
    });
    return { zip: zip, files: packed, failed: failed };
  };

  if (typeof module === 'object' && module.exports) module.exports = HZ;
  root.BHHordeZip = HZ;
})(typeof self !== 'undefined' ? self : globalThis);
