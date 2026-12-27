# Serving orders after assignments have been fixed

A [North Carolina State University study](https://repository.lib.ncsu.edu/server/api/core/bitstreams/5afe53ce-dbc3-4138-a636-df89f339a56f/content#page=95) used three of seven shredded cheese samples per consumer. [Ball (1997)](https://doi.org/10.1016/S0950-3293%2896%2900026-2) discusses balancing positions and predecessors in incomplete sensory blocks. [SensoMineR](https://cran.r-project.org/web/packages/SensoMineR/refman/SensoMineR.html) exposes rank and succession counts in optimaldesign, including an example with ten panelists, five products and three samples per person.

Here the operator already has tray assignments. Some have been served. Can we improve order without moving products between trays or losing comparisons? The need for mid-session repair is a use hypothesis. The examples use independently constructed allocations. The seven-product example cycles the offsets 0, 1 and 3 modulo seven, repeated three times with the first three rows locked. No claimed performance comparison against a design generator with different constraints.

## What is optimised

Let P count unordered pairs of occurrences of the same product in the same slot. Let Q count unordered pairs of occurrences of the same ordered adjacency. Each tray contributes three position cells and two directed edges, without wraparound. For either table, sum c(c−1)/2 over cell counts c. With a fixed total this is equivalent to minimising the sum of squared counts. This objective weights frequent products more heavily. A balanced allocation of three occurrences and a balanced allocation of six have different scores.

Minimise P first and Q second. With m trays the scalar multiplier for P is one greater than choose(2m,2), so no gain in Q can override even a one-unit loss in P. Integers remain exact at the input limits. Locked rows contribute to all counts. Repeated trays remain distinct in the output.

## Solver

- `core.mjs` precomputes six possible orders and five cell indices per flexible tray. Inserting into a cell of count c costs c. Deletion reverses the update. A seeded local search takes the best strict single-row improvement, tries pairs when stalled, and restarts. The initial sheet is always an incumbent.
- A bound for P fills the least occupied remaining positions independently for each product. The resulting marginal costs increase, so selecting the cheapest is optimal in this relaxation. For Q, each flexible tray contributes capacity one on each possible directed edge. Pooling the cheapest 2f marginal costs for f flexible trays relaxes the per-tray constraints.
- A second Q bound groups triples with identical membership. The six orders each use two edges from one of two directed three-cycles. For k trays assigned to one orientation, distribute 2k edges over three cells with a cap of k each. Equivalently omit one edge per tray. Try every split between orientations, counting interactions with locked trays and ignoring collisions between different flexible groups. Add locked collisions once and take the stronger Q bound. For the seven-product case this catches unavoidable repeats that the pooled relaxation misses.
- Branch and bound keeps permutation indices nondecreasing among identical flexible triples. Reassigning their orders among tray IDs changes neither score. At each node update the P bound for three affected products and combine it with the larger of the root Q bound and Q already incurred. Prune if this cannot improve the incumbent. A proof requires a bound hit or complete search. Worst-case work grows as 6^f. Default limits are 120,000 local trials and 240,000 branch extensions. A worker keeps the browser responsive.
- Up to 32 distinct tied incumbents encountered during optimisation are compared for lost and unresolved contrasts. This tie sample has no completeness guarantee. The solver does not claim to find every optimal order.

## Which differences can be estimated?

For tray t and slot j, assume an additive tray intercept, a slot effect, a direct product effect and the effect of the immediately previous product, absent in slot one. Subtract the first observation on each tray to remove that tray's intercept. A direct pairwise difference is estimable exactly when the corresponding contrast vector belongs to the row space of this reduced matrix. Residual degrees of freedom equal 2m minus its rank.

`design.mjs` uses fraction-free elimination and reduces common factors. Entries passed to a multiplication have magnitude at most 2²⁵ on the Number path, bounding a difference of products by 2⁵¹. Larger reduced entries trigger an exact BigInt restart. [Independent checks](rankcheck.py) instead form the full design matrix with a separate indicator for every tray and all three slots. Python Fraction elimination computes its null space. A contrast must vanish on every basis vector.

Balancing can confound a previously estimable comparison or exhaust the residual degrees of freedom. `plan.mjs` preserves the input's estimable pairs and retains positive residual degrees of freedom when initially positive. If the balance winner violates either condition, try strictly improving orders sorted by (P,Q). For up to five flexible trays and twelve total, enumerate all orders. Otherwise consider up to 5,000 one- and two-row changes around the balance result and input, testing the best 512 distinct improving candidates. Fall back to the input if needed. An optimality label for a protected result requires complete protected search or a feasible match to the proven unrestricted optimum.

These checks say nothing about power, effect sizes or representativeness. A full-rank comparison can have high variance. Keeping a single residual degree of freedom may leave little evidence about noise. Check the displayed change. There is no repair of sample membership, assessor allocation or washout.

## Reproducible tests

| Gate | Retained result |
| --- | --- |
| No false optimality claims on at least 240 small cases | [Exhaustive Python check](evidence/reference.json) matched 240/240 optima over 2,239,440 orders. Seed 20261227. 190 cases had locks, 203 had ties and 116 had incompatible component minima. Nine kinds of deliberate corruption were rejected. |
| Independent model check | [614 full matrices](evidence/rank.json) on 261 inputs agreed on rank, residual df and unresolved pairs, including 92 protected alternatives. |
| Challenge protection on the six affected small benchmark panels | [All 20,736 orders](evidence/protected.json) scored. The full matrix test excluded every strictly better order under the safeguards. Rows record case ID, orders, better orders tested and protected cost. |
| Rejection and integrity | 16 Node groups include a [damaged fixed tray](evidence/rejected.json), exhausted budgets, malformed CSV and a disconnected panel. |
| Browser | [Four widths](evidence/browser.txt), keyboard, bilingual labels, print media, cell tracing, lock changes, blocked exports in unsafe preview, invalid data recovery, 120 trays, refresh, file equality and console checks. Chromium touch emulation only. No physical phone, printer or screen reader tests. |

## Comparisons and counterexamples

[Benchmark](benchmark.mjs) and [records](evidence/benchmark.json) include three named cases followed by 120 generated panels of 6–25 trays sampled from 4–9 codes with 20% lock probability. Seed 17431 for data, 73 for search. All methods start with the same rows, bounds and scoring. Each gets at most 36,000 trials or branch extensions and a 2 s time check. Trial costs differ. A random trial redraws every open tray, while a local trial changes one or two. The hybrid splits the allowance equally between paired local search and search-tree nodes. The table measures unrestricted balance before protection. Method order rotates across trials.

| Method | Proven / 120 | Median ms | Worst ms |
| --- | ---: | ---: | ---: |
| Best of random orders | 24 | 20.50 | 49.23 |
| Single-row descent with restarts | 34 | 1.85 | 13.32 |
| Paired search with restarts | 36 | 1.68 | 7.40 |
| Hybrid | 75 | 1.29 | 21.89 |
| Hybrid retaining first tie only | 75 | 1.26 | 20.25 |

Hybrid wins / ties / losses on the ordered score were 75/45/0 against random, 26/88/6 against single-row descent and 17/93/10 against paired search. The split budget can sacrifice good local moves. Both tie policies lost at least one previously estimable comparison in nine panels. This motivated explicit protection.

The default planner uses the larger production budget above. Its results are separate from the equal-budget contest. Twelve panels required protection. The recommended sheet improved the input score in 119 cases, kept the input for case 109 and had a proof in 80 cases. Median time was 8.33 ms and the longest was 358.22 ms. In case 109 even orders improving balance while retaining comparisons can eliminate residual df. The original [conflict example](examples/trade.csv) instead has zero residual df from the start. The unrestricted score [2,0] loses the 100–101 comparison. The protected optimum [3,0] preserves it.

Single CPU on Linux AMD EPYC 9V74, Node 24.22.3, 256 MiB old-space cap. Run the README benchmark with taskset on one allowed core. Peak process RSS was 89,076 KiB. For 120 trays with 3, 7 and 16 available codes, the planner took 1.00, 43.04 and 40.90 ms against a 10 s stress gate. The latter two exhausted the proof budget. Timings are single-run measurements. These samples do not bound worst-case runtime.

## Packaging

[release.py](release.py) builds deterministic ZIPs from explicit file lists. The site contains 11 files and performs no input uploads. The source package includes a checksum manifest. Optional Python UI tests use Playwright (Apache-2.0), pyee (MIT), greenlet (MIT and PSF terms) and typing_extensions (PSF terms). No dependency code is bundled.
