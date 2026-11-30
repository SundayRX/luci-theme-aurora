<div align="center">

<h1>
  <img src="htdocs/luci-static/aurora/img/aurora.svg" alt="Aurora Logo" width="38" height="38" align="absmiddle" />&nbsp;Aurora<br />
  <sub>Illuminating The Network</sub>
</h1>

<p><code>luci-theme-aurora</code> · <strong>Crisp, Zero-FOUC Modern Theme &amp; Decoupled UI Kit for OpenWrt LuCI</strong></p>

<p>
  <img src="https://img.shields.io/badge/Version-v1.7.0-4f6ef7?style=flat-square" alt="Version v1.7.0" />
  <img src="https://img.shields.io/badge/OpenWrt-23.05%20%7C%2024.10%20%7C%2025.12%2B-0284c7?style=flat-square" alt="OpenWrt 23.05 | 24.10 | 25.12+" />
  <img src="https://img.shields.io/badge/UI--Kit-v3-7c3aed?style=flat-square" alt="UI-Kit v3" />
  <img src="https://img.shields.io/badge/License-Apache--2.0-10b981?style=flat-square" alt="License Apache-2.0" />
</p>

</div>

---

**Aurora** is a modern, lightweight OpenWrt LuCI theme (`ucode` LuCI, OpenWrt 23.05 / 24.10 / 25.12+) inspired by **Linear × Apple Settings**, bundled with a live-preview appearance configuration page and a decoupled shared LuCI plugin component library (`aurora/ui-kit` v3).

## Highlights

- **Zero External Dependencies & Tiny Flash Footprint**: Single-package `LUCI_DEPENDS:=+luci-base`, zero CDN requests, zero background daemons, 0 KB pure-CSS login backdrop (`mesh` / `grid` / `solid`), inline SVG iconography, and on-demand route scripts.
- **Zero-FOUC Theming & Scoped Modern Geometry**:
  - Light (`#f6f7f9` / `#ffffff`) and dark obsidian-slate (`#0b0e14` / `#131823` / `#181f2e`) palettes with 5 curated accents (`indigo`, `cyan`, `emerald`, `violet`, `graphite`) plus custom 6-digit HEX support with synchronized WCAG AA contrast derivation (`color-mix()`).
  - Scopes `corner-shape: superellipse(1.6)` explicitly to Aurora containers while preserving true circular `corner-shape: round` geometry on all `50%` spinners and `999px` pills.
- **Modern App Shell & 0ms Topbar Prehydration**:
  - Collapsible Linear icon sidebar (`236px` / `68px`), instant menu filter, hardware-agnostic footer telemetry chip (CPU, commercial-grade optical/PON/SFP thermal zones `0–70°C`, active 2.4G/5G radio temps, uptime), sticky frosted topbar, live breadcrumbs, 3-mode UCI theme switcher, and **`Ctrl+K` / `Cmd+K` Command Palette**.
  - Synchronous first-paint topbar prehydration via `sessionStorage`: navigation tree (`aurora.nav.cache.v1`), XSS-safe `createElementNS` plugin shortcuts (`aurora.topbar.shortcuts.v1` / `.au-topbar-shortcut`), and polling placeholder state (`aurora.topbar.pollpages.v1`).
- **Adaptive Overview & Full-Site Bento Layouts**:
  - Zero-RPC 4-KPI Bento Overview dashboard, graceful pure-wired & optical/PON/SFP degradation, `ResizeObserver`-driven 2-line adaptive port membership pills with `+X` overflow count and `body`-portaled tooltips, semantic interface color families, `<dev>.<VID>` / `pon0.<VID>` / `sfp*` VLAN badge splitting, and redesigned Network / Wireless / Firewall / Status / System pages.
- **Global Auto `?` Help Bubbles & OpenWrt 25.12 Compatibility**:
  - Automatically folds plain-text `.cbi-value-description` hints into circular `?` popovers (skipping links, inputs, and alerts), preserves full `sysauth.ut` 25.12 auth hooks, patches `UIDropdown` viewport flipping cleanly, and bridges semantic CSS variables + `[data-au-surface="light"]`.
- **Decoupled 2-Tier Shared Plugin Library (`aurora/ui-kit` v3)**:
  - **20 Tier 1 Primitives**: `ensureStyles`, `createCard`, `createStatusPill`, `createMetricGrid`, `createKeyValueList`, `createActionBar`, `createInlineAction`, `createInlineActions`, `createNotice`, `createSplitGrid`, `createFormField`, `createInlineInputRow`, `createSearchSelect`, `createStatusBar`, `createTagList`, `createDisclosure`, `createMasterDetail`, `createEmptyState`, `createHelpBadge`, `showToast`.
  - **5 Tier 2 Patterns**: `renderStatusHero`, `renderStepWorkflow`, `renderQrGallery`, `openQrModal`, `createTagFilterOption`.
  - Built-in `--uk-*` CSS fallback chains keep dual-mode plugins clean on Aurora, Argon, and Bootstrap.

