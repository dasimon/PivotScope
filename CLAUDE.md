# PivotScope

Excel add-in for SSAS **Multidimensional** developers: write, run and
understand MDX where the work actually happens — in the PivotTable right in
front of you. Sibling of [CubeScope](https://github.com/dasimon/CubeScope),
whose engine it reuses.

**Permanently out of scope: Tabular, Power BI, DAX, Power Pivot.** Never
introduce a multi-engine abstraction "just in case".

Inspired by OLAP PivotTable Extensions (Greg Galloway, Ms-PL), **without any
code reuse**: PivotScope is MIT-licensed.

## Architecture decisions (settled — do not reopen without a strong reason)

- **Excel-DNA**, target `net10.0-windows`, **x64 only**. VSTO is ruled out
  (Microsoft: "VSTO Add-Ins can't be created with .NET"), and so is Office.js
  ("PivotTables created with OLAP are not currently supported").
- **Office task pane (CustomTaskPane) hosting WebView2**, which displays a
  Vue 3 + Monaco SPA. Validated on a real machine: keyboard focus works.
- **SPA embedded as resources**, served on the virtual origin
  `https://pivotscope.local/` by intercepting `WebResourceRequested`.
  No file is extracted to disk.
- **`postMessage` bridge** (`{id, method, params}` → `{id, ok, result|error}`),
  not `AddHostObjectToScript`. The router **never throws**: an exception
  would leave a pending promise on the SPA side.
- **`PivotScope.Core` never references `Microsoft.Office.Interop.Excel`.**
  That is what makes the logic testable without Excel.
- **CubeScope.Core as a pinned git submodule**, behind `ICubeMetadataReader`
  / `IMdxExecutor` / `ILevelMemberReader` — so the sharing mechanism stays
  replaceable.
- **No `MessageBox`**: a banner in the pane, plus a file log in
  `%LOCALAPPDATA%\PivotScope\logs`.

- **Visual language ("Scope", shared with CubeScope, 2026-11-04)**: same tokens as CubeScope —
  the three faces of the cube (emerald) as the only chromatic family, amber for warnings, coral
  for errors, cool teal-slate backgrounds. They live as `--scope-*` variables in
  `src/PivotScope.Web/src/styles.css` (the older `--bg`/`--accent`/… names are aliases kept for
  the components). Typeface: Recursive (variable, bundled through
  `@fontsource-variable/recursive`, served from the embedded resources like everything else);
  `.mono`/`.leaf`/`.chip` use its MONO axis, Cascadia stays inside Monaco. The header carries the
  cube mark (`ScopeMark`: emerald when an OLAP PivotTable with a readable connection is under
  the cursor, outlined otherwise — PivotScope has no dev-server list, so no amber state) and the
  target on one line (server › catalog › cube, field count). Section titles are quiet text with a
  short emerald rule (`h2::before`); messages carry a left bar (`.notice` = nothing to do yet,
  `.notice.warn` = read before acting, `.banner` = something failed). One `.section` per task,
  ruled off from the next; one filled button per intent (reload, delete… are `ghost`), red only
  for an error or an armed confirmation. In the dependency tree a full rhombus is calculated (the
  trail goes on), an outlined one is read from the cube as is. Monaco takes hex only: its colours
  in `monaco-mdx.ts` repeat the tokens, as in CubeScope.

- **Update (2026-11-04)**: CubeScope.Core's `Updates` (Lucarne's update core, generalised by
  `UpdateProduct`) drives `AddInUpdates`: one checker per Excel process, created on the first
  pane request (the add-in's startup stays free of network), the build read from the ADD-IN'S
  assembly (`typeof(AppInfo).Assembly` — Excel has no entry assembly of ours). **No self-replace**:
  Excel locks the `.xll` and the natives, so the verified zip goes to Downloads with the folder of
  `ExcelDnaUtil.XllPath`; the user replaces the files, Excel closed. Only a build stamped
  `AssemblyMetadata("UpdateChannel", "release")` asks — `release.yml` → `pack.ps1 -Channel release`,
  a workflow step checks `obj/Release/net10.0-windows/PivotScope.AddIn.dll` (the `.xll` packs it
  compressed), `UpdateConventionTests` checks the workflow. `pack.ps1` writes
  `PivotScope.zip.sha256` (`sha256sum` text format, ASCII). The automatic-check preference lives
  in the pane's `localStorage` (`pivotscope.update.auto`), the 12 h throttle in the add-in.
  The first release that ships the `.sha256` is the first one an installed copy can be offered:
  0.7.0 has none, so a 0.7.0 → 0.8.0 update still goes by hand.

## Known pitfalls (paid for once, do not rediscover them)

### Excel-DNA and COM

- **A `CustomTaskPane` instantiates its control through COM.** Without
  `[ComVisible(true)]` + `[ComDefaultInterface(typeof(I…))]` on an interface
  (even an empty one), `CreateCTP` fails with `COMException 0x80004005` "Unable
  to create specified ActiveX control". Corollary: every public member of the
  control is a candidate for COM exposure, and a generic event
  (`EventHandler<string>`) cannot be represented there → keep the public
  surface empty, everything else `internal`.
- **By default Excel-DNA produces a 32-bit `.xll` AND a 64-bit one.** Loading
  the 32-bit one into a 64-bit Excel gives "the file format and extension
  don't match", which makes you think the file is corrupted.
  `ExcelDnaCreate32BitAddIn=false`: a single deliverable.
- **Excel locks the `.xll` and its DLLs** as long as the process lives — a
  single open workbook, even an unrelated one, is enough. To build without
  quitting Excel: untick PivotScope in Options → Add-ins → Go. MSBuild names
  the lock: "The file is locked by: "Microsoft Excel (PID)"".
- **Threading**: Excel is STA on its main thread, WebView2 messages arrive
  on the UI thread. Every COM call goes through `ExcelThread` — otherwise
  intermittent `RPC_E_SERVERCALL_RETRYLATER`.
- **Culture**: on a French Excel, COM APIs that take formula strings expect
  English. The switch is confined to `InvariantFormattingScope`, applied at
  the COM boundary only.

### PivotTable object

- **A hierarchy `CubeField` exposes ONE `PivotField` PER LEVEL.** Writing
  `VisibleItemsList` on the wrong level answers "The item could not be found
  in the OLAP cube". The naming of these `PivotField`s is not documented:
  `PivotFilterApplier` tries the level's unique name, its last segment and
  the caption, then **logs all the candidates**.
- **`CubeField.IncludeNewItemsInFilter` must be `False`** before writing
  `VisibleItemsList`, otherwise the assignment **silently has no effect**.
  And `ClearManualFilter` is called on the `CubeField`, not the `PivotField`.
- **Excel only materializes the `CubeField` of a session measure after a
  refresh.** Creating a calculated measure then looking for its cube field
  fails: `RefreshTable()` must come first. (That is what the "Refresh
  data by default" of the original add-in was for.)
- **`CalculatedMember.IsValid` returns `True` on a disconnected PivotTable**:
  call `PivotCache.MakeConnection()` before relying on it.
- **`PivotCache.MissingItemsLimit` only works on NON-OLAP PivotTables.** It
  is not the mechanism behind "Clear Cache"; the original recreates the
  workbook's connection.
- `NumberFormat` is only valid for a calculated **member**, `DisplayFolder`
  only for a **measure**. Outside these cases, the setting is accepted then
  ignored.
- `PivotTable.MDX` throws if the PivotTable has no data item.
- `PivotCell.MDX` throws outside the values area and on a multi-select report
  filter.
- **`AddCalculatedMember`'s `NumberFormat` is an enumeration**,
  `XlCalcMemNumberFormatType` (Default = 0, Number = 1, Percent = 2 —
  learn.microsoft.com/office/vba/api/excel.xlcalcmemnumberformattype), **not a
  format string**. A "#,##0.00" typed by the user was passed as is until the
  2026-09-24 review. `CalculationNumberFormat` maps it.
- **Excel names the first PivotTable of every sheet "PivotTable1"**: the name
  alone identifies nothing. `PivotLocator` keys on workbook + sheet + name, and
  a long operation (list filter) resolves its PivotTable by that key, not by
  the cursor.
- **A `CustomTaskPane` belongs to one window.** Since Excel 2013 each workbook
  has its own: `PaneManager` keeps one pane per window handle and drops the
  panes whose window is gone (any access throws).
- **A `CommandBarButton` kept in a local variable loses its `Click`** once the
  garbage collector reclaims the wrapper: the entry stays displayed and does
  nothing. `ContextMenu` keeps them in a static list.
- **Anything written through COM empties Excel's undo stack.** Hence the
  checks before writing a query result, and the confirmation when the
  destination is not empty.
- `CubeFields.GetMeasure` **is not** for displaying a calculated measure: it
  only concerns the implicit measures of an attribute hierarchy, and only
  for Count/Sum/Average/Max/Min. Use `AddDataField(cubeField, …)`.

### SSAS and MDX

- **NEVER go through `$SYSTEM.MDSCHEMA_MEMBERS`**: no support for `IN`,
  and a filter on `MEMBER_UNIQUE_NAME` scans the entire dimension. Everything
  goes through MDX.
- **`StrToMember` on a non-existent member does not throw**, it returns `null`
  (observed on a real cube).
- The user pastes **captions**, not keys ("Aurore" when the key is
  "PRD014"). `MemberResolver` tries: full unique name → key → caption, and
  enumerating a level only costs ~79 ms for 3,157 members.
- A caption carried by **several** members is reported as ambiguous, never
  resolved at random: filtering on the wrong member would produce a wrong figure.
- **A pasted list is split on lines and tabs only** when it has several lines:
  captions contain commas ("Actions, Europe"). Commas and semicolons only
  separate values on a single typed line.
- **CubeScope's `QueryService` returns FORMATTED values** ("1 234,56 €"), made
  for a grid on screen. Written to a sheet they stay text and Excel may re-read
  them in its own locale. `CubeScopeSession.ExecuteAsync` maps the CellSet
  itself with raw `Cell.Value`; a cell in error becomes a `CellError`
  (`#VALUE!` in the sheet), never the text "#ERREUR".
- **CubeScope.Core 0.19 (submodule bump of 2026-11-04)**: `CellSetMapper.Build` takes a
  `Func<int, CellData>`, no longer an `object` — `CubeScopeSession.RawValue` wraps the raw value,
  and a cell in error stays a `CellError` VALUE (what `RangeProjection` writes as `#VALUE!`), its
  message duplicated in `CellData.Error`, which the mapper stores under a twin `v{c}__err` key that
  `RangeProjection`, reading by column field, never sees.
- **One SSAS connection serves one command at a time**: a free query gets its
  own connection (`SessionLane.Query`), otherwise completion, the explorer and
  provenance wait behind it for minutes.

### Front end

- **Do not wrap Monaco in a `<label>`**: a label intercepts clicks
  and redirects focus to its first control, so Monaco can no longer take
  it. Use `.field` / `.field-label`.
- **Several editors live in the pane: `addAction`, never `addCommand`.** `addCommand` registers
  on the one keybinding service shared by every editor, without condition: the last one mounted
  wins, and F5 in the query editor ran nothing (found 2027-01-01, same trap as CubeScope).
- **`monaco.editor.colorize` turns spaces into non-breaking ones**: put plain spaces back,
  otherwise names wrap anywhere and a hand-made selection pastes as invalid MDX.
- **A `<details>` without `<summary>` shows the browser's own "Details"** and hides its content:
  a tree leaf must not be wrapped in one.
- **The pane can be seen without Excel**: define `window.chrome.webview`
  (`postMessage`/`addEventListener`) before the page loads, answer the bridge methods with
  fictitious data, and open the Vite server at 480 px (the pane's default width) and 300 px.
- **Monaco auto-closes brackets**: typing `[` writes `[]`. A completion that
  inserts its own `]` produces `]]` — the replaced range must swallow the
  trailing bracket.
- **`%(RecursiveDir)` yields a BACKSLASH** on Windows: without normalization,
  the Monaco worker is embedded as `spa/assets\x.js` while the URL asks for
  slashes → silent 404 and a dead editor. Check with
  `GetManifestResourceNames()`, not by eye.
- The three MSBuild embedding pitfalls inherited from CubeScope: hook
  `PrepareForBuild` (at `CoreCompile` the list is frozen, 0 resources); go
  through a qualified intermediate item for the `LogicalName` (otherwise
  `%(Filename)` evaluates to empty → `CS1508`); glob `**\*.*` and not `**\*`.
- **`System.Text.Json` serializes enums as numbers** by default: the SPA
  would compare `2` to `"Measure"`. `JsonStringEnumConverter` is set on the
  bridge, and a test locks it in.
- **`monaco-editor` 0.56 pulls in a vulnerable `dompurify`.** `npm audit fix
  --force` offers to downgrade Monaco to 0.53, which would break the exports
  map used by `monaco-core`: force the transitive dependency through
  `overrides` instead. **The override alone does not reach the pane**: Monaco
  imports its own copy (`esm/vs/base/browser/dompurify`, 3.4.8), which
  `npm audit` does not see. The `single-dompurify` plugin of `vite.config.ts`
  sends that import to the npm package and fails the build on any other copy
  (found 2027-01-01: releases 0.3.0 to 0.10.0 all carry 3.4.8).
- `monaco-core.ts` is the import list of the slimmed-down Monaco, taken from
  CubeScope: **resynchronize it on every monaco version bump**.

## Working conventions

- Each phase ends with a binary usable day to day.
- Interface messages bilingual (French by default, English), code and symbols
  in English — see *Bilingual interface* below.
- Excel interop cannot be tested automatically: the counterpart is
  [`docs/acceptance-checklist.md`](docs/acceptance-checklist.md), run before each tag.
- **When the interop resists, log the actual inventory** (the `CubeFields`,
  the `PivotFields`, their names and types) before throwing. This reflex solved
  three bugs that the documentation alone could not settle.

## Status

**Phases 0 and 1 (2026-07-27)** — pane following the active PivotTable,
generated MDX, metadata explorer, filter by list of keys or captions.

**Phase 2 (2026-07-27)** — Monaco MDX editor with contextual completion,
free query → Excel range (cancellable all the way to the server), MDX
calculations (measures, members, sets) with number format, SQLite library,
PivotTable building conveniences with a ribbon indicator.

**Phase 3 (2026-07-27)** — "where does this figure come from" (full tuple,
expression, dependency graph), MDX assistant enriched with the PivotTable
context, context menu limited to three entries.

Phases 0 to 2 validated end to end on `SSAS01` / `Analytics` /
`Ventes`; phase 3 awaiting acceptance testing.

Known limitation of the assistant: `AiService.RunAsync` builds its cube context
from `cubes[0]` of the catalog, not from the current cube. On a multi-cube
catalog the injected context is **impoverished**, not wrong. If the quality of
the answers suffers, add a `cube` parameter to `RunAsync` in the
submodule — it would also be a fix for CubeScope.

**Packaging (2026-07-27)** — `build\pack.ps1` produces a folder of 4 files
(the packed `.xll` + three natives; plus README, LICENSE and, since
2026-09-25, THIRD-PARTY-NOTICES.txt) and its zip, instead of the 76 files of
the build folder. `release.yml` workflow on `v*` tags.

**Remaining debt**: the repository has **no remote** and nothing is pushed.

### Packaging, in practice

- `ExcelDnaPack` only runs on **`dotnet publish`**, not on `build`: for an
  SDK project, `ExcelDnaPublishPath` stays empty and packing targets the
  publish folder. The packed `.xll` comes out in `bin\<conf>\<tfm>\publish\`.
- `ExcelDnaPackNativeLibraryDependencies=true` is set in the `.csproj` but
  **has no observable effect** with ExcelDna.AddIn 1.9: the `.xll` has the
  same size and contains neither `e_sqlite3` nor `WebView2Loader`. Hence the
  natives shipped alongside, in `runtimes\win-x64\native\` — the location where
  .NET resolves them. Retry on the next Excel-DNA upgrade.
- **A `.ps1` containing accented characters must have a UTF-8 BOM**: otherwise
  Windows PowerShell 5.1 reads the file as ANSI and fails to parse it. `pwsh`
  does not have this flaw, but we do not choose the interpreter of whoever runs it.
- The only test that counts: extract the zip into an **isolated** folder and
  load the `.xll` from there. Saving a calculation in the library exercises
  SQLite, and therefore native resolution.
- **Third-party notices are generated, never written by hand**:
  `build\third-party-notices.ps1` (called by `pack.ps1`) reads the NuGet
  packages the add-in resolves (`dotnet list package --include-transitive`)
  and the npm packages of the pane (`npm ls --omit=dev`), with their license
  texts. `npm ls` exits non-zero on any tree warning (an override is one):
  under Windows PowerShell 5.1 and `$ErrorActionPreference = 'Stop'`, its
  stderr becomes a terminating error — the call runs under 'Continue'.
- The "About" section of the pane reads the version from the assembly
  (`AppInfo`), so it always names the build Excel actually loaded.

**Phase 4: suspended.** It was meant to measure whether Excel queries the server
during an operation on the PivotTable. The question was settled without code:
copying the query displayed by PivotScope and replaying it in CubeScope is
enough — it is slow on its own, the cost is **in the cube**. A second profiler
here would duplicate CubeScope's. The two tools compose: one
shows the query, the other dissects it.

**Clear PivotTable Cache** remains out of scope: the only feature on the
roadmap that modifies the connection of the user's workbook.

### Bilingual interface

- `en.ts` is typed **`typeof fr`**: a forgotten key becomes a compilation
  error, not an empty text discovered in production.
- **Never write `|` in a vue-i18n message**: it is the plural
  separator, the text would be silently cut.
- The ribbon and the context menu **cannot** go through vue-i18n: they
  live in Excel. They follow **Excel**'s language (`LanguageSettings`),
  fixed at load time — a ribbon that changed language mid-session
  would need to be rebuilt entirely, for about fifteen words.
- The ribbon XML is **assembled and escaped** (`SecurityElement.Escape`): an
  unescaped apostrophe makes the ribbon invalid, and Excel silently ignores it.
- Out of our control, these stay in the server's language: SSAS errors
  and Excel's messages.

### On PivotTable slowness, what you need to know

- A **cold** OLAP PivotTable pays the full price of its query; after that
  everything is cached. Measured on a real cube: 5 minutes, then ~130 ms.
- **`PivotTable.MDX` does not reflect level visibility.** Comparing this
  query before/after an operation proves nothing — instrument abandoned after
  wrongly believing it conclusive. Only the measured time is informative.
- The right diagnostic reflex is not in PivotScope: **copy the query
  and replay it in CubeScope**.
