# Which browser tasks should we test first?

## Decision

Test five ways to finish work on small local files. Each produces an artifact that can be opened and checked independently. One file picker, local processing, preview and download flow serves all five. The site already ships the ZIP writer. No accounts, uploads or new runtime dependencies are needed.

I compared [main at e59b67e](https://github.com/saikiranreddyuppula/open-utility-tools/tree/e59b67ef46caaebb3e73bb387915c0b47b1c2f65) with the [published catalog](https://www.openutilitytools.com/catalog.json) on 2026-12-19. Both catalog files matched byte for byte at 1,037 entries. I checked tool names, descriptions, related pages and overlapping implementations, and excluded the scope of [open PR 6](https://github.com/saikiranreddyuppula/open-utility-tools/pull/6), including the general archive tool, XLSX, PDF and media proposals. [PR 26](https://github.com/saikiranreddyuppula/open-utility-tools/pull/26) was already on main. The [earlier audit](unnecessary-tools-report-2026-06-03.md) also warns about splitting one job across pages. Examples of cuts include vertical image stacking (sprite merger), comparing CSV revisions (change report) and building a single calendar invite. Related modes such as rename rules and split criteria stay together.

## What the evidence supports

I searched public Stack Exchange sites by task via [advanced search](https://api.stackexchange.com/docs/advanced-search), inspected question titles and view counts, and checked the leading use cases against question text. Each row links to a distinct public question. The short label summarizes the question, and the number is its cumulative view count at collection. The proposal and all scores are my inferences. Views include repeat readers and accumulate with age. Technical communities overrepresent desktop and programming problems. This is a deliberately sampled backlog. It cannot estimate search volume, unique demand here, conversion or impact.

The scope mismatch matters. The [lowercase request](https://superuser.com/questions/65302) includes subfolders, the [duplicate request](https://superuser.com/questions/46690) asks about deletion and the [large CSV request](https://stackoverflow.com/questions/20602869) exceeds 500 MB. This batch handles selected files, produces copies or a report and caps CSV inputs at 4 MiB. The [group-by request](https://superuser.com/questions/1497133) asks for a different scale too, about 300 files from three million rows. It supports the grouping criterion. Demand for small jobs still needs testing. [Batch naming on macOS](https://superuser.com/questions/152627) and [finding duplicates on Windows](https://superuser.com/questions/8223) also show the jobs across platforms. The [Labor Department timesheet](https://www.dol.gov/agencies/whd/WorkWise-timesheet) and [CFPB worksheets](https://www.consumerfinance.gov/consumer-tools/educator-tools/your-money-your-goals/toolkit/) document alternative time and finance workflows. Their availability alone gives no traffic estimate.

**Scoring** uses `2D + 2U + G − C`. Ties reflect editorial order, favoring shared implementation and straightforward output checks. One-point differences are weak signals.

- **D, demand evidence.** A directly relevant task with at least 10,000 views scores 4, at least 1,000 scores 3, and fewer scores 2. Adjacent questions score 1 regardless of views. Direct relevance concerns the job, even when the requested platform or scale differs.
- **U, usefulness.** 4 for a repeatable handoff or a costly manual job with a checkable result, 3 for a bounded decision or workflow, 2 for occasional specialist use, 1 for limited actionability.
- **G, catalog gap.** 4 for an absent workflow, 3 for a missing stage next to existing tools, 2 for partial coverage and 1 for a feature best folded into another page.
- **C, implementation cost.** 1 for bounded native operations with existing helpers, 2 for additional validation or mapping, 3 for complex state, compatibility or domain rules, 4 for a new engine, major safety risk or extensive fidelity tests. Estimates assume on-device execution.

## Top ten task definitions

The links point to tools already live at the time of review. They provide a manual next step or a way to prepare or verify inputs. No user files pass between pages.

| Rank and job | Inputs | Expected output | Existing tools to finish the job |
|---|---|---|---|
| 1. Rename a batch for delivery | Files and a lowercase, numbering or literal replacement rule | Before/after list and flat ZIP of unchanged file bytes. Stop on ambiguous names. | [File Glob Preview](https://www.openutilitytools.com/tools/glob-preview/) · [File Hash](https://www.openutilitytools.com/tools/file-hash/) |
| 2. Review redundant copies | Two or more local files | Report of byte-identical groups, selection positions and surplus bytes. Originals stay put. | [File Hash](https://www.openutilitytools.com/tools/file-hash/) · [Data Size Converter](https://www.openutilitytools.com/tools/data-size-converter/) |
| 3. Fix a legacy text export | Text file, source encoding and desired BOM | Readable preview and UTF-8 file preserving line breaks. Flag invalid sequences. | [UTF-8 Byte Inspector](https://www.openutilitytools.com/tools/encoding-utf8-byte-inspector/) · [Unicode Inspector](https://www.openutilitytools.com/tools/unicode-inspector/) |
| 4. Stack periodic reports | CSV files sharing field names, possibly reordered | One CSV with one header, aligned columns and original record order. Lookup Join adds columns instead. | [CSV Header Renamer](https://www.openutilitytools.com/tools/csv-rename-headers/) · [CSV Deduplicate Rows](https://www.openutilitytools.com/tools/csv-dedupe/) · [CSV Viewer](https://www.openutilitytools.com/tools/csv-viewer/) |
| 5. Prepare separate imports | CSV and a row cap or exact grouping column | ZIP of complete CSVs with repeated headers and counts. Split Column divides a single field. | [CSV Delimiter Converter](https://www.openutilitytools.com/tools/csv-delimiter-converter/) · [CSV Column Selector](https://www.openutilitytools.com/tools/csv-column-selector/) · [CSV Viewer](https://www.openutilitytools.com/tools/csv-viewer/) |
| 6. Consolidate bookmarks | Two browser HTML exports and a duplicate policy | Importable HTML preserving folders and a conflict list. Needs safe parsing of untrusted exports. | [URL Normalizer](https://www.openutilitytools.com/tools/web-url-normalizer/) · [URL Parser](https://www.openutilitytools.com/tools/url-parser/) |
| 7. Check a backup | Two selected directory trees and ignore patterns | Relative paths added, missing and changed. Needs a fallback for restricted directory pickers. | [File Glob Preview](https://www.openutilitytools.com/tools/glob-preview/) · [File Hash](https://www.openutilitytools.com/tools/file-hash/) |
| 8. Recover mail attachments | Local EML files and a size cap | Named attachments plus message-to-file manifest. Nested MIME and unsafe names need fixtures. | [MIME Type Lookup](https://www.openutilitytools.com/tools/mime-types/) · [File Hash](https://www.openutilitytools.com/tools/file-hash/) |
| 9. Separate binary records | File and block lengths, or parts and manifest | Ordered pieces and a verified reconstructed file. Needs bounded streaming and interrupted-save recovery. | [Data Size Converter](https://www.openutilitytools.com/tools/data-size-converter/) · [File Hash](https://www.openutilitytools.com/tools/file-hash/) · [Download / Transfer Time Calculator](https://www.openutilitytools.com/tools/data-transfer-time-calculator/) |
| 10. Plan RAID storage | Drive capacities, array layout and spare count | Usable and unused capacity with tolerance assumptions. Layout-specific guarantees need review. | [Data Size Converter](https://www.openutilitytools.com/tools/data-size-converter/) · [Data Transfer Rate Converter](https://www.openutilitytools.com/tools/data-rate-converter/) |

## Ranked candidates

Only ranks 1–5 are in this experiment. The rest need separate review. High interest in PDF or media jobs still leaves a substantial format and validation cost.

| Rank | Proposed task and deliverable | Public question and views | D | U | G | C | Score |
|---:|---|---|---:|---:|---:|---:|---:|
| 1 | Batch file renamer with case, sequence, collision review and a ZIP of copies | [Lowercase files in bulk · 206,741](https://superuser.com/questions/65302) | 4 | 4 | 4 | 1 | 19 |
| 2 | Exact duplicate file finder with byte savings and a portable report | [Find duplicate files on Mac · 41,411](https://superuser.com/questions/46690) | 4 | 4 | 4 | 1 | 19 |
| 3 | Text file to UTF-8 with a decoded preview and BOM controls | [UTF-16LE to UTF-8 · 27,981](https://superuser.com/questions/1786434) | 4 | 4 | 4 | 1 | 19 |
| 4 | Merge CSV files by header name in selection order | [Merge without repeated headers · 35,775](https://stackoverflow.com/questions/18020364) | 4 | 4 | 4 | 2 | 18 |
| 5 | Split CSV into header-bearing files by row count or group | [Split a CSV in a batch · 164,727](https://stackoverflow.com/questions/20602869) | 4 | 4 | 4 | 2 | 18 |
| 6 | Combine browser exports into one deduplicated bookmark tree | [Merge HTML bookmark files · 17,444](https://superuser.com/questions/38711) | 4 | 4 | 4 | 3 | 17 |
| 7 | Compare two folder snapshots and report missing and changed files | [Compare folders on Windows · 11,710](https://superuser.com/questions/680549) | 4 | 4 | 4 | 3 | 17 |
| 8 | Recover attachments from local messages with a manifest | [Extract EML attachments · 32,655](https://superuser.com/questions/629149) | 4 | 4 | 4 | 3 | 17 |
| 9 | Split binary blocks at specified offsets with a manifest for reassembly | [Split binary at known positions · 10,099](https://stackoverflow.com/questions/28857244) | 4 | 4 | 4 | 3 | 17 |
| 10 | Estimate usable storage, wasted capacity and drive tolerance | [Calculate RAID size · 46,768](https://superuser.com/questions/272990) | 4 | 3 | 4 | 1 | 17 |
| 11 | Extract a multi-contact VCF to a spreadsheet with repeated fields | [vCard to spreadsheet · 154,553](https://superuser.com/questions/692208) | 4 | 4 | 3 | 3 | 16 |
| 12 | Lay out a CSV address list on printable label stock with a start offset | [Mail merge repeats labels · 86,842](https://superuser.com/questions/482450) | 4 | 4 | 3 | 3 | 16 |
| 13 | Overlay changed regions in two PDF versions and list affected pages | [Compare two PDFs · 486,359](https://superuser.com/questions/46123) | 4 | 4 | 4 | 4 | 16 |
| 14 | Export embedded raster assets at native resolution | [Recover original PDF images · 129,901](https://superuser.com/questions/193485) | 4 | 4 | 3 | 4 | 15 |
| 15 | Rasterize selected PDF pages to images at a chosen resolution | [Render PDF to PNG · 194,327](https://stackoverflow.com/questions/2869908) | 4 | 4 | 3 | 4 | 15 |
| 16 | Map rows onto existing form fields and export filled copies | [Batch fill PDF forms · 28,827](https://superuser.com/questions/972659) | 4 | 4 | 3 | 4 | 15 |
| 17 | Record a chosen screen with optional mic and a local replay | [Record second display · 83,756](https://superuser.com/questions/782959) | 4 | 3 | 4 | 3 | 15 |
| 18 | Level a set of recordings to a loudness target and report clipping | [Normalize audio · 315,120](https://superuser.com/questions/323119) | 4 | 3 | 4 | 3 | 15 |
| 19 | Build a portable relative-path playlist from a folder | [Playlist from folders · 21,067](https://superuser.com/questions/217873) | 4 | 3 | 3 | 2 | 15 |
| 20 | Rank incident causes and export a cumulative share chart | [Plot Pareto chart · 61,658](https://stackoverflow.com/questions/53577630) | 4 | 3 | 3 | 2 | 15 |
| 21 | Turn transfers into a balanced Sankey diagram with leak warnings | [Flows from table · 34,431](https://stackoverflow.com/questions/50486767) | 4 | 3 | 4 | 3 | 15 |
| 22 | Show a starting balance, movements and ending balance as a waterfall | [Signed waterfall chart · 41,046](https://superuser.com/questions/1711738) | 4 | 3 | 3 | 2 | 15 |
| 23 | Find the sale price that covers payoff, commission and closing costs | [Selling break-even · 14,113](https://money.stackexchange.com/questions/6040) | 4 | 3 | 3 | 2 | 15 |
| 24 | Convert a price history to constant purchasing power using pasted indices | [Inflation calculations · 19,817](https://money.stackexchange.com/questions/21304) | 4 | 3 | 3 | 2 | 15 |
| 25 | Estimate concrete bags for multiple holes minus post displacement | [Concrete for posts · 132,525](https://diy.stackexchange.com/questions/87204) | 4 | 3 | 3 | 2 | 15 |
| 26 | Collect timestamped stills at intervals into an archive | [Extract video frames · 61,905](https://superuser.com/questions/984850) | 4 | 3 | 3 | 3 | 14 |
| 27 | Map selected folder sizes and list the largest subtrees | [Find folder size · 954,832](https://stackoverflow.com/questions/12813826) | 4 | 3 | 3 | 3 | 14 |
| 28 | Total split and overnight shifts with breaks on a weekly timecard | [Track work hours · 3,071](https://superuser.com/questions/1141599) | 3 | 3 | 4 | 2 | 14 |
| 29 | Set common PDF crop boxes with page previews | [Crop all pages · 14,311](https://superuser.com/questions/147993) | 4 | 3 | 3 | 4 | 13 |
| 30 | Review low-ink page candidates and export a cleaned document | [Remove blank PDF pages · 13,051](https://superuser.com/questions/1248528) | 4 | 3 | 3 | 4 | 13 |
| 31 | Review an offline PDF link inventory by destination and page | [Extract PDF hyperlinks · 25,854](https://stackoverflow.com/questions/27744210) | 4 | 3 | 3 | 4 | 13 |
| 32 | Save the original soundtrack without transcoding | [Extract MP4 audio · 51,827](https://superuser.com/questions/633752) | 4 | 3 | 3 | 4 | 13 |
| 33 | Align dialogue against a visual cue and remux | [Offset MP4 audio · 146,692](https://superuser.com/questions/982342) | 4 | 3 | 3 | 4 | 13 |
| 34 | Turn a short clip into a looping animated PNG | [Video to APNG · 27,048](https://superuser.com/questions/92495) | 4 | 3 | 3 | 4 | 13 |
| 35 | Compare screenshots with a threshold and a pixel difference map | [Subtract two images · 2,207](https://stackoverflow.com/questions/9026840) | 3 | 3 | 3 | 2 | 13 |
| 36 | Review duplicate messages by ID and export a clean mailbox | [Remove duplicate mail · 28,246](https://superuser.com/questions/158996) | 4 | 3 | 3 | 4 | 13 |
| 37 | Preflight an import against required fields and types with a rejection file | [Validate CSV · 10,003](https://stackoverflow.com/questions/2513642) | 4 | 3 | 2 | 3 | 13 |
| 38 | Chart labeled measurements with irregular spacing and export SVG | [Multiple XY series · 159,215](https://superuser.com/questions/770150) | 4 | 3 | 2 | 3 | 13 |
| 39 | Find coverage gaps and double bookings from a staff rota | [Employee shift scheduling · 4,291](https://superuser.com/questions/394458) | 3 | 3 | 4 | 3 | 13 |
| 40 | Compare multi-debt payment order with fixed monthly cash and rollover | [Snowball vs avalanche · 5,675](https://money.stackexchange.com/questions/157345) | 3 | 3 | 4 | 3 | 13 |
| 41 | Size trades or new contributions to reach target portfolio weights | [Rebalancing tool · 3,566](https://money.stackexchange.com/questions/2850) | 3 | 3 | 3 | 2 | 13 |
| 42 | Count travel days in rolling windows and flag overlapping trips | [Rolling stay limit · 67,250](https://travel.stackexchange.com/questions/13183) | 4 | 3 | 3 | 4 | 13 |
| 43 | Plan frame interval, recording time and storage for target playback | [Timelapse interval · 1,806](https://photo.stackexchange.com/questions/106336) | 3 | 3 | 3 | 2 | 13 |
| 44 | Tile artwork across sheets with overlap and trim marks | [Print a large poster · 1,739](https://superuser.com/questions/362151) | 3 | 3 | 3 | 3 | 12 |
| 45 | Fit a screencast under a size cap with a quality preview | [Compress static video · 4,541](https://superuser.com/questions/1093723) | 3 | 3 | 4 | 4 | 12 |
| 46 | Retag physical print density while preserving compressed pixels | [Change DPI without resampling · 83,262](https://superuser.com/questions/479197) | 4 | 2 | 3 | 3 | 12 |
| 47 | Turn a calendar export into a dated agenda spreadsheet | [ICS to table · 1,834](https://stackoverflow.com/questions/48709853) | 3 | 3 | 3 | 3 | 12 |
| 48 | Turn manager relationships into an org chart with cycle checks | [Make org chart · 7,178](https://superuser.com/questions/310508) | 3 | 3 | 3 | 3 | 12 |
| 49 | Compare vehicle ownership cost with lease caps and resale | [Lease or buy EV · 8,584](https://money.stackexchange.com/questions/73449) | 3 | 3 | 3 | 3 | 12 |

## Weaker or more speculative ideas

Scores below 12 fall here. Require better task evidence, a safer scope or lower implementation cost before considering these. A general question about a topic can inspire a hypothesis without demonstrating demand for that specific output.

| Rank | Proposed task and deliverable | Public question and views | D | U | G | C | Score |
|---:|---|---|---:|---:|---:|---:|---:|
| 50 | Impose folded signatures for two-sided printing with blanks | [Print PDF booklet · 7,052](https://superuser.com/questions/120942) | 3 | 3 | 3 | 4 | 11 |
| 51 | Assemble DOCX chapters while remapping styles and footnotes | [Combine Word documents · 3,062](https://stackoverflow.com/questions/72458104) | 3 | 3 | 3 | 4 | 11 |
| 52 | Project leave balances by pay period with a carryover cap | [Calculate vacation accrual · 281](https://superuser.com/questions/1397710) | 2 | 3 | 3 | 2 | 11 |
| 53 | Compare rent and home equity over a fixed stay under stated assumptions | [Rent or buy · 7,946](https://money.stackexchange.com/questions/63963) | 3 | 3 | 3 | 4 | 11 |
| 54 | Plan full drops and roll waste across pattern repeats | [Half-drop wallpaper · 238](https://diy.stackexchange.com/questions/258778) | 2 | 3 | 3 | 2 | 11 |
| 55 | Index mailbox senders and dates without exporting bodies | [Convert mbox to CSV · 651](https://stackoverflow.com/questions/65717822) | 2 | 3 | 3 | 3 | 10 |
| 56 | Find the first cash shortfall from dated bills, pay and starting balance | [Irregular income · 164](https://money.stackexchange.com/questions/169983) | 1 | 3 | 4 | 2 | 10 |
| 57 | Compare typefaces on custom text and check missing glyphs | [Local font viewer · 1,145](https://superuser.com/questions/386453) | 1 | 3 | 3 | 2 | 9 |
| 58 | Build a stock ledger and identify the first shortage per SKU | [Stock movement balances · 2,544](https://stackoverflow.com/questions/8890337) | 1 | 3 | 3 | 2 | 9 |
| 59 | Build a household budget, annualizing mixed frequencies and excluding transfers | [Budget card spending · 18,191](https://money.stackexchange.com/questions/48672) | 1 | 3 | 3 | 2 | 9 |
| 60 | Compare net transfer savings with fees and a rate reset | [Transfer promotion value · 665](https://money.stackexchange.com/questions/110) | 2 | 2 | 3 | 2 | 9 |
| 61 | Order loose aggregate from compacted volume, density and waste | [Crushed stone compaction · 88,739](https://diy.stackexchange.com/questions/49474) | 1 | 3 | 3 | 2 | 9 |
| 62 | Scale salt by water or total ingredient weight with explicit basis | [Brine percentage · 459](https://cooking.stackexchange.com/questions/107600) | 2 | 2 | 3 | 2 | 9 |
| 63 | Prepare measured ID prints with face guides and sheet layout | [Print passport photo · 11,028](https://superuser.com/questions/1063507) | 1 | 3 | 3 | 3 | 8 |
| 64 | Convert dated tasks to a printable project timeline | [Export Gantt chart · 309,395](https://superuser.com/questions/456318) | 1 | 3 | 3 | 3 | 8 |
| 65 | Apply merchant rules to a bank export with unmatched review | [Categorize transactions · 693](https://superuser.com/questions/1518760) | 1 | 3 | 3 | 3 | 8 |
| 66 | Compare refinance fees, interest and payoff at a chosen sale date | [Refinance before selling · 787](https://money.stackexchange.com/questions/144779) | 1 | 3 | 3 | 3 | 8 |
| 67 | Calculate framing distance for a subject, lens and sensor | [Crop sensor field of view · 25,111](https://photo.stackexchange.com/questions/1104) | 1 | 2 | 3 | 1 | 8 |
| 68 | Prepare a cut sheet of identical tickets with gutters | [Repeat a page per sheet · 84,725](https://superuser.com/questions/1365141) | 1 | 3 | 2 | 3 | 7 |
| 69 | Mark takes on a waveform and export a cue sheet | [Display a waveform · 30,058](https://superuser.com/questions/287143) | 1 | 2 | 4 | 3 | 7 |
| 70 | Smooth dated sensor readings and flag trend reversals | [Weighted moving average · 103,063](https://stackoverflow.com/questions/42869495) | 1 | 2 | 3 | 2 | 7 |
| 71 | Plan remaining attendance needed for a target with excused days | [Monthly attendance · 2,052](https://superuser.com/questions/1201417) | 1 | 2 | 3 | 2 | 7 |
| 72 | Compare plan costs across expected use and out-of-pocket limits | [High-deductible affordability · 4,670](https://money.stackexchange.com/questions/132452) | 1 | 3 | 3 | 4 | 7 |
| 73 | Test luggage rotation against entered size and weight limits | [Cabin bag dimensions · 10,393](https://travel.stackexchange.com/questions/88814) | 1 | 2 | 3 | 2 | 7 |
| 74 | Plan fixture quantity from coverage and target illuminance | [Combined bulb light · 36,569](https://diy.stackexchange.com/questions/121921) | 1 | 2 | 3 | 2 | 7 |
| 75 | Backplan starter refreshments and discard from desired bake mass | [Feed intervals · 83,141](https://cooking.stackexchange.com/questions/10992) | 1 | 2 | 3 | 2 | 7 |
| 76 | Find near and far focus limits from lens and sensor settings | [Sensor and focus depth · 29,905](https://photo.stackexchange.com/questions/12098) | 1 | 2 | 3 | 2 | 7 |
| 77 | Balance exposure changes across aperture, ISO and filter stops | [ISO versus ND · 3,541](https://photo.stackexchange.com/questions/4090) | 1 | 2 | 3 | 2 | 7 |
| 78 | Compare drivetrain rollout and cadence across sprocket sets | [Lower bike gearing · 13,882](https://bicycles.stackexchange.com/questions/9734) | 1 | 2 | 3 | 2 | 7 |
| 79 | Create matching accessible email signatures and check size | [Plain and HTML signatures · 20,805](https://superuser.com/questions/427244) | 1 | 2 | 3 | 3 | 6 |
| 80 | Draw a private pedigree from relationships and flag loops | [Family tree software · 173](https://superuser.com/questions/51043) | 1 | 2 | 3 | 3 | 6 |
| 81 | Allocate limited spots by weighted draw without replacement | [Weighted draws · 141,334](https://stackoverflow.com/questions/1761626) | 1 | 2 | 2 | 2 | 6 |
| 82 | Balance teams by rating with fixed group sizes | [Make random teams · 995](https://stackoverflow.com/questions/40789143) | 1 | 2 | 2 | 2 | 6 |
| 83 | Size housing payment headroom under user-supplied debt ratios | [Mortgage affordability · 17,148](https://money.stackexchange.com/questions/4015) | 1 | 2 | 3 | 3 | 6 |
| 84 | Stress test withdrawals against a sequence of returns | [Pension draw rate · 246](https://money.stackexchange.com/questions/163919) | 1 | 2 | 3 | 3 | 6 |
| 85 | Model reported utilization by card after proposed payments | [Credit use ratios · 23,243](https://money.stackexchange.com/questions/10288) | 1 | 2 | 2 | 2 | 6 |
| 86 | Budget airport transfer slack against a supplied minimum | [Connection time · 10,272](https://travel.stackexchange.com/questions/52311) | 1 | 2 | 3 | 3 | 6 |
| 87 | Fit equal risers and treads to user-supplied constraints | [Stair run limits · 3,298](https://diy.stackexchange.com/questions/133965) | 1 | 2 | 3 | 3 | 6 |
| 88 | Project race splits from a benchmark and distance exponent | [Predict race time · 2,595](https://fitness.stackexchange.com/questions/32356) | 1 | 2 | 2 | 2 | 6 |
| 89 | Label and count three-way overlaps for a presentation | [Text in Venn regions · 19,050](https://superuser.com/questions/1073615) | 1 | 2 | 2 | 3 | 5 |
| 90 | Compare offers after supplied taxes, benefits and commuting costs | [Compare job offer taxes · 136](https://money.stackexchange.com/questions/45372) | 1 | 2 | 2 | 3 | 5 |
| 91 | Compare roof fall and surface area against a specified pitch | [Roof slope for drainage · 320,777](https://diy.stackexchange.com/questions/25296) | 1 | 2 | 2 | 3 | 5 |
| 92 | Estimate ventilation heat loss over a heating season | [Vent heat loss · 21,137](https://diy.stackexchange.com/questions/53295) | 1 | 2 | 2 | 3 | 5 |
| 93 | Estimate star motion in pixels against a shutter limit | [Avoid star trails · 2,171](https://photo.stackexchange.com/questions/83834) | 1 | 2 | 2 | 3 | 5 |
| 94 | Estimate a lifting range from sets and plan plate pairs | [Find one-rep max · 2,345](https://fitness.stackexchange.com/questions/3338) | 1 | 2 | 2 | 3 | 5 |
| 95 | Translate chosen training percentages into pulse bands | [Training heart zones · 7,089](https://fitness.stackexchange.com/questions/1015) | 1 | 2 | 2 | 3 | 5 |
| 96 | Detect pauses for review and export editing markers | [Strip audio silence · 6,926](https://superuser.com/questions/1063943) | 1 | 2 | 2 | 4 | 4 |
| 97 | Reconcile vested lots against share sales for manual tax review | [RSU cost basis · 53,732](https://money.stackexchange.com/questions/91114) | 1 | 2 | 2 | 4 | 4 |
| 98 | Check a withholding trajectory using a supplied annual tax estimate | [Paycheck withholding target · 2,824](https://money.stackexchange.com/questions/15828) | 1 | 2 | 1 | 4 | 3 |
| 99 | Map sleep windows to destination time across a trip | [Avoid jet lag · 7,456](https://travel.stackexchange.com/questions/1014) | 1 | 2 | 1 | 4 | 3 |
| 100 | Match substitutions to binding or leavening needs by recipe | [Replace pancake eggs · 318,305](https://cooking.stackexchange.com/questions/21427) | 1 | 2 | 1 | 4 | 3 |

## How to judge the experiment after approval

Use the existing Cloudflare deployment path after review. Verify redirects, final canonical paths, discoverability, example results and real saved bytes on production with synthetic fixtures. Keep smoke-test dates separate from measurement windows. The paired comparison set is fixed in advance.

| New route under /tools/ | Existing comparison route | Shared intent |
|---|---|---|
| batch-file-renamer | image-thumbnail-batch | Prepare a batch for delivery |
| duplicate-file-finder | file-hash | Check local file contents |
| text-file-to-utf8 | encoding-utf8-byte-inspector | Diagnose text encoding |
| merge-csv-files | csv-lookup-join | Combine exports |
| split-csv-file | csv-filter-rows | Separate records |

Compare both five-page groups over the same first 28 complete days after verification, and report the comparison group's preceding 28 days for context. Use the same www host, canonical paths and full dates in each source. Record source time zones, extraction dates and lag. In Cloudflare use the existing human-visit measure with bot filtering, grouped by landing path to avoid counting a visit twice. If that measure or filtering is unavailable, mark it unavailable. Do not substitute requests. In Search Console sum finalized Web clicks and impressions across each set of exact URLs with no query dimension. Give totals, per-page figures, differences and denominators. Avoid ratios against zero and flag indexing delays, missing days and differences in page age.

Report synthetic successes over attempted flows separately by browser and width. A successful flow must produce the expected saved content and block an invalid replacement. Neither visits nor search clicks establish that a person completed a task. No completion telemetry, schedules or account changes are proposed.
