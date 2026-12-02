# Catalogue expansion — December 2026 (batch 1)

## Before → after

|                  | Before | After          |
| ---------------- | ------ | -------------- |
| Fragrances       | 529    | **802** (+273) |
| Brands           | 83     | **86** (+3)    |
| Notes vocabulary | 140    | 147            |

New brands: Carner Barcelona, Etat Libre d'Orange, Rayhaan.

| Brand                 | Added         | Source (official)      |
| --------------------- | ------------- | ---------------------- |
| Xerjoff               | 124 (4 → 128) | xerjoff.com            |
| Rayhaan               | 45            | rayhaanperfumes.me     |
| Carner Barcelona      | 37            | carnerbarcelona.com    |
| Etat Libre d'Orange   | 37            | etatlibredorange.com   |
| Initio Parfums Privés | 16 (5 → 21)   | initioparfums.com      |
| Issey Miyake          | 14 (5 → 19)   | isseymiyakeparfums.com |

Every new record has `src=` (official page), `verified=2026-12-02`, `conf=medium`.

## Legal sources researched

| Source                          | Size                             | Usable?                                      |
| ------------------------------- | -------------------------------- | -------------------------------------------- |
| Official brand sites            | per brand                        | **Yes** — facts, own wording, source cited   |
| Wikidata (CC0)                  | 409 perfumes                     | Yes, but tiny: useful only for cross-checks  |
| Open Beauty Facts (ODbL)        | 459 perfumes, mostly supermarket | Small; share-alike licence                   |
| Fragrantica, Parfumo, Basenotes | large                            | **No**: terms forbid extraction / block bots |

There is no large open fragrance database; growth comes from official sites,
brand by brand.

## Pending (needs a decision or another route)

- **Blocked to automated access (403):** Jo Malone London, Valentino Beauty,
  Louis Vuitton, Lorenzo Pazzaglia. Not bypassed. Options: brand press kits,
  authorised retailers that allow reuse, or manual entry.
- **Penhaligon's:** site renders with JavaScript, catalogue not readable here.
- **Orto Parisi:** only a country picker is reachable.
- **Sospiro:** domain not reachable from this environment (network allowlist).
- **Issey Miyake:** please confirm it is the brand meant by "iced".
- **Data conflicts (existing records untouched):** Xerjoff Alexandria II is EDP
  here but sold as Parfum officially; Initio Musk Therapy is EDP here, Extrait on
  the official listing. Decide whether to correct the existing records.
- **Packaging-only editions not imported:** Xerjoff NeoRio colour flacons, Blank
  Page / Signed / Crystal / Pride / Anniversary editions; "Game, Set & Match" and
  "Timeless Set" (unclear whether sets).
- **Incomplete records:** new references have no year, perfumer, family or
  accords (not stated reliably on the stores); pyramids only where every note
  maps to the vocabulary (Carner 5, Etat Libre 3). Next step: enrichment.
- **Possible duplicate to review:** Halloween Man vs Halloween Man X (likely two
  different products).

## Recommended next batches

1. Shopify-based niche houses (fast, official): Nishane, Maison Crivelli,
   Juliette Has a Gun, Matière Première, Memo Paris, Essential Parfums,
   Ormonde Jayne, Histoires de Parfums, Kilian, Tiziana Terenzi, Fragrance One.
2. Arabian houses with official stores: Lattafa, Afnan, Armaf, Maison Alhambra,
   French Avenue, Paris Corner, Fragrance World, Ahmed Al Maghribi.
3. Enrichment of the new references (notes, perfumers, years) from each
   product page, then families/accords.

---

# Batch 2

|            | After batch 1 | After batch 2    |
| ---------- | ------------- | ---------------- |
| Fragrances | 802           | **1,240** (+438) |
| Brands     | 86            | **96** (+10)     |

| Brand                      | Added | Official source                                                |
| -------------------------- | ----- | -------------------------------------------------------------- |
| Amouage                    | 54    | amouage.com                                                    |
| Zoologist (new)            | 43    | zoologistperfumes.com                                          |
| Memo Paris (new)           | 40    | memoparis.com                                                  |
| Kayali (new)               | 36    | kayali.com                                                     |
| Vilhelm Parfumerie (new)   | 31    | vilhelmparfumerie.com                                          |
| Floraïku (new)             | 30    | floraiku.com                                                   |
| Juliette Has a Gun (new)   | 30    | juliettehasagun.com                                            |
| D.S. & Durga (new)         | 29    | dsanddurga.com                                                 |
| Histoires de Parfums (new) | 29    | histoiresdeparfums.com                                         |
| Ormonde Jayne (new)        | 29    | ormondejayne.com                                               |
| Imaginary Authors (new)    | 27    | imaginaryauthors.com                                           |
| BDK Parfums                | 23    | bdkparfums.com                                                 |
| Maison Crivelli            | 19    | maisoncrivelli.com                                             |
| Swiss Arabian              | 18    | swissarabian.com (only products whose page confirms EDP/spray) |

Corrections (approved): Xerjoff Alexandria II → Parfum, Initio Musk Therapy →
Extrait (migration `20261211100000`, rows updated in place).

Importer improvements: `--types` filter, sizes merged across per-size listings,
gender from the store's Men/Women/Unisex labels, existing records skipped
automatically, oils/incense/bakhoor/candles excluded.

Not imported: Lattafa (lattafa-usa.com does not state it is official), stores
that rate-limited this session (Afnan, Maison Alhambra, Essential Parfums,
Goldfield & Banks, Orto Parisi — retry later), Swiss Arabian products without
an EDP/spray statement (likely oils).
