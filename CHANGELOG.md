# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versioning: [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.10.1] — 2027-01-01

### Security

- **DOMPurify 3.5.3 now really ships in the pane.** Monaco bundles its own copy, 3.4.8, which the
  npm `overrides` never replaced: 0.10.0 contains 3.4.8, whatever the notes of the earlier versions
  say. The build now uses the npm package instead and fails if another copy gets in.
- **vue-i18n 11.4.26**: fixes GHSA-786j-gfwp-vhm5, GHSA-9qc3-h48f-7h96 and GHSA-7356-3q55-jvxm. The
  pane does not use the affected options, `escapeParameter` and `sanitizeTranslatedHtml`.
- vite 6.4.6 in the build chain: fixes GHSA-p4f5-76q4-ffq7, which is about a development server
  exposed to the network; it is not part of the shipped add-in.

## [0.10.0] — 2027-01-01

### Changed

- **Interface pass.** Sections are ruled off from one another, each has a single filled button,
  and red is kept for errors and armed confirmations. The target holds on one line
  (server › catalog › cube) and "Refresh" is an icon.
- *This figure* reads from top to bottom: the measure, its coordinates, the expression, then the
  dependency tree, where a full mark is a calculation and an outlined one a plain measure.
- The generated MDX is coloured and folded to a few lines; *Show all* opens it.
- Editors use the pane's colours instead of a neutral grey.
- The query's target is shown next to *Run*. *Template* is only available on an empty editor,
  since it replaces the text.
- The boxes of fields laid out on the table are locked: hiding them was always refused.
- Changing the AI key variable no longer hides the editor.
- Tabs can be walked with the arrow keys; small texts and the focus ring are more contrasted.

### Fixed

- **F5 and Ctrl+Enter did nothing** in the query and calculation editors.
- The dependency tree showed "Details" in place of the name of every plain measure.
- Going from one PivotTable to another through an empty cell kept the fields, levels and
  calculations of the first one on display.
- The first tab shown never loaded its content by itself.
- On a 300 px pane the header overflowed, and the "About" button was out of reach.

## [0.9.1] — 2026-11-17

### Fixed

