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

---

# Batch 3 + enrichment

|            | After batch 2 | After batch 3    |
| ---------- | ------------- | ---------------- |
| Fragrances | 1,240         | **1,647** (+407) |
| Brands     | 96            | **108** (+12)    |

New official stores: Afnan (+69), Paris Corner (+94), Mizensir (42), Clean
Beauty Collective (36), Atelier des Ors (28), The Different Company (23),
Goldfield & Banks (20), Snif (19), Maison Matine (17), Ellis Brooklyn (13),
Essential Parfums (11), Henry Rose (11), Orto Parisi (+9), Maison Louis Marie
(8), Marc-Antoine Barrois (5).

Enrichment: 32 existing records got the concentration stated on their official
product description (Kayali 20, Maison Crivelli 8, Swiss Arabian 3, Ormonde
Jayne 1) — migration `20261212100000`, rows updated in place.

Importer: concentration also read from the official description (never from
the ingredient list, never from a bare word like "Cologne" in a name);
French pyramid labels; "other" matches any concentration when checking for
existing records; existing names compared without spaces ("9PM" = "9 PM");
`--types` matches by prefix. The duplicate detector now compares within a house
only.

Open points:

- Maison Crivelli "Absinthe Boréale" exists twice in the database (one row
  without concentration, one EDP) since batch 2. The data files now keep one;
  removing the extra row needs approval.
- Snif "The Ideal Lover" is not in Snif's current official catalogue.
- Pyramids: most stores give notes only in prose (e.g. Xerjoff), which is not
  converted automatically to avoid misreading.

---

# Sniff London

Official store: **sniff-london.com** (the domain `sniff.london` does not exist).
11 references, all Eau de Parfum, 30 ml / 50 ml: Honeypot Original, Intense,
Matcha, Vanilla (flankers linked to Original), The Charismatic, The Charmer,
The Dandy, The Ideal Lover, The Natural, The Rake, The Star.

- Pyramids exactly as listed on the official pages for 6 references; The Dandy
  has none (its list mixes notes with descriptors such as "Spicy Florals",
  "Animalic Accords", "Salty Musk").
- Honeypot pages list "scent facets", used as accords.
- 8 notes added to the vocabulary: balsamic, chocolate, coumarin, green notes,
  honeysuckle, orchid, powdery notes, sugar cane.
- Prices are not stored (Scentlog has no price data; they change).
- **Images not added**: the bottle photos belong to the brand and there is no
  licence to reuse them. They can be added with the admin image upload once
  Sniff London gives permission (or with own photos).
- `data/my-collection.json`: "The Ideal Lover" moved from pending to items
  (`sniff-the-ideal-lover-edp`).