## Standalone Installation (`.apk` / `.ipk`)

Prebuilt `all`-architecture packages (`luci-theme-aurora` + `luci-i18n-aurora-zh-cn`) and `SHA256SUMS` are published via GitHub Releases:

- **OpenWrt 25.12+ (`apk`)**:
  ```sh
  apk add --allow-untrusted luci-theme-aurora*.apk luci-i18n-aurora-zh-cn*.apk
  ```
- **OpenWrt 23.05 / 24.10 (`opkg`)**:
  ```sh
  opkg install luci-theme-aurora*.ipk luci-i18n-aurora-zh-cn*.ipk
  ```

## Integration in OpenWrt Buildroot

Place `luci-theme-aurora` in your OpenWrt `package/` tree or feed, then select `LuCI ---> 4. Themes ---> <*> luci-theme-aurora` in `make menuconfig` and build:

```sh
make package/luci-theme-aurora/compile V=s
```

Optional build flags in `Makefile`:
- `AURORA_UT_BYTECODE=1`: opt into `.ut` bytecode compilation on SDK-locked firmware builds (`LUCI_MINIFY_UT:=0` by default for cross-release portability).
- `AURORA_PROTECT=1`: skip legacy `jsmin` for pre-protected builds.

## UCI Configuration (`/etc/config/aurora`)

Configure visually at **System → Aurora Appearance** (`admin/system/aurora`) with live preview, or via `/etc/config/aurora` (preserved on upgrades via `conffiles`):

- Visual options: `mode` (`auto` / `light` / `dark`), `accent` (`indigo` / `cyan` / `emerald` / `violet` / `graphite` / `custom`), `custom_accent` (`#4f6ef7`), `sidebar_compact` (`0` / `1`), `auto_help_bubbles` (`1` / `0`), `command_palette` (`1` / `0`), `login_backdrop` (`mesh` / `grid` / `solid`).
- Firmware branding hooks: `brand_title` (defaults to `version.distname` / `Aurora`), `commit_id`, and `commit_url` (`{commit}` / `%s` placeholder, with `/etc/openwrt_release` `DISTRIB_COMMIT_ID` / `DISTRIB_COMMIT_URL` fallback).

## Using `aurora/ui-kit` v3 & Topbar Prehydration

Plugins supporting both Aurora and third-party OpenWrt themes should probe `aurora.ui-kit` optionally at runtime:

```js
'use strict';
'require view';
'require form';

return view.extend({
	load: function () {
		return L.resolveDefault(L.require('aurora.ui-kit'), null);
	},
	render: function (UIKit) {
		if (UIKit && Number(UIKit.apiVersion) >= 3) {
			UIKit.ensureStyles();
			var hero = UIKit.renderStatusHero({
				status: 'ok',
				statusLabel: _('Running'),
				title: _('My Service'),
				kpis: [
					{ label: _('Total'), value: 128, unit: 'items' },
					{ label: _('Published'), value: 38, accent: true, badge: '-70%' }
				]
			});
			return E('div', {}, [ hero ]);
		}
		return E('div', { 'class': 'cbi-section' }, [ _('My Service') ]);
	}
});
```

Plugins rendering custom topbar shortcuts can write validated metadata entries to `sessionStorage['aurora.topbar.shortcuts.v1']` (`id`, `h`, `t`, `d`, `l`, `o`, `i`, up to 8 entries) so `header.ut` synchronously prehydrates `.au-topbar-shortcut` buttons at `0ms` before `#au-cmd-trigger` and hands over in place once the view loads.

## Local Verification & Sandboxes

Run static, Node VM, and headless Chromium/Edge E2E checks:

```sh
node tests/verify_aurora.mjs
AURORA_REQUIRE_BROWSER=1 node tests/verify_aurora.mjs
```

Serve the directory over HTTP (e.g. `python3 -m http.server 8765`) and open `tests/sandbox.html` or `tests/sandbox-login.html` to preview authentic LuCI DOM scenes against the real Aurora CSS and JS bundles.

## License

Copyright 2026 SundayRX — Licensed under the [Apache License, Version 2.0](LICENSE) (`Apache-2.0`).
