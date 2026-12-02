# Community ratings

## Where ratings live

One rating per user and fragrance in `user_fragrances.rating` (the existing
column — no parallel table). A rating without a collection entry uses a hidden
`tested` entry, the same mechanism reviews use.

- Scale **0.5–5 in steps of 0.5**, enforced by the database
  (`user_fragrances_rating_range`) and re-checked by the server function.
- `rated_at`: when the rating was given or last changed (set by a trigger;
  users cannot write it). Older ratings got the entry's creation time.
- Diary (wear) logs keep their own per-wear rating; it does **not** count for
  the community score.

### Writing

`rate_fragrance(p_fragrance_id, p_rating)` (SECURITY INVOKER, so RLS applies;
the user is `auth.uid()`, never a client value):

- a number → insert the hidden entry or update the existing entry's rating;
- `null` → remove the rating; a hidden entry left with no rating and no review
  is deleted.

The collection form no longer edits the rating, and removing a fragrance from
the collection keeps the rating (the entry becomes hidden).

## Aggregates (per fragrance)

| Column         | Meaning                                                    |
| -------------- | ---------------------------------------------------------- |
| `rating_count` | number of ratings (v)                                      |
| `rating_sum`   | sum of ratings                                             |
| `rating_avg`   | real mean R = sum / count, 2 decimals; `NULL` when unrated |
| `rating_dist`  | 10 counters: index 1 = 0.5★ … index 10 = 5★                |

Kept by `apply_fragrance_rating_delta` from the collection trigger: O(1) atomic
updates that lock the fragrance row, so concurrent votes never get lost.
`recompute_fragrance_rating_stats(id)` recounts from scratch (repair /
verification; the tests check both always agree).

Private entries count anonymously in the aggregates, but never show on the
profile to other people.

## Bayesian score (rankings only)

```
W = v/(v+m) · R + m/(v+m) · C
```

- One function: `bayesian_rating(v, r, m, c)`. Nothing else computes it.
- `C` = `community_mean_rating()`: the mean of every stored rating.
- `m` comes from `app_settings` (change it in one place):

| key                       | default | used by                       |
| ------------------------- | ------- | ----------------------------- |
| `ranking_min_votes`       | 100     | best rated, best new releases |
| `ranking_min_votes_year`  | 30      | best this year                |
| `ranking_min_votes_month` | 10      | best this month               |

Fragrance pages always show the **real mean**; W is only used to order
rankings.

## Rankings — `fragrance_rankings(kind, brand, family, concentration, gender, limit, offset)`

| kind             | order                                                                                                                       |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `best`           | W (all-time)                                                                                                                |
| `popular`        | number of ratings, then W                                                                                                   |
| `new`            | W, released this year or last year                                                                                          |
| `year` / `month` | ratings given in the current calendar year / month only: v and R from that period, C = mean of that period, m from settings |

Unrated fragrances never appear. Page: `/rankings` (linked from Discover and the
footer). Discover's "Top rated" uses the same function.

## UI

- Fragrance page: community block (mean with up to 2 decimals, stars, count,
  10-bar distribution) and "Your rating" stars that save on click.
- Profile → **Ratings** tab: count, personal mean, personal distribution (each
  bar filters the list), list sortable by recent / highest / lowest.
