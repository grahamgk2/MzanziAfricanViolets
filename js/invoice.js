/* Draft invoice: opened from the link in the order email. The order is in the link itself (after the #),
   so it never reaches a server. This page builds a LibreOffice Writer (.odt) draft in the browser. */
(function () {
  var status = document.getElementById("inv-status"), btn = document.getElementById("inv-dl");
  var LOGO = "images/hero.jpg";

  function decode() {
    var h = location.hash.replace(/^#/, ""), z = h.charAt(0) === "z";
    if (!h) return Promise.resolve(null);
    try {
      var b = h.slice(z ? 1 : 0).replace(/-/g, "+").replace(/_/g, "/");
      while (b.length % 4) b += "=";
      var bin = atob(b);
      if (!z) return Promise.resolve(JSON.parse(decodeURIComponent(escape(bin))));
      var u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      var ds = new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Response(ds).text().then(JSON.parse);
    } catch (e) { return Promise.resolve(null); }
  }

  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function ordinal(d) { var m = d % 100; if (m >= 11 && m <= 13) return "th"; return ["th", "st", "nd", "rd"][d % 10 > 3 ? 0 : d % 10]; }
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  /* ---- minimal zip writer (stored, no compression) ---- */
  var crcT = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    function u16(v) { return [v & 255, (v >> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = typeof f.data === "string" ? enc.encode(f.data) : f.data, crc = crc32(data);
      var head = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(head), name, data);
      central.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), name);
      off += head.length + name.length + data.length;
    });
    var csize = 0;
    central.forEach(function (c) { csize += c.length; });
    parts = parts.concat(central);
    parts.push(new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(csize), u32(off), u16(0))));
    return new Blob(parts, { type: "application/vnd.oasis.opendocument.text" });
  }

  /* ---- document ---- */
  var NS = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/"';
  var FONT = '<office:font-face-decls><style:font-face style:name="Arial" svg:font-family="Arial" style:font-family-generic="swiss"/></office:font-face-decls>';

  var STYLES = '<?xml version="1.0" encoding="UTF-8"?><office:document-styles ' + NS + ' office:version="1.2">' + FONT +
    '<office:styles><style:default-style style:family="paragraph"><style:text-properties style:font-name="Arial" fo:font-size="11pt"/></style:default-style>' +
    '<style:style style:name="Standard" style:family="paragraph" style:class="text"><style:text-properties style:font-name="Arial" fo:font-size="11pt"/></style:style></office:styles>' +
    '<office:automatic-styles><style:page-layout style:name="pm1"><style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" fo:margin-top="1.5cm" fo:margin-bottom="1.5cm" fo:margin-left="2.5cm" fo:margin-right="2.5cm"/></style:page-layout></office:automatic-styles>' +
    '<office:master-styles><style:master-page style:name="Standard" style:page-layout-name="pm1"/></office:master-styles></office:document-styles>';

  var RULE = '<text:p text:style-name="Rule"/>';
  function p(style, inner) { return '<text:p text:style-name="' + style + '">' + (inner || "") + "</text:p>"; }
  function hl(s) { return '<text:span text:style-name="Hl">' + esc(s) + "</text:span>"; }
  function line(name, price) { return p("Line", esc(name) + "<text:tab/>" + price); }

  function content(d, logoName) {
    var now = new Date(), dt = now.getDate() + '<text:span text:style-name="Sup">' + ordinal(now.getDate()) + "</text:span> " + MONTHS[now.getMonth()] + " " + now.getFullYear();
    var groups = d.g || [], sub = 0, body = "";
    body += '<text:p text:style-name="Right"><draw:frame draw:name="Logo" draw:style-name="fr1" text:anchor-type="paragraph" svg:x="0cm" svg:y="0cm" svg:width="5.5cm" svg:height="3.99cm" draw:z-index="0"><draw:image xlink:href="Pictures/' + logoName + '" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame>Mzanzi African Violets</text:p>';
    body += p("Right", '<text:a xlink:type="simple" xlink:href="https://grahamgk2.github.io/MzanziAfricanViolets/">grahamgk2.github.io/MzanziAfricanViolets</text:a>');
    body += p("Right", "Pringle Bay") + p("Right", "South Africa") + p("Right") + p("Right", dt) + p("Right") + p("Title", "Order Invoice") + p("Std") + p("Std");
    body += p("Std", "For: " + esc(d.n || ""));
    [d.x, d.t, d.p && "Phone: " + d.p, d.e && "Email: " + d.e].forEach(function (v) { if (v) body += p("Std", esc(v)); });
    body += RULE + p("Std") + p("Std", "Leaves:");
    groups.forEach(function (g, i) {
      if (i) body += p("Std");
      if (groups.length > 1) body += p("Std", '<text:span text:style-name="Bold">' + esc(g[0]) + "</text:span>");
      g[1].forEach(function (it) { sub += it[1]; body += line(it[0], "R " + it[1]); });
    });
    body += p("Std");
    body += p("RuleLine", esc("Shipping" + (d.d ? " (" + d.d + ")" : "")) + "<text:tab/>" + hl("R ____"));
    body += p("Total", "Total<text:tab/>" + hl("R " + sub + " + shipping"));
    body += p("Std") + p("Std", "Payment Details:") + RULE;
    body += p("Std", "Name: Mr Graham Goode") + p("Std", "Bank: FNB") + p("Std", "Account Type: Business Cheque Account");
    body += p("Std", "Account Number: " + hl("[add your account number]")) + p("Std", "Branch Code: 250655");

    var tab = '<style:tab-stops><style:tab-stop style:position="16cm" style:type="right"/></style:tab-stops>';
    return '<?xml version="1.0" encoding="UTF-8"?><office:document-content ' + NS + ' office:version="1.2">' + FONT +
      '<office:automatic-styles>' +
      '<style:style style:name="Std" style:family="paragraph" style:parent-style-name="Standard"/>' +
      '<style:style style:name="Right" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:text-align="end"/></style:style>' +
      '<style:style style:name="Title" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:text-align="end"/><style:text-properties fo:font-size="14pt" fo:font-weight="bold"/></style:style>' +
      '<style:style style:name="Line" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties>' + tab + '</style:paragraph-properties></style:style>' +
      '<style:style style:name="RuleLine" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:padding-bottom="0.1cm" fo:border-bottom="1.5pt solid #000000">' + tab + '</style:paragraph-properties></style:style>' +
      '<style:style style:name="Total" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties>' + tab + '</style:paragraph-properties><style:text-properties fo:font-weight="bold"/></style:style>' +
      '<style:style style:name="Rule" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:padding-bottom="0.1cm" fo:border-bottom="1.5pt solid #000000"/></style:style>' +
      '<style:style style:name="Note" style:family="paragraph" style:parent-style-name="Standard"><style:text-properties fo:font-size="9pt"/></style:style>' +
      '<style:style style:name="Hl" style:family="text"><style:text-properties fo:background-color="#ffff00"/></style:style>' +
      '<style:style style:name="Bold" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style>' +
      '<style:style style:name="Sup" style:family="text"><style:text-properties style:text-position="super 58%"/></style:style>' +
      '<style:style style:name="fr1" style:family="graphic"><style:graphic-properties style:wrap="right" style:vertical-pos="from-top" style:vertical-rel="paragraph" style:horizontal-pos="left" style:horizontal-rel="paragraph" fo:padding="0cm" fo:border="none"/></style:style>' +
      '</office:automatic-styles><office:body><office:text>' + body + "</office:text></office:body></office:document-content>";
  }

  function manifest(logoName) {
    return '<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">' +
      '<manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="application/vnd.oasis.opendocument.text"/>' +
      '<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>' +
      '<manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>' +
      '<manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>' +
      '<manifest:file-entry manifest:full-path="Pictures/' + logoName + '" manifest:media-type="image/jpeg"/></manifest:manifest>';
  }

  function build(d, logo) {
    var name = "logo.jpg";
    var meta = '<?xml version="1.0" encoding="UTF-8"?><office:document-meta ' + NS + ' office:version="1.2"><office:meta><dc:title>Order Invoice</dc:title></office:meta></office:document-meta>';
    return zip([
      { name: "mimetype", data: "application/vnd.oasis.opendocument.text" },
      { name: "META-INF/manifest.xml", data: manifest(name) },
      { name: "content.xml", data: content(d, name) },
      { name: "styles.xml", data: STYLES },
      { name: "meta.xml", data: meta },
      { name: "Pictures/" + name, data: logo }
    ]);
  }

  function fileName(d) {
    var n = new Date(), pad = function (x) { return (x < 10 ? "0" : "") + x; };
    var who = String(d.n || "Customer").replace(/[^A-Za-z0-9]+/g, "");
    return n.getFullYear() + "-" + pad(n.getMonth() + 1) + "-" + pad(n.getDate()) + "_" + MONTHS[n.getMonth()].slice(0, 3) + n.getDate() + ordinal(n.getDate()) + "_" + n.getFullYear() + "-" + who + ".odt";
  }

  function save(blob, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  var d;
  decode().catch(function () { return null; }).then(function (x) {
    d = x;
    if (!d || !d.g || !d.g.length) throw "none";
    return fetch(LOGO);
  }).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (buf) {
    var blob = build(d, new Uint8Array(buf)), name = fileName(d);
    btn.hidden = false;
    btn.addEventListener("click", function () { save(blob, name); });
    status.textContent = "Draft invoice for " + (d.n || "the customer") + " is ready.";
    save(blob, name);
  }).catch(function (e) {
    status.textContent = e === "none" ? "This link does not contain an order. Please use the link from the order email." : "Sorry, the draft could not be built.";
  });
})();
