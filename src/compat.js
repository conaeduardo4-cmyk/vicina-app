// Compatibilità: va importato per primo.
// Aggiunge le funzioni che mancano sui telefoni più vecchi (WebView Android prima della 93, iPhone prima di iOS 15.4):
// senza, la mappa (MapLibre 5) si ferma con un errore e resta grigia.

// serve davvero? (lo decidiamo prima di aggiungere le funzioni)
export const NEEDS_POLY = ![].at || !Object.hasOwn || !Promise.any;

// Scritta in JavaScript «vecchio» e senza riferimenti esterni: lo stesso codice viene passato, come testo,
// anche al motore della mappa, che lavora in un worker separato dove queste aggiunte non arriverebbero.
function poly() {
  var def = function (o, k, f) { try { if (o && !o[k]) Object.defineProperty(o, k, { value: f, writable: true, configurable: true }); } catch (e) { /* */ } };
  var at = function (n) { n = Math.trunc(n) || 0; if (n < 0) n += this.length; return n < 0 || n >= this.length ? undefined : this[n]; };
  def(Array.prototype, 'at', at);
  def(String.prototype, 'at', at);
  try { def(Object.getPrototypeOf(Int8Array.prototype), 'at', at); } catch (e) { /* */ }
  def(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(Object(o), k); });
  def(Array.prototype, 'findLast', function (f, t) { for (var i = this.length - 1; i >= 0; i--) if (f.call(t, this[i], i, this)) return this[i]; });
  def(Array.prototype, 'findLastIndex', function (f, t) { for (var i = this.length - 1; i >= 0; i--) if (f.call(t, this[i], i, this)) return i; return -1; });
  def(String.prototype, 'replaceAll', function (a, b) {
    if (a instanceof RegExp) return this.replace(a, b);
    return this.replace(new RegExp(String(a).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), typeof b === 'function' ? b : function () { return String(b); });
  });
  def(Promise, 'any', function (list) {
    var P = this;
    return new P(function (ok, ko) {
      var errs = [], left = 0, n = 0;
      var fail = function () { var e = new Error('All promises were rejected'); e.name = 'AggregateError'; e.errors = errs; ko(e); };
      Array.prototype.forEach.call(list, function (p) {
        var i = n++; left++;
        P.resolve(p).then(ok, function (e) { errs[i] = e; if (--left === 0) fail(); });
      });
      if (n === 0) fail();
    });
  });
}
poly();
export const WORKER_POLY = '(' + poly.toString() + ')();';