- **SQLite failed in the released add-in**, so no cube could be queried and no setting
  saved ("The type initializer for 'Microsoft.Data.Sqlite.SqliteConnection' threw an
  exception"). SQLitePCLRaw asks for `e_sqlite3`, without an extension, and Excel-DNA 1.9
  only finds a packed native DLL under its exact file name. The add-in now asks for
  `e_sqlite3.dll` on its behalf.
- A failed SSAS session is now written to the log; it used to be retried silently.

## [0.9.0] — 2026-11-16

### Added

- **Choose the variable that holds the Anthropic key.** The assistant read only
  `ANTHROPIC_API_KEY`, which other tools also pick up (Claude Code prefers it to a
  subscription). *IA* → **Change** now names another variable, such as
  `CLAUDE_ESSAIS_API_KEY`; the setting opens by itself while no key is found.
  Only the name is stored, in PivotScope's state database; the key stays in the
  environment and is handed to the SDK explicitly, so no other variable stands in
  for it.

### Changed

- CubeScope engine (submodule) moved from 0.19 to 0.21, which brings the key variable.

## [0.8.0] — 2026-11-05

### Added

- **Update check**: when the pane opens, then twice a day, PivotScope reads the
  latest release on GitHub and shows a newer version in the header. *About* →
  *Download and verify* fetches the zip, checks its SHA-256 against the
  release's `PivotScope.zip.sha256` and GitHub's digest, and saves it to
  *Downloads* with the folder of the loaded `.xll` to replace. Excel locks the
  add-in, so the files are replaced by hand, Excel closed. Only release builds
  ask (`pack.ps1 -Channel release`); the automatic check can be turned off.
- Releases now ship `PivotScope.zip.sha256`.

### Changed

- CubeScope engine (submodule) moved from 0.10 to 0.19, which brings the shared
  update core. A cell in error still reaches the sheet as `#VALUE!`.

## [0.7.0] — 2026-11-04

### Changed

- **Visual language shared with CubeScope**: the three faces of the cube as the
  only chromatic family (emerald), amber for warnings, coral for errors, cool
  teal-slate backgrounds. Recursive (variable, bundled in the add-in) replaces
  Segoe UI, with its monospaced axis for unique names, keys and addresses.
- The header shows the PivotScope mark (emerald when an OLAP PivotTable with a
  readable connection is under the cursor, outlined otherwise) and the target
  — server › catalog, then cube and field count — instead of a key/value list.
- Section titles become quiet text with a short emerald rule; messages carry a
  left bar that says their kind (nothing to do yet, read before acting, failed);
  tabs are underlined.

### Added

- **About** section in the pane (the **?** button of the header): the version
  of the loaded add-in, read from its assembly, the build commit, the license,
  a link to the repository and the main third-party components.
- **THIRD-PARTY-NOTICES.txt** in the deliverable, generated at packaging time
  from the NuGet and npm packages actually resolved, with their license texts.
- The load line of the log now gives the PivotScope version.

## [0.6.1] — 2026-09-25

### Security

- **DOMPurify 3.4.16** (pulled in by Monaco, forced through `overrides`):
  fixes GHSA-55q2-fjhq-7xh7, an XSS through `IN_PLACE` hook removal. 0.6.0
  shipped 3.4.12. *(Correction, 2027-01-01: this override never reached the pane, which kept
  Monaco's own copy, 3.4.8, from 0.3.0 to 0.10.0.)*
- nanoid updated in the build chain (vite → postcss); it was not part of the
  shipped add-in.

## [0.6.0] — 2026-09-25

Fixes from a full code review. Items marked *(to confirm)* depend on Excel
behaviour that could only be reasoned about: see the acceptance checklist.

### Fixed — wrong figures or lost data

- **Filter by list no longer splits captions on commas** when the paste has
  several lines: `Actions, Europe` could be cut in two and `Europe` resolved to
  another member — a wrong filter, silently.
- **Free queries write raw values**, not formatted text: numbers are numbers
  (a `SUM` no longer gives 0), keys keep their leading zeros, text starting
  with `=` stays text, and a cell in error becomes `#VALUE!`.
- **The destination of a free query is fixed at launch**, and a non-empty
  destination is no longer overwritten without asking (COM writes cannot be
  undone). Overlapping a PivotTable, overflowing the sheet or a protected
  sheet are refused up front.
- **Replacing a calculation keeps the working version** if the new one is
  rejected, and a shown measure keeps its place in the values area.
- **A rejected list filter restores the previous filter** instead of leaving
  the table unfiltered, and the filter lands on the PivotTable it was launched
  from even if the cursor moved meanwhile.
- **Named sets** were created as `.[Name]`; they are now `[Name]`.
- **Number format of a calculated member**: Excel takes an enumeration
  (default / number / percent), not a format string. The free-text field is
  replaced by a list; formats saved earlier are read by intent.
- Member lookup escapes `]`, `'` and the cube name, and a cell in error is no
  longer taken for a found member.
- *Where does this figure come from* no longer calls a measure "physical"
  without checking SCOPE assignments and calculated coordinates.
- The calculation library no longer overwrites two calculations that only
  share a name (schema v2, migrated without loss; a newer database is refused).

### Fixed — robustness

- One pane **per Excel window**; a pane whose workbook was closed no longer
  blocks the add-in until Excel restarts.
- PivotTables are told apart by workbook + sheet + name, not by name alone
  (every sheet has a "PivotTable1"); sheet changes by keyboard are followed.
- The pane drops everything read from a PivotTable when another one is
  selected, ignores late answers for a previous cube or cell, and no longer
  loses a table change between two cursor moves.
- SSAS sessions: one per server/catalog, never closed under a running call,
  dropped and reopened after a connection error; free queries get their own
  connection, so completion keeps answering during a long query.
- Query and AI have separate Stop buttons and tokens.
- Member completion no longer goes through `$SYSTEM.MDSCHEMA_MEMBERS`.
- Level enumeration is cancellable, its cache expires, and a truncated level
  is reported.
- Bridge calls time out instead of hanging; the host accepts numeric ids.
- Context menu entries stay alive; the ribbon toggle follows the pane.
- WebView2: devtools and browser shortcuts off in Release, navigation locked
  to the embedded SPA, message origin checked.
- Readable messages for protected sheets and Excel in edit mode; "Apply and
  refresh" no longer re-enables a refresh the workbook author disabled.
- Power Pivot PivotTables are reported as out of scope.
- Log: pruned once a day, capped at 10 MB a day.

### Changed — interface

- Destructive actions ask for a second click.
- AI answers render numbered lists and tables, and code blocks have a Copy
  button; an automatic replacement of the AI editor can be undone.
- Remaining hard-coded French strings, host diagnostics and field areas go
  through the i18n catalogs.
- Narrow pane: long names wrap, tabs wrap, completion widgets are no longer
  clipped; the primary button reaches WCAG AA contrast; error banner and tabs
  carry ARIA roles.

## [0.5.0] — 2026-07-29

### Added

- **Bilingual interface, French and English.** A selector sits in the permanent
  header; the choice survives across sessions. `en.ts` is typed `typeof fr`, so
  a forgotten key is a compile error rather than an empty string discovered in
  production. AI answers follow the chosen language.
- Ribbon and context menu follow **Excel's** language, fixed at load time — they
  live outside the pane and the ribbon is only built once.

SSAS errors and Excel's own messages stay in the server's language; that is
outside the add-in's control.

## [0.4.0] — 2026-07-28

### Added

- **The pane now follows the PivotTable.** It subscribes to Excel's selection,
  pivot-update and workbook-activate events, so the header and the generated MDX
  keep up on their own. Until now it showed the state as of the last manual
  refresh — possibly stale, and silently so. That was the whole argument against
  the original add-in's modal dialog, and it wasn't honoured.
- **Level chooser.** Pick which levels of a hierarchy are displayed — Excel
  imposes all of them, and offers this nowhere. Applied in one go behind an
  explicit button, because each application rebuilds the table.
- **Stop button** on free MDX queries, cancelling through to the server.

### Changed

- **Five tabs instead of eight**, grouped by intent. Eight overflowed a 480 px
  pane; the last one was only reachable by guessing it existed.
- **Permanent header** — server, cube, fields — visible from every tab, so you
  always know what you are acting on. It replaces the old *Overview* tab.
- Metadata moved inside *Query*, collapsed: you need it while writing MDX.
- Each tab loads what it needs when opened. Six *Load* buttons across four
  panels made you guess that sections had to be primed.
- Deferred layout replaces the earlier "auto refresh" toggle, which used
  `PivotCache.EnableRefresh` — that setting *forbids* refreshing, Excel's own
  button included, leaving no way to see the table.

## [0.3.0] — 2026-07-28

First public release. Verified end to end against a real SSAS Multidimensional
cube, and the packaged deliverable was loaded from an isolated folder — the test
that decides whether a build is distributable at all.

### Added

- **Excel add-in shell** — Excel-DNA on .NET 10, ribbon tab, file log in
  `%LOCALAPPDATA%\PivotScope\logs`. Startup registers the ribbon and nothing
  else; SSAS, SQLite and WebView2 initialise lazily on first pane open.
- **Task pane** — WebView2 hosted in an Office `CustomTaskPane`, serving an
  embedded Vue 3 SPA over the virtual origin `https://pivotscope.local/`. No
  files are extracted to disk.
- **Typed bridge** — `postMessage` envelope `{id, method, params}` →
  `{id, ok, result, error}`. The router never throws: every failure comes back
  as `ok:false`, so no promise is ever left pending on the SPA side.
- **PivotTable context** — server, catalog, cube, generated MDX
  (`PivotTable.MDX`) and field layout, refreshed on demand. Degrades to an
  explanatory message outside a PivotTable or on a non-OLAP one.
- **Metadata explorer** — filterable tree of dimensions, hierarchies, levels
  and measure folders, read through `CubeScope.Core`.
- **Filter by list** — paste values and filter a PivotTable field on a chosen
  level. Each value is resolved in three steps: a full unique name is taken
  as-is, then a member **key** via MDX `StrToMember` in batches of 100, then a
  **caption** via a one-off enumeration of the level (cached per cube and
  level). `$SYSTEM.MDSCHEMA_MEMBERS` is never used — it has no `IN` support and
  scans the whole dimension. A caption borne by several members is reported as
  *ambiguous* rather than picked at random: filtering the wrong member would
  produce a silently wrong figure. Unresolved values are reported, never
  swallowed.
- Solution conventions: central package management, shared build properties,
  `TreatWarningsAsErrors`, `.editorconfig`, `.gitattributes`.
- `external/CubeScope` pinned as a git submodule, isolated from PivotScope's
  build conventions by a stopper `Directory.Build.props`.
- CI on `windows-latest`: build, unit tests, NuGet and npm vulnerability audits.
- Manual acceptance checklist in [`docs/acceptance-checklist.md`](docs/acceptance-checklist.md), covering
  what automated tests cannot: Excel interop.

### Added — phase 2

- **MDX editor** — Monaco with the MDX grammar, folding and function catalogue
  reused from CubeScope. Completion is context-aware: `[Measures].` offers
  measures only, `[Dim].` offers that dimension's hierarchies, `[Dim].[Hier].`
  lazily loads members. F5 and Ctrl+Enter run the query.
- **Free MDX → Excel range** — write results to a new sheet or from the active
  cell, with or without headers. The grid is written in a single `Range.Value2`
  assignment; writing cell by cell through COM is orders of magnitude slower.
  Writing over a PivotTable is refused — it would corrupt it.
- **Stop button** — cancels through to the server via `AdomdCommand.Cancel()`,
  not merely abandoning the wait. A cancellation reports as such, in grey, not
  as an error.
- **Calculations** — calculated measures, members and named sets through
  `AddCalculatedMember`, with display folders for measures and **number formats
  for members** — a setting Excel exposes to no user interface, only to macros.
- **Calculation library** — SQLite, versioned schema, upsert by name and cube,
  so a calculation written once can be replayed in another workbook.
- **Build panel** — choose which cube fields stay visible in the PivotTable
  field list (`CubeField.ShowInFieldList`), and toggle automatic refresh with a
  ribbon indicator that keeps its state visible. Hiding a field currently laid
  out on the PivotTable is refused rather than silently removing it from view.

### Added — phase 3

- **"Where does this figure come from?"** — right-click any value cell and get
  its full MDX coordinates (report filters included, via `PivotCell.MDX`), the
  expression that produces it, the line it sits on in the cube's MDX script, and
  its recursive dependency tree. A physical measure or an unreadable script are
  reported as *notes*, not errors: showing the tuple alone beats showing nothing.
- **MDX assistant** — explain, optimise, spot anti-patterns, reformat. On top of
  the query it sends the **state of the PivotTable** — fields on rows, columns,
  filters, and the measures displayed — which is the context CubeScope cannot
  provide and what makes the answer worth reading. Degrades cleanly without
  `ANTHROPIC_API_KEY`; cancellable.
- **PivotTable context menu** — three entries, deliberately: open the pane,
  filter by a list, where does this figure come from. The original add-in
  injected eight and made the menu unreadable. Entries are removed on unload,
  otherwise Excel keeps dead ones.

Markdown is rendered by a small hand-written renderer rather than another
dependency: a model's output is untrusted input, and everything is escaped
before rendering.

### Verified

Phases 0 and 1 were validated end to end on a real SSAS Multidimensional cube
on 2026-07-27 — see [`docs/acceptance-checklist.md`](docs/acceptance-checklist.md). The keyboard-focus
question that gated the whole architecture (WebView2 inside an Office task
pane) is answered: it works, and the fallback to a modeless window is not
needed.

### Notes

- `Microsoft.Identity.Client` is pinned to 4.86.1 to override the vulnerable
  4.56.0 that ADOMD pulls transitively. Re-check on every ADOMD upgrade.
- The WPF flavour of the WebView2 control is removed from the reference set
  before `ResolveAssemblyReferences`; only the WinForms control is used, and
  its presence caused an unresolvable `WindowsBase` conflict (MSB3277).
