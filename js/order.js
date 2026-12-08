/* List pages: each card's button adds or removes that cultivar in the shared basket (see basket.js). */
(function () {
  var cfg = window.ORDER, B = window.Basket;
  var cards = [].slice.call(document.querySelectorAll(".card"));
  if (!cfg || !B) return;

  function paint(c) {
    var on = B.has(cfg.listKey, c.dataset.name), b = c.querySelector(".toggle");
    var closed = window.Closed && window.Closed.closed;
    c.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.disabled = !!closed; /* holiday closure, see closed.js */
    b.textContent = closed ? "Ordering is paused" : on ? "✓ Added (tap to remove)" : "Add to order · R" + cfg.price;
  }
  function sync() { cards.forEach(paint); }

  cards.forEach(function (c) {
    c.querySelector(".toggle").addEventListener("click", function () {
      if (window.Closed && window.Closed.closed) return;
      if (B.has(cfg.listKey, c.dataset.name)) B.remove(cfg.listKey, c.dataset.name);
      else { var ty = c.querySelector(".type"); B.add(cfg.listKey, cfg.label, c.dataset.name, cfg.price, ty ? ty.textContent.trim() : ""); }
    });
  });
  B.onChange(sync);
  if (window.Closed) window.Closed.onChange(sync);
  sync();

  var find = document.getElementById("find");
  if (find) find.addEventListener("input", function (e) {
    var q = e.target.value.toLowerCase().trim();
    cards.forEach(function (c) { c.hidden = q && c.dataset.search.indexOf(q) === -1; });
    [].slice.call(document.querySelectorAll(".grp-sec")).forEach(function (sec) {
      sec.hidden = !sec.querySelector(".card:not([hidden])");
    });
  });
})();
