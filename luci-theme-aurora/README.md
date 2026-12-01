<div align="center">

<h1>
  <img src="htdocs/luci-static/aurora/img/aurora.svg" alt="Aurora Logo" width="38" height="38" align="absmiddle" />&nbsp;Aurora<br />
  <sub>Illuminating The Network</sub>
</h1>

<p><code>luci-theme-aurora</code> · Modern Theme &amp; Shared UI Kit for OpenWrt LuCI</p>

<p>
  <img src="https://img.shields.io/badge/Version-v1.7.0-4f6ef7?style=flat-square" alt="Version v1.7.0" />
  <img src="https://img.shields.io/badge/OpenWrt-23.05%20%7C%2024.10%20%7C%2025.12%2B-0284c7?style=flat-square" alt="OpenWrt 23.05 | 24.10 | 25.12+" />
  <img src="https://img.shields.io/badge/UI--Kit-v3-7c3aed?style=flat-square" alt="UI-Kit v3" />
  <img src="https://img.shields.io/badge/License-Apache--2.0-10b981?style=flat-square" alt="License Apache-2.0" />
</p>

</div>

---

**Aurora** is a modern OpenWrt LuCI theme (`ucode` LuCI, OpenWrt 23.05 / 24.10 / 25.12+) paired with a shared plugin component library (`aurora/ui-kit` v3). It depends only on `+luci-base`, requires no external CDNs or background daemons, and adapts cleanly across wireless routers, wired gateways, and optical devices.

## Highlights

- **Lightweight & Self-Contained**: Single package depending only on `+luci-base`, with inline SVG icons, pure-CSS login backdrops (`mesh` / `grid` / `solid`), and route-scoped script loading.
- **Themes & Live Appearance Settings**: Supports Light, Dark, and System modes, 5 curated accent presets (`indigo`, `cyan`, `emerald`, `violet`, `graphite`), custom 6-digit HEX accents with automatic contrast adjustment, and live preview under **System → Aurora Appearance** with full Simplified Chinese localization (`luci-i18n-aurora-zh-cn`).
- **Grouped Sidebar, Hardware Telemetry & Quick Jump**: Features a collapsible grouped sidebar (`236px` / `68px`), instant menu filtering, footer hardware status (uptime plus CPU, optical module, and active radio temperatures when present), topbar breadcrumbs, a **`Ctrl+K` / `Cmd+K` Command Palette**, and mobile drawer navigation.
- **Reorganized LuCI Pages & Semantic Colors**: Refines Overview (device summary, memory/storage, adaptive port membership cards, network/wireless/DHCP leases with graceful radio-free fallback), Interfaces, Wireless, Firewall (including nftables), Status/Logs, and System pages with consistent semantic interface colors and optional `?` help bubbles for plain-text field descriptions.
- **OpenWrt 25.12 Compatible**: Preserves `sysauth.ut` authentication extension hooks, native dropdown/modal contracts, and remains completely device- and plugin-agnostic.
- **Shared 2-Tier Plugin Library (`aurora/ui-kit` v3)**:
  - **20 Tier 1 Primitives**: `ensureStyles`, `createCard`, `createStatusPill`, `createMetricGrid`, `createKeyValueList`, `createActionBar`, `createInlineAction`, `createInlineActions`, `createNotice`, `createSplitGrid`, `createFormField`, `createInlineInputRow`, `createSearchSelect`, `createStatusBar`, `createTagList`, `createDisclosure`, `createMasterDetail`, `createEmptyState`, `createHelpBadge`, `showToast`.
  - **5 Tier 2 Patterns**: `renderStatusHero`, `renderStepWorkflow`, `renderQrGallery`, `openQrModal`, `createTagFilterOption`.
  - Built-in `--uk-*` CSS variable fallbacks allow plugins to run cleanly on Aurora, Argon, and Bootstrap.

## Standalone Installation (`.apk` / `.ipk`)

Prebuilt architecture-independent packages (`luci-theme-aurora` and `luci-i18n-aurora-zh-cn`) with `SHA256SUMS` are published via GitHub Releases:

- **OpenWrt 25.12+ (`apk`)**:
  ```sh
  apk add --allow-untrusted luci-theme-aurora*.apk luci-i18n-aurora-zh-cn*.apk
  ```
- **OpenWrt 23.05 / 24.10 (`opkg`)**:
  ```sh
  opkg install luci-theme-aurora*.ipk luci-i18n-aurora-zh-cn*.ipk
  ```

## Integration in OpenWrt Buildroot

Place `luci-theme-aurora` in your OpenWrt `package/` tree or feed, select `LuCI ---> 4. Themes ---> <*> luci-theme-aurora` in `make menuconfig`, and build:

```sh
make package/luci-theme-aurora/compile V=s
```

Optional build flags in `Makefile`:
- `AURORA_UT_BYTECODE=1`: enable `.ut` bytecode compilation on SDK-locked firmware builds (`LUCI_MINIFY_UT:=0` by default for cross-release portability).
- `AURORA_PROTECT=1`: skip legacy `jsmin` for pre-protected builds.

## UCI Configuration (`/etc/config/aurora`)

Configure visually at **System → Aurora Appearance** (`admin/system/aurora`) or edit `/etc/config/aurora` (preserved across upgrades via `conffiles`):

- Visual options: `mode` (`auto` / `light` / `dark`), `accent` (`indigo` / `cyan` / `emerald` / `violet` / `graphite` / `custom`), `custom_accent` (`#4f6ef7`), `sidebar_compact` (`0` / `1`), `auto_help_bubbles` (`1` / `0`), `command_palette` (`1` / `0`), `login_backdrop` (`mesh` / `grid` / `solid`).
- Branding hooks: `brand_title` (defaults to `version.distname` / `Aurora`), `commit_id`, and `commit_url` (`{commit}` / `%s` placeholder, with `/etc/openwrt_release` `DISTRIB_COMMIT_ID` / `DISTRIB_COMMIT_URL` fallback).

## Using `aurora/ui-kit` v3 & Topbar Shortcuts

Plugins supporting multiple OpenWrt themes should probe `aurora.ui-kit` optionally at runtime:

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

Plugins with custom topbar buttons can store validated shortcut metadata in `sessionStorage['aurora.topbar.shortcuts.v1']` (`id`, `h`, `t`, `d`, `l`, `o`, `i`, up to 8 entries) so the theme can keep `.au-topbar-shortcut` buttons visible across page navigations until the plugin view takes over.

## Local Verification & Sandboxes

Run static, Node VM, and headless Chromium/Edge checks:

```sh
node tests/verify_aurora.mjs
AURORA_REQUIRE_BROWSER=1 node tests/verify_aurora.mjs
```

Serve the directory over HTTP (e.g. `python3 -m http.server 8765`) and open `tests/sandbox.html` or `tests/sandbox-login.html` to preview the theme and `ui-kit` components locally.

## License

Copyright 2026 SundayRX — Licensed under the [Apache License, Version 2.0](LICENSE) (`Apache-2.0`).
