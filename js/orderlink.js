/* Order links shared by the order page and the draft-invoice page.
   An order travels inside a link, after the # (browsers never send that part to a server):
     invoice.html#<order>   opens the draft-invoice editor (for the shop owner)
     order.html#c=<order>   opens the order page ready to change that order (for the customer)
   Order object: {r: reference, v: revision, n,e,p,t,d,x,o: customer details,
                  g: [[list label, [[name, price, size], ...], list key], ...],
                  a: names added in this revision, m: names removed in this revision} */
(function () {
  var SITE = "https://grahamgk2.github.io/MzanziAfricanViolets/";
  var KEYS = { "African violet cultivars": "cultivars", "Species African violets": "species" }; /* for links made before list keys were included */

  function encode(o) {
    var bytes = new TextEncoder().encode(JSON.stringify(o)), s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decode(h) {
    h = String(h || "").replace(/^#/, "");
    if (!h) return null;
    try {
      var b = h.replace(/-/g, "+").replace(/_/g, "/");
      while (b.length % 4) b += "=";
      var s = atob(b), u = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(u));
    } catch (e) { return null; }
  }

  /* Short reference such as MAV-7K3F, with look-alike characters (0/O, 1/I) left out */
  function ref() {
    var a = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ", u = new Uint8Array(4), s = "MAV-";
    crypto.getRandomValues(u);
    for (var i = 0; i < 4; i++) s += a.charAt(u[i] % a.length);
    return s;
  }

  window.OrderLink = {
    SITE: SITE,
    encode: encode,
    decode: decode,
    ref: ref,
    /* Is this order marked as paid in paid.json (see scripts/mark_paid.py)? Resolves true or false; if the list
       cannot be read it resolves false, so a customer is never locked out by a network hiccup. */
    isPaid: function (r) {
      return fetch("paid.json?_=" + Date.now(), { cache: "no-store" })
        .then(function (x) { return x.json(); })
        .then(function (j) { return (j.paid || []).indexOf(r) >= 0; })
        .catch(function () { return false; });
    },
    keyOf: function (g) { return g[2] || KEYS[g[0]] || g[0]; },
    invoice: function (o) { return SITE + "invoice.html#" + encode(o); },
    change: function (o) {
      var c = {}; /* the change link carries the order as it stands, without this revision's added/removed notes */
      for (var k in o) if (k !== "a" && k !== "m") c[k] = o[k];
      return SITE + "order.html#c=" + encode(c);
    }
  };
})();
