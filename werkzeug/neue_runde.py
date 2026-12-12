#!/usr/bin/env python3
"""Tipp-Kompass: legt aus der daten.json der Fussball-Zentrale eine neue Wett-Runde an.

Aufruf:
  python3 werkzeug/neue_runde.py --daten /pfad/zur/daten.json [--veroeffentlicht 2026-12-12T09:30:00Z]

Schreibt:
  data/tipps.json   – was die Startseite anzeigt (aktuelle Runde)
  data/wetten.json  – fortlaufendes Wettbuch (wird nur ergaenzt, nie geloescht)

Regeln:
  * Pro Runde 9 Wetten zu je CHF 20: 5 Top-Tipps, 2 Value-Wetten, Top-Kombi, Value-Kombi.
  * Gewertet werden nur Spiele, die NACH der Veroeffentlichung anfangen.
    Ein Kombi zaehlt nur, wenn alle seine Spiele nach der Veroeffentlichung anfangen.
  * Gibt es fuer diese daten.json (Feld "stand") schon eine Runde, passiert nichts.
"""
import argparse, json, os, sys
from datetime import datetime, timezone

EINSATZ = 20.0
BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIGEN = {"SSL": "Super League", "BL": "Bundesliga", "DFB": "DFB-Pokal", "CL": "Champions League",
         "EL": "Europa League", "ECL": "Conference League", "PL": "Premier League",
         "LL": "La Liga", "SA": "Serie A", "L1": "Ligue 1"}


def lade(p, leer):
    if os.path.exists(p):
        with open(p, encoding="utf-8") as fh:
            return json.load(fh)
    return leer


def speichere(p, obj):
    with open(p, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False, indent=1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--daten", required=True)
    ap.add_argument("--veroeffentlicht", help="UTC-Zeitpunkt der Veroeffentlichung (Standard: jetzt)")
    A = ap.parse_args()

    d = lade(A.daten, None)
    an = d["analysen"]
    fx = {f["id"]: f for f in d["fixtures"]}
    jetzt = A.veroeffentlicht or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    buch = lade(os.path.join(BASIS, "data", "wetten.json"), {"startkapital": 1000, "einsatz": EINSATZ, "start": "2026-12-12", "runden": [], "wetten": []})
    if any(r["stand"] == d["stand"] for r in buch["runden"]):
        print(f"Runde fuer Stand {d['stand']} existiert schon – nichts zu tun.")
        return
    rnr = len(buch["runden"]) + 1

    def spiel(fid):
        f = fx[fid]
        return {"id": fid, "liga": LIGEN.get(f["l"], f["l"]), "anstoss": f["dt"], "heim": f["h"], "gast": f["a"]}

    def leg(fid, tipp=None):
        a = an["spiele"][fid]
        w = a["w"]
        s = spiel(fid)
        s.update({"tipp": tipp or w["t"], "markt": w["key"], "p": w["p"], "quote": w["q"],
                  "quote_art": "markt" if "Markt" in w.get("qt", "") else "modell",
                  "text": a.get("t", ""), "gruende": a.get("g", [])[:3], "sterne": a.get("s")})
        return s

    top5 = [leg(i) for i in an["top5"]]
    value = []
    for v in an["value"][:2]:
        l = leg(v["id"])
        l["warum"] = v["warum"]
        value.append(l)

    def kombi(k, titel):
        legs = [leg(x["id"], x["t"]) for x in k["legs"]]
        q = 1.0
        for x in legs:
            q *= x["quote"]
        return {"titel": titel, "text": k.get("text", ""), "quote": round(q, 2), "p": k.get("p"), "legs": legs}

    ks = kombi(an["kombi_sicher"], "Top-Kombi")
    ks["text"] = "Die 5 Top-Tipps in einem Schein. Tiefe Einzelquoten, zusammen eine ordentliche Gesamtquote."
    kv = kombi(an["kombi_value"], "Value-Kombi")
    kv["text"] = "Value-Tipps in einem Schein. Deutlich höhere Quote, aber auch deutlich mehr Risiko als die Top-Kombi."

    tipps = {"runde": rnr, "stand": d["stand"], "veroeffentlicht": jetzt, "top5": top5, "value": value,
             "kombi_top": ks, "kombi_value": kv, "hinweis": an.get("hinweis_ausfaelle", "")}
    speichere(os.path.join(BASIS, "data", "tipps.json"), tipps)

    neu = []
    def add(art, titel, legs, quote):
        ok = all(x["anstoss"] > jetzt for x in legs)
        if not ok:
            print(f"Uebersprungen (schon angepfiffen): {titel}")
            return
        neu.append({"nr": f"R{rnr}-{len(neu)+1}", "runde": rnr, "art": art, "titel": titel,
                    "einsatz": EINSATZ, "quote": round(quote, 2),
                    "legs": [{k: x[k] for k in ("id", "liga", "anstoss", "heim", "gast", "tipp", "markt", "quote", "quote_art")} | {"status": "offen", "resultat": None} for x in legs],
                    "status": "offen", "gewinn": None, "letzter_anstoss": max(x["anstoss"] for x in legs)})

    for x in top5:
        add("top", f"{x['heim']} – {x['gast']}: {x['tipp']}", [x], x["quote"])
    for x in value:
        add("value", f"{x['heim']} – {x['gast']}: {x['tipp']}", [x], x["quote"])
    add("kombi_top", f"Top-Kombi ({len(ks['legs'])} Tipps)", ks["legs"], ks["quote"])
    add("kombi_value", f"Value-Kombi ({len(kv['legs'])} Tipps)", kv["legs"], kv["quote"])

    buch["runden"].append({"nr": rnr, "stand": d["stand"], "veroeffentlicht": jetzt, "wetten": len(neu)})
    buch["wetten"].extend(neu)
    buch["aktualisiert"] = jetzt
    speichere(os.path.join(BASIS, "data", "wetten.json"), buch)
    print(f"FERTIG: Runde {rnr} mit {len(neu)} Wetten zu CHF {EINSATZ:.0f}")


if __name__ == "__main__":
    main()
