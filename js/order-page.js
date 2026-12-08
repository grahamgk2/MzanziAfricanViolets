/* Order page: review the shared basket, send the order through Web3Forms, copy it, or download a PDF summary.
   Nothing is stored or sent until the customer presses "Send order".
   Changing an order: the shop owner messages the customer a change link (order.html#c=...). It loads the order that
   was sent into the basket, and "Send changed order" emails us what was added and removed (see orderlink.js). */
(function () {
  var B = window.Basket;
  if (!B) return;
  var $ = function (id) { return document.getElementById(id); };
  var empty = $("op-empty"), main = $("op-main"), done = $("op-done"), lines = $("op-lines"), totalEl = $("op-total"), warn = $("op-warn");
  var form = $("orderform"), status = $("op-status"), sendBtn = $("op-send");
  var L = window.OrderLink;
  var snapshot = null; /* the order as sent, kept so the PDF and copy still work after the basket is cleared */

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function cust() {
    return {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
      town: form.elements.town.value.trim(),
      delivery: (form.querySelector("input[name=delivery]:checked") || {}).value || "",
      extra: form.elements.extra.value.trim(),
      notes: form.elements.notes.value.trim()
    };
  }

  function setVal(name, v) { if (!form.elements[name].value) form.elements[name].value = v || ""; }

  /* Fill the form from the order being changed. Name and email stay fixed so the change matches the original order. */
  function fillCustomer(c) {
    ["name", "email", "phone", "town", "extra", "notes"].forEach(function (k) { setVal(k, c[k]); });
    form.elements.name.readOnly = form.elements.email.readOnly = true;
    [].slice.call(form.querySelectorAll("input[name=delivery]")).forEach(function (r) {
      if (r.value === c.delivery && !form.querySelector("input[name=delivery]:checked")) { r.checked = true; r.dispatchEvent(new Event("change")); }
    });
  }

  /* Holiday closure (closed.js): show the notice instead of the order form. An order that was already sent stays on screen. */
  var C = window.Closed;
  function closedNow() { return !!(C && C.closed); }
  function showClosed() {
    if (snapshot || locked) return;
    $("op-closed").hidden = !closedNow();
    if (closedNow()) { empty.hidden = main.hidden = true; $("op-closed-msg").textContent = C.text; window.scrollTo(0, 0); }
    else render();
  }

  /* Paid orders are locked: show why, and drop any half-made change */
  var locked = false;
  function lock(ref) {
    locked = true;
    if (B.change()) B.clear();
    empty.hidden = main.hidden = true;
    $("op-locked").hidden = false;
    $("op-locked-msg").textContent = "Order " + ref + " has been paid, so it can't be changed here any more. Please message us on WhatsApp or Facebook, or email mzanziafricanviolets@gmail.com, and we will help.";
    window.scrollTo(0, 0);
  }

  /* Opened from a change link: load that order into the basket */
  function startChange() {
    if (!/^#c=/.test(location.hash) || !L || closedNow()) return; /* while closed, keep the link in the address bar */
    var d = L.decode(location.hash.slice(3));
    history.replaceState(null, "", location.pathname + location.search);
    if (!d || !d.r || !d.g || !d.g.length) { status.textContent = "Sorry, that change link is not valid. Please ask us for a new one."; return; }
    L.isPaid(d.r).then(function (paid) {
      if (paid) { lock(d.r); return; }
      var cur = B.change();
      if (B.count() && !(cur && cur.ref === d.r) && !window.confirm("Your basket has leaves in it. Replace them with order " + d.r + " so you can change it?")) return;
      var list = [];
      d.g.forEach(function (g) {
        g[1].forEach(function (it) { list.push({ l: L.keyOf(g), lab: g[0], n: it[0], p: it[1], t: it[2] || "" }); });
      });
      form.reset();
      B.beginChange({ ref: d.r, rev: d.v || 1, cust: { name: d.n, email: d.e, phone: d.p, town: d.t, delivery: d.d, extra: d.x, notes: d.o } }, list);
    });
  }

  /* A change that was started earlier (page reloaded, or paid since): check again */
  function recheck() {
    var ch = B.change();
    if (ch) L.isPaid(ch.ref).then(function (paid) { if (paid) lock(ch.ref); });
  }

  /* The extra line asks for a street address (door) or a locker (locker) */
  [].slice.call(form.querySelectorAll("input[name=delivery]")).forEach(function (r) {
    r.addEventListener("change", function () {
      var locker = /locker/.test(r.value);
      $("dl-extra-row").hidden = false;
      $("dl-extra-label").textContent = locker ? "Locker name or location (optional)" : "Street address and suburb (optional)";
    });
  });

  function current() {
    var c = B.change();
    return { groups: B.groups(), total: B.total(), count: B.count(), cust: cust(), change: c ? B.diff() : null, ref: c ? c.ref : "", rev: c ? c.rev + 1 : 1 };
  }

  function names(list) { return list.map(function (it) { return "- " + it.n + " (" + B.money(it.p) + ")"; }).join("\n"); }

  function orderText(s) {
    var t;
    if (s.change) {
      t = "Hello, I would like to change my order " + s.ref + ". I have added " + s.change.added.length + " and removed " + s.change.removed.length + ".\n\n";
      if (s.change.added.length) t += "Added:\n" + names(s.change.added) + "\n\n";
      if (s.change.removed.length) t += "Removed:\n" + names(s.change.removed) + "\n\n";
      t += "My order is now:\n\n";
    } else t = "Hello, I would like to order the following leaves:\n\n";
    if (s.ref) t = "Order reference: " + s.ref + (s.rev > 1 ? " (revision " + s.rev + ")" : "") + "\n\n" + t;
    s.groups.forEach(function (g) {
      t += g.lab + "\n";
      g.items.forEach(function (it) { t += "- " + it.n + " (" + B.money(it.p) + ")\n"; });
      t += "\n";
    });
    t += "Total: " + B.money(s.total) + " (" + s.count + " item" + (s.count === 1 ? "" : "s") + ", excluding postage)\n\n";
    t += "Name: " + (s.cust.name || "") + "\nEmail: " + (s.cust.email || "") + "\nPhone: " + (s.cust.phone || "") + "\nDelivery town: " + (s.cust.town || "") + "\n";
    t += "Courier delivery: " + (s.cust.delivery || "") + "\n";
    if (s.cust.extra) t += (/locker/.test(s.cust.delivery) ? "Locker: " : "Street address: ") + s.cust.extra + "\n";
    if (s.cust.notes) t += "Notes: " + s.cust.notes + "\n";
    return t;
  }

  /* Links for the shop owner only (they are in the email we receive). The order travels in the part after the #,
     which browsers never send to a server. The invoice link opens the page that builds the draft invoice (.odt);
     the change link is what the owner messages the customer so they can change this order (see startChange). */
  function orderObject(s) {
    var c = s.cust, d = {
      r: s.ref, v: s.rev, n: c.name, e: c.email, p: c.phone, t: c.town, d: c.delivery, x: c.extra, o: c.notes,
      g: s.groups.map(function (g) { return [g.lab, g.items.map(function (it) { return [it.n, it.p, it.t || ""]; }), g.l]; })
    };
    if (s.change) {
      d.a = s.change.added.map(function (it) { return it.n; });
      d.m = s.change.removed.map(function (it) { return it.n; });
    }
    return d;
  }

  function drawLines(into, s, removable) {
    into.innerHTML = "";
    var added = s.change ? s.change.added.map(function (it) { return it.l + "|" + it.n; }) : [];
    s.groups.forEach(function (g) {
      into.appendChild(el("h3", "", g.lab));
      var ul = el("ul", "lines");
      g.items.forEach(function (it) {
        var li = el("li");
        li.appendChild(el("span", "n", it.n));
        if (added.indexOf(it.l + "|" + it.n) >= 0) li.appendChild(el("span", "tag", "added"));
        li.appendChild(el("span", "p", B.money(it.p)));
        if (removable) {
          var b = el("button", "rm", "×");
          b.type = "button";
          b.setAttribute("aria-label", "Remove " + it.n);
          b.addEventListener("click", function () { B.remove(it.l, it.n); });
          li.appendChild(b);
        }
        ul.appendChild(li);
      });
      into.appendChild(ul);
    });
  }

  var filledFor = "";

  /* The box at the top of the page while changing an order: what was added and removed, and Undo for removed leaves */
  function drawChange(ch) {
    var d = B.diff(), box = $("op-change");
    box.hidden = !ch;
    sendBtn.textContent = ch ? "Send changed order" : "Send order";
    $("op-cancel").textContent = ch ? "Cancel changes" : "Cancel order";
    if (!ch) return;
    $("op-change-h").textContent = "Changing order " + ch.ref;
    $("op-change-n").textContent = "Added: " + d.added.length + ". Removed: " + d.removed.length + ".";
    var rm = $("op-removed");
    rm.innerHTML = "";
    if (!d.removed.length) return;
    rm.appendChild(el("h3", "", "Removed (tap Undo to keep a leaf)"));
    var ul = el("ul", "lines");
    d.removed.forEach(function (it) {
      var li = el("li", "gone");
      li.appendChild(el("span", "n", it.n));
      li.appendChild(el("span", "p", B.money(it.p)));
      var b = el("button", "rm undo", "Undo");
      b.type = "button";
      b.addEventListener("click", function () { B.add(it.l, it.lab, it.n, it.p, it.t); });
      li.appendChild(b);
      ul.appendChild(li);
    });
    rm.appendChild(ul);
  }

  function render() {
    if (snapshot || locked) return; /* order already sent, or locked because it was paid */
    if (closedNow()) return; /* holiday closure */
    var n = B.count(), ch = B.change();
    if (ch && filledFor !== ch.ref) { fillCustomer(ch.cust); filledFor = ch.ref; }
    if (!ch && filledFor) { filledFor = ""; form.elements.name.readOnly = form.elements.email.readOnly = false; form.reset(); $("dl-extra-row").hidden = true; }
    empty.hidden = n > 0 || !!ch;
    main.hidden = n === 0 && !ch;
    drawChange(ch);
    if (!n && !ch) return;
    var s = current();
    drawLines(lines, s, true);
    var tot = B.total();
    totalEl.textContent = "Total: " + B.money(tot) + " (excluding postage)";
    warn.hidden = tot >= B.MIN;
    warn.textContent = tot < B.MIN ? "The minimum order is " + B.money(B.MIN) + ". Please " + (n ? "add " + B.money(B.MIN - tot) + " more." : "keep or add some leaves.") : "";
  }

  /* ---- copy ---- */
  function copyText(s, btn) {
    var t = orderText(s);
    var p = navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject();
    p.then(function () { btn.textContent = "Copied!"; }, function () { window.prompt("Copy your order:", t); });
    setTimeout(function () { btn.textContent = "Copy order text"; }, 2500);
  }

  /* ---- PDF ---- */
  function latin(s) { return String(s).replace(/[^\x00-\xff]/g, "").replace(/\s+/g, " ").trim(); }

  function pdf(s) {
    var J = window.jspdf && window.jspdf.jsPDF;
    if (!J) { window.print(); return; }
    var d = new J({ unit: "mm", format: "a4" }), W = 210, M = 18, y = 22;
    function need(h) { if (y + h > 277) { d.addPage(); y = 22; } }
    function text(str, size, bold, x, align) {
      d.setFont("helvetica", bold ? "bold" : "normal");
      d.setFontSize(size);
      d.text(str, x == null ? M : x, y, align ? { align: align } : undefined);
    }
    text("Mzanzi African Violets", 18, true); y += 7;
    text("Order summary", 13, false); y += 6;
    text("Pringle Bay, Western Cape, South Africa  |  mzanziafricanviolets@gmail.com", 9, false); y += 5;
    text("Date: " + new Date().toLocaleDateString("en-ZA") + (s.ref ? "  |  Order reference: " + s.ref + (s.rev > 1 ? " (revision " + s.rev + ")" : "") : ""), 9, false); y += 9;
    var c = s.cust, any = false;
    [["Name", c.name], ["Email", c.email], ["Phone", c.phone], ["Delivery town", c.town], ["Courier delivery", c.delivery],
     [/locker/.test(c.delivery) ? "Locker" : "Street address", c.extra], ["Notes", c.notes]].forEach(function (r) {
      if (!r[1]) return;
      any = true;
      var wrapped = d.splitTextToSize(latin(r[1]), W - 2 * M - 30);
      need(5 * wrapped.length);
      text(r[0] + ":", 10, true);
      d.setFont("helvetica", "normal");
      d.text(wrapped, M + 30, y);
      y += 5 * wrapped.length;
    });
    if (any) y += 4;
    s.groups.forEach(function (g) {
      need(14);
      text(latin(g.lab), 12, true); y += 2;
      d.setDrawColor(150); d.line(M, y, W - M, y); y += 5;
      g.items.forEach(function (it) {
        var wrapped = d.splitTextToSize(latin(it.n) || "(name)", W - 2 * M - 25);
        need(5 * wrapped.length + 1);
        d.setFont("helvetica", "normal"); d.setFontSize(10);
        d.text(wrapped, M, y);
        d.text(B.money(it.p), W - M, y, { align: "right" });
        y += 5 * wrapped.length + 1;
      });
      y += 4;
    });
    need(30);
    d.setDrawColor(0); d.line(M, y, W - M, y); y += 6;
    text("Total (excluding postage)", 11, true);
    text(B.money(s.total), 11, true, W - M, "right"); y += 10;
    var note = "This is an order summary, not an invoice. We will reply with an invoice that lists the leaves available from your order, the postage quote, the total, and our banking details. Payment is by EFT.";
    d.setFont("helvetica", "normal"); d.setFontSize(9);
    var nl = d.splitTextToSize(note, W - 2 * M);
    need(5 * nl.length);
    d.text(nl, M, y);
    d.save("Mzanzi-order-summary-" + new Date().toISOString().slice(0, 10) + ".pdf");
  }

  /* ---- buttons ---- */
  $("op-copy").addEventListener("click", function () { copyText(current(), this); });
  $("op-pdf").addEventListener("click", function () { pdf(current()); });
  $("op-cancel").addEventListener("click", function () {
    var ch = B.change();
    if (!window.confirm(ch ? "Cancel your changes to order " + ch.ref + "? Your original order stays as you sent it." : "Cancel your order and remove all items?")) return;
    form.reset();
    $("dl-extra-row").hidden = true;
    status.textContent = "";
    B.clear();
  });
  $("done-copy").addEventListener("click", function () { copyText(snapshot, this); });
  $("done-pdf").addEventListener("click", function () { pdf(snapshot); });
  $("done-print").addEventListener("click", function () { window.print(); });

  /* ---- send ---- */
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var em = form.elements.email;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim())) {
      em.setAttribute("aria-invalid", "true");
      status.textContent = "Please enter a full email address, like name@example.com, so we can reply to you.";
      em.focus();
      return;
    }
    em.removeAttribute("aria-invalid");
    var ch = B.change();
    if (ch && !B.diff().added.length && !B.diff().removed.length) { status.textContent = "You have not changed anything yet. Add or remove leaves first."; return; }
    if (B.total() < B.MIN) { status.textContent = "The minimum order is " + B.money(B.MIN) + ". Please add more leaves first."; return; }
    var s = current();
    if (!s.ref) s.ref = L.ref();
    sendBtn.disabled = true;
    status.textContent = "Sending...";
    var data = {
      access_key: form.elements.access_key.value,
      subject: s.change
        ? "CHANGED order " + s.ref + " (revision " + s.rev + "): +" + s.change.added.length + " / -" + s.change.removed.length + ", " + B.money(s.total) + " from " + s.cust.name
        : "New leaf order " + s.ref + ": " + B.money(s.total) + " from " + s.cust.name,
      from_name: "Mzanzi African Violets website",
      name: s.cust.name,
      email: s.cust.email,
      phone: s.cust.phone,
      delivery_town: s.cust.town,
      courier_delivery: s.cust.delivery,
      address_or_locker: s.cust.extra,
      notes: s.cust.notes,
      message: orderText(s) + "\nDraft invoice (opens the editor, then download the .odt):\n" + L.invoice(orderObject(s)) +
        "\n\nChange link (message this to the customer if they want to change the order):\n" + L.change(orderObject(s)) +
        "\n\nOnce payment is received, lock this order against further changes:\n" +
        "1. Open a terminal in the website folder (C:\source\MzanziAfricanViolets).\n" +
        "2. Run: python scripts/mark_paid.py " + s.ref + "\n" +
        "3. Wait 1-2 minutes for GitHub Pages to publish. The change link then stops working.\n" +
        "(To undo: python scripts/mark_paid.py --undo " + s.ref + ")\n",
      botcheck: form.elements.botcheck.checked
    };
    var gate = ch ? L.isPaid(ch.ref) : Promise.resolve(false); /* paid since the page was opened? */
    var shut = C ? C.check() : Promise.resolve(false); /* closed since the page was opened? */
    Promise.all([gate, shut]).then(function (v) {
      var paid = v[0];
      if (v[1]) { showClosed(); return; }
      if (paid) { lock(ch.ref); return; }
      return fetch(form.action, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(data) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j.success) throw new Error(j.message || "failed");
        snapshot = s;
        B.clear();
        main.hidden = true;
        empty.hidden = true;
        done.hidden = false;
        $("done-h").textContent = s.change ? "Thank you, your change has been sent!" : "Thank you!";
        $("done-msg").textContent = s.change
          ? "We will reply with a revised invoice for order " + s.ref + ". Please wait for it before you pay. Keep a copy of your order below."
          : "Your order has been sent. Your reference is " + s.ref + ". We will reply by email with an invoice. Keep a copy of your order below. If you need to change it before you pay, tell us and we will send you a link.";
        drawLines($("done-lines"), snapshot, false);
        $("done-total").textContent = "Total: " + B.money(snapshot.total) + " (excluding postage)";
        window.scrollTo(0, 0);
      });
    })
      .catch(function () {
        status.textContent = "Sorry, your order could not be sent. Please use Copy order text and send it to mzanziafricanviolets@gmail.com, or message us on Facebook or WhatsApp.";
      })
      .then(function () { sendBtn.disabled = false; });
  });

  if (C) {
    C.onChange(showClosed);
    C.ready.then(function () { startChange(); recheck(); showClosed(); });
  } else { startChange(); recheck(); }
  B.onChange(render);
  render();
})();
