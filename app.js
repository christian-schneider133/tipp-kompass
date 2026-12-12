// Tipp-Kompass – lädt data/tipps.json und data/wetten.json und zeichnet Startseite bzw. Bilanz.
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const chf = (v, sign) => (sign && v > 0 ? "+" : v < 0 ? "−" : "") + "Fr. " + Math.abs(v).toLocaleString("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (v, sign = true) => (sign && v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toLocaleString("de-CH", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " %";
  const q2 = (v) => Number(v).toLocaleString("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const zeit = (iso) => new Date(iso).toLocaleString("de-CH", { timeZone: "Europe/Zurich", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");
  const datum = (iso) => new Date(iso).toLocaleDateString("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric" });
  const STATUS = { offen: "offen", gewonnen: "gewonnen", verloren: "verloren", ungueltig: "ungültig" };
  const cls = (v) => (v > 0 ? "pos" : v < 0 ? "neg" : "");

  async function laden(p) {
    const r = await fetch(p + "?v=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error(p);
    return r.json();
  }

  // Kennzahlen aus dem Wettbuch
  function bilanz(buch, filter) {
    const alle = buch.wetten.filter(filter || (() => true));
    const fertig = alle.filter((w) => w.status === "gewonnen" || w.status === "verloren" || w.status === "ungueltig");
    const einsatz = fertig.filter((w) => w.status !== "ungueltig").reduce((s, w) => s + w.einsatz, 0);
    const gewinn = fertig.reduce((s, w) => s + (w.gewinn || 0), 0);
    const won = fertig.filter((w) => w.status === "gewonnen").length;
    const lost = fertig.filter((w) => w.status === "verloren").length;
    return {
      anzahl: alle.length, fertig: fertig.length, offen: alle.filter((w) => w.status === "offen").length,
      won, lost, einsatz, gewinn,
      rendite: einsatz ? (gewinn / einsatz) * 100 : 0,
      treffer: won + lost ? (won / (won + lost)) * 100 : 0,
      kapital: buch.startkapital + gewinn,
      kapitalPct: (gewinn / buch.startkapital) * 100,
    };
  }

  function statusVon(buch, leg) {
    // Status eines Tipps aus dem Wettbuch (Einzelwette bevorzugt)
    for (const w of buch?.wetten || []) for (const l of w.legs) if (l.id === leg.id && l.tipp === leg.tipp) return l;
    return null;
  }

  function tippZeile(t, buch, mitWarum) {
    const s = statusVon(buch, t);
    const st = s ? s.status : "offen";
    const res = s && s.resultat ? ` · Resultat ${esc(s.resultat)}` : "";
    return `<div class="tip">
      <div>
        <div class="m">${esc(t.liga)} · ${zeit(t.anstoss)}</div>
        <div class="t">${esc(t.heim)} – ${esc(t.gast)}</div>
        <div class="g">Tipp: <strong>${esc(t.tipp)}</strong> <span class="badge ${st}">${STATUS[st]}</span>${res}</div>
        <div class="chance">Trefferchance laut Modell <i><b style="width:${t.p}%"></b></i> ${t.p} %</div>
      </div>
      <div class="q num">${q2(t.quote)}<small>${t.quote_art === "markt" ? "Ø Markt" : "geschätzt"}</small></div>
      ${mitWarum && t.warum ? `<div class="why">${esc(t.warum)}</div>` : ""}
    </div>`;
  }

  function kombiKarte(k, buch, tag) {
    const pay = 20 * k.quote;
    return `<article class="card">
      <div class="card-h"><h3>${esc(k.titel)}</h3><span class="tag">${tag}</span></div>
      <div class="card-sub">${esc(k.text)}</div>
      ${k.legs.map((l) => tippZeile(l, buch)).join("")}
      <div class="kombi-total">
        <div><div class="lbl">Gesamtquote</div><b class="num">${q2(k.quote)}</b></div>
        <div class="pay">Fr. 20.– Einsatz → <strong class="num">Fr. ${q2(pay)}</strong> Auszahlung${k.p ? ` · Trefferchance ca. ${k.p} %` : ""}</div>
      </div>
    </article>`;
  }

  function scoreboard(buch) {
    const b = bilanz(buch);
    const el = $("#scoreboard");
    if (!el) return;
    el.innerHTML = `<div class="sb-h"><span>Unsere Bilanz seit ${datum(buch.start)}</span><span>Startkapital Fr. ${buch.startkapital}.–</span></div>
      <div class="sbv"><b class="num ${b.gewinn > 0 ? "up" : b.gewinn < 0 ? "down" : ""}">${chf(b.kapital)}</b><span>Kapital heute</span></div>
      <div class="sbv"><b class="num ${b.gewinn > 0 ? "up" : b.gewinn < 0 ? "down" : ""}">${pct(b.rendite)}</b><span>Rendite auf Einsatz</span></div>
      <div class="sbv"><b class="num">${b.fertig ? pct(b.treffer, false) : "–"}</b><span>Trefferquote</span></div>
      <div class="sbv"><b class="num">${b.fertig} / ${b.anzahl}</b><span>Wetten ausgewertet</span></div>`;
  }

  async function startseite() {
    let tipps, buch;
    try { [tipps, buch] = await Promise.all([laden("data/tipps.json"), laden("data/wetten.json")]); }
    catch (e) { $("#tipps").innerHTML = `<div class="empty">Die Tipps konnten nicht geladen werden. Bitte später nochmals versuchen.</div>`; return; }
    scoreboard(buch);
    $("#rundeMeta").textContent = `Runde ${tipps.runde} · veröffentlicht ${zeit(tipps.veroeffentlicht)} Uhr`;
    $("#tipps").innerHTML = `
      <div class="col">
        <article class="card">
          <div class="card-h"><h3>Die 5 Top-Tipps</h3><span class="tag">Höchste Trefferchance</span></div>
          <div class="card-sub">Die fünf Tipps, die unser Modell am wahrscheinlichsten hält. Tiefe Quoten, dafür häufige Treffer.</div>
          ${tipps.top5.map((t) => tippZeile(t, buch)).join("")}
        </article>
        <article class="card">
          <div class="card-h"><h3>2 Value-Wetten</h3><span class="tag">Quote zu hoch</span></div>
          <div class="card-sub">Hier hält das Modell den Tipp für wahrscheinlicher, als die Quote der Wettanbieter es ausdrückt. Seltener richtig, dafür lohnender.</div>
          ${tipps.value.map((t) => tippZeile(t, buch, true)).join("")}
        </article>
      </div>
      <div class="col">
        ${kombiKarte(tipps.kombi_top, buch, "Kombi aus den Top-Tipps")}
        ${kombiKarte(tipps.kombi_value, buch, "Mehr Risiko, mehr Quote")}
      </div>`;
  }

  // Kapitalverlauf als SVG-Linie
  function chart(buch) {
    const svg = $("#chart");
    const fertig = buch.wetten.filter((w) => w.status !== "offen" && w.ausgewertet_am).sort((a, b) => (a.letzter_anstoss < b.letzter_anstoss ? -1 : 1));
    const W = svg.clientWidth || 800, H = 260, P = { l: 58, r: 14, t: 14, b: 30 };
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    if (!fertig.length) {
      svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="var(--ink-3)" font-size="15">Die Kurve startet, sobald die ersten Spiele ausgewertet sind.</text>`;
      return;
    }
    const pts = [{ k: buch.startkapital, d: buch.start }];
    let k = buch.startkapital;
    for (const w of fertig) { k += w.gewinn || 0; pts.push({ k, d: w.letzter_anstoss, w }); }
    const ks = pts.map((p) => p.k);
    let lo = Math.min(...ks, buch.startkapital), hi = Math.max(...ks, buch.startkapital);
    const pad = Math.max(20, (hi - lo) * 0.15); lo -= pad; hi += pad;
    const x = (i) => P.l + (i / Math.max(1, pts.length - 1)) * (W - P.l - P.r);
    const y = (v) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
    const ticks = 4; let grid = "";
    for (let i = 0; i <= ticks; i++) {
      const v = lo + ((hi - lo) * i) / ticks;
      grid += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${P.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--ink-3)">${Math.round(v)}</text>`;
    }
    const base = `<line x1="${P.l}" x2="${W - P.r}" y1="${y(buch.startkapital)}" y2="${y(buch.startkapital)}" stroke="var(--ink-3)" stroke-dasharray="4 4"/>`;
    let segs = "";
    for (let i = 1; i < pts.length; i++) {
      const c = pts[i].k >= pts[i - 1].k ? "var(--win)" : "var(--loss)";
      segs += `<line x1="${x(i - 1)}" y1="${y(pts[i - 1].k)}" x2="${x(i)}" y2="${y(pts[i].k)}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
    }
    const dots = pts.slice(1).map((p, i) => `<circle cx="${x(i + 1)}" cy="${y(p.k)}" r="4" fill="${p.w.gewinn >= 0 ? "var(--win)" : "var(--loss)"}"><title>${esc(p.w.titel)}: ${chf(p.w.gewinn, true)} → Kapital ${chf(p.k)}</title></circle>`).join("");
    svg.innerHTML = grid + base + segs + dots + `<text x="${P.l}" y="${H - 8}" font-size="12" fill="var(--ink-3)">${datum(buch.start)}</text><text x="${W - P.r}" y="${H - 8}" text-anchor="end" font-size="12" fill="var(--ink-3)">${datum(pts[pts.length - 1].d)}</text>`;
  }

  function betKarte(w) {
    const g = w.gewinn == null ? `<span class="badge offen">offen</span>` : `<span class="${cls(w.gewinn)}">${chf(w.gewinn, true)}</span>`;
    return `<details class="bet ${w.status}">
      <summary>
        <div><div class="bt">${esc(w.titel)}</div><div class="bm">${esc(w.legs.length > 1 ? w.legs.length + " Spiele" : w.legs[0].liga)} · ${zeit(w.letzter_anstoss)} · Einsatz Fr. ${w.einsatz}.– <span class="badge ${w.status}">${STATUS[w.status]}</span></div></div>
        <div class="bq num">${q2(w.quote)}</div>
        <div class="bg num">${g}</div>
      </summary>
      <div class="legs">${w.legs.map((l) => `<div class="leg">
          <div><div><strong>${esc(l.heim)} – ${esc(l.gast)}</strong></div><div class="bm">${esc(l.liga)} · ${zeit(l.anstoss)} · Tipp: ${esc(l.tipp)} @ ${q2(l.quote)}${l.quote_art === "markt" ? "" : " (geschätzte Quote)"}</div></div>
          <div class="res num">${l.resultat ? esc(l.resultat) : "–"}</div>
          <span class="badge ${l.status}">${STATUS[l.status]}</span></div>`).join("")}</div>
    </details>`;
  }

  async function bilanzseite() {
    let buch;
    try { buch = await laden("data/wetten.json"); }
    catch (e) { $("#kpis").innerHTML = `<div class="empty">Die Bilanz konnte nicht geladen werden.</div>`; return; }
    const b = bilanz(buch);
    $("#stand").textContent = buch.aktualisiert ? `Zuletzt aktualisiert: ${zeit(buch.aktualisiert)} Uhr` : "";
    $("#kpis").innerHTML = `
      <div class="kpi big"><span>Kapital heute</span><b class="num ${cls(b.gewinn)}">${chf(b.kapital)}</b><small>Start: Fr. ${buch.startkapital}.– am ${datum(buch.start)}</small></div>
      <div class="kpi"><span>Gewinn / Verlust</span><b class="num ${cls(b.gewinn)}">${chf(b.gewinn, true)}</b><small>${pct(b.kapitalPct)} vom Startkapital</small></div>
      <div class="kpi"><span>Rendite auf Einsatz</span><b class="num ${cls(b.rendite)}">${pct(b.rendite)}</b><small>Gewinn ÷ eingesetztes Geld</small></div>
      <div class="kpi"><span>Trefferquote</span><b class="num">${b.won + b.lost ? pct(b.treffer, false) : "–"}</b><small>${b.won} gewonnen · ${b.lost} verloren</small></div>
      <div class="kpi"><span>Wetten</span><b class="num">${b.anzahl}</b><small>${b.fertig} ausgewertet · ${b.offen} offen</small></div>`;
    chart(buch);
    addEventListener("resize", () => chart(buch));

    const arten = [["top", "Top-Tipps (Einzel)"], ["value", "Value-Wetten (Einzel)"], ["kombi_top", "Top-Kombi"], ["kombi_value", "Value-Kombi"]];
    $("#types").innerHTML = `<thead><tr><th>Wettart</th><th>Wetten</th><th>Treffer</th><th>Einsatz</th><th>Gewinn / Verlust</th><th>Rendite</th></tr></thead><tbody>` +
      arten.map(([a, n]) => { const t = bilanz(buch, (w) => w.art === a); return `<tr><td>${n}</td><td class="num">${t.anzahl}</td><td class="num">${t.won} / ${t.won + t.lost}</td><td class="num">${chf(t.einsatz)}</td><td class="num ${cls(t.gewinn)}">${chf(t.gewinn, true)}</td><td class="num ${cls(t.rendite)}">${t.fertig ? pct(t.rendite) : "–"}</td></tr>`; }).join("") + `</tbody>`;

    let filter = "alle";
    const liste = () => {
      const f = { alle: () => true, einzel: (w) => w.legs.length === 1, kombi: (w) => w.legs.length > 1, gewonnen: (w) => w.status === "gewonnen", verloren: (w) => w.status === "verloren", offen: (w) => w.status === "offen" }[filter];
      const runden = [...buch.runden].sort((a, c) => c.nr - a.nr);
      const html = runden.map((r) => {
        const ws = buch.wetten.filter((w) => w.runde === r.nr && f(w));
        if (!ws.length) return "";
        const rb = bilanz(buch, (w) => w.runde === r.nr);
        return `<h3 class="round-h">Runde ${r.nr} · ${datum(r.veroeffentlicht)}<span class="${cls(rb.gewinn)}">${rb.fertig ? chf(rb.gewinn, true) : "noch offen"}</span></h3>` + ws.map(betKarte).join("");
      }).join("");
      $("#bets").innerHTML = html || `<div class="empty">Keine Wetten in dieser Auswahl.</div>`;
    };
    document.querySelectorAll(".chip").forEach((c) => c.addEventListener("click", () => {
      filter = c.dataset.f;
      document.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
      liste();
    }));
    liste();
  }

  if (document.body.dataset.seite === "start") startseite();
  if (document.body.dataset.seite === "bilanz") bilanzseite();
})();
