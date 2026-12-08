/* Holiday closure. closed.json (set with scripts/set_closed.py) says whether ordering is paused:
     {"closed": true, "until": "2026-12-27", "message": ""}
   While closed, every page shows a notice, the "Add to order" buttons are switched off and order.html cannot send.
   The shop reopens by itself on the "until" date (South African time), even if closed.json is not changed.
   If closed.json cannot be read the shop stays open, so a network hiccup never closes it by accident. */
(function () {
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var listeners = [];
  var C = window.Closed = {
    closed: false, until: "", text: "",
    onChange: function (f) { listeners.push(f); },
    /* Fresh check. Resolves true when ordering is closed right now. */
    check: check,
    ready: null
  };

  function today() { /* YYYY-MM-DD in South Africa */
    try { return new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Johannesburg" }); }
    catch (e) { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  }
  function nice(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? parseInt(m[3], 10) + " " + MONTHS[parseInt(m[2], 10) - 1] + " " + m[1] : "";
  }

  function apply(j) {
    var was = C.closed;
    var until = j && /^\d{4}-\d{2}-\d{2}$/.test(j.until || "") ? j.until : "";
    C.closed = !!(j && j.closed) && !(until && today() >= until);
    C.until = until;
    var when = nice(until);
    C.text = (j && j.message) || ("Orders are paused while we are on holiday. " + (when ? "Ordering opens again on " + when + ". " : "") + "You are welcome to browse.");
    document.documentElement.classList.toggle("shop-closed", C.closed);
    banner();
    if (was !== C.closed) listeners.forEach(function (f) { f(); });
    return C.closed;
  }

  function banner() {
    var b = document.getElementById("closed-banner"), head = document.querySelector("header.site-header");
    if (!C.closed || !head) { if (b) b.parentNode.removeChild(b); return; }
    if (!b) {
      b = document.createElement("p");
      b.id = "closed-banner";
      b.className = "closed-banner";
      b.setAttribute("role", "status");
      head.parentNode.insertBefore(b, head.nextSibling);
    }
    b.textContent = C.text;
  }

  function check() {
    return fetch("closed.json?_=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(apply)
      .catch(function () { return C.closed; });
  }

  C.ready = check();
  document.addEventListener("DOMContentLoaded", banner);
})();
