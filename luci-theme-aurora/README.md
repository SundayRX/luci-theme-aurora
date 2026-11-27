# luci-theme-aurora

**Aurora** is a modern, lightweight OpenWrt LuCI theme (`ucode` LuCI, OpenWrt 23.05 / 24.10 / 25.12+) inspired by **Linear × Apple Settings**, bundled with an integrated appearance configuration page and a decoupled shared LuCI plugin component library (`aurora/ui-kit`).

## Highlights

- **Zero external dependencies & tiny flash footprint**: `LUCI_DEPENDS:=+luci-base`, zero CDN requests, zero image backgrounds (0 KB pure CSS Aurora mesh/grid login screen), inline SVG iconography.
- **Zero-FOUC Light & Dark Modes**: Deep obsidian-slate dark surface palette (`#0b0e14` / `#131823` / `#181f2e`) and crisp alabaster light surfaces (`#f6f7f9` / `#ffffff`) with 5 curated accents (`indigo`, `cyan`, `emerald`, `violet`, `graphite`) plus custom HEX support.
- **Modern App Shell & Prototype-Grade Layouts**:
  - Linear section-grouped icon sidebar (236px / 68px collapsible rail) with 3px active left accent rail and live footer temperature/uptime chip.
  - Zero-RPC 4-KPI Bento Overview Dashboard, compact 2-column System specs, paired Memory/Storage cards, and horizontal capsule physical port cards.
  - Horizontal card-row Network Interfaces layout and interactive Apple-Settings Appearance configuration page (`System → Aurora Appearance`) with live preview.
  - Sticky frosted topbar with live breadcrumbs, native `#indicators`, 3-mode UCI theme picker, and **`Ctrl+K` / `Cmd+K` Global Command Palette**.
  - Mobile-first (`<= 960px` / `<= 640px`) slide-over drawer, 2×2 mobile KPI grid, clean 2×2 tab grids for `<= 4` tabs, and stacked card rows for wide tables.
- **Global Auto `?` Help Bubbles**: Automatically folds plain-text `.cbi-value-description` hints across standard LuCI pages into compact circular `?` popovers (smartly preserving descriptions with links, inputs, or alerts).
- **Decoupled 2-Tier Shared Plugin Component Library (`aurora/ui-kit` v3)**:
  - **Tier 1 Composable Primitives**: `createCard`, `createStatusPill`, `createMetricGrid`, `createKeyValueList`, `createActionBar`, `createInlineAction`, `createInlineActions`, `createNotice`, `createSplitGrid`, `createFormField`, `createInlineInputRow`, `createSearchSelect`, `createStatusBar`, `createTagList`, `createDisclosure`, `createMasterDetail`, `createEmptyState`, `createHelpBadge`, `showToast`.
  - **Tier 2 Higher-Level Patterns**: `renderStatusHero`, `renderStepWorkflow`, `renderQrGallery`, `openQrModal`, `createTagFilterOption`.
  - Uses CSS custom property fallback chains (`--uk-*`) so plugins require zero custom layout CSS and stay clean on Aurora, Argon, and Bootstrap.

## Standalone Installation (`.apk` / `.ipk`)

Prebuilt `all`-architecture packages (`luci-theme-aurora` + `luci-i18n-aurora-zh-cn`) are published via GitHub Releases:

- **OpenWrt 25.12+ (`apk`)**:
  ```sh
  apk add --allow-untrusted luci-theme-aurora*.apk luci-i18n-aurora-zh-cn*.apk
  ```
- **OpenWrt 23.05 / 24.10 (`opkg`)**:
  ```sh
  opkg install luci-theme-aurora*.ipk luci-i18n-aurora-zh-cn*.ipk
  ```

## Integration in OpenWrt Buildroot

Place `luci-theme-aurora` in your OpenWrt `package/` tree (or feed), then select:

```text
LuCI --->
  4. Themes --->
    <*> luci-theme-aurora
```

Build with:

```sh
make package/luci-theme-aurora/compile V=s
```

## Using `aurora/ui-kit` in LuCI Plugins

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
				statusLabel: _('Healthy'),
				title: _('My Service'),
				kpis: [
					{ label: _('Upstream'), value: 128, unit: 'items' },
					{ label: _('Published'), value: 38, accent: true, badge: '-70%' }
				]
			});
			return E('div', {}, [ hero ]);
		}
		return E('div', { 'class': 'cbi-section' }, [ _('My Service') ]);
	}
});
```

## Local Verification

Run the automated static & contract verifier (requires Node.js):

```sh
node tests/verify_aurora.mjs
```

Open `tests/sandbox.html` in any browser to visually test the **actual** `cascade.css`, `ui-kit.css`, `aurora-enhance.js`, and `aurora/ui-kit.js` against authentic OpenWrt LuCI DOM markup.

## License

Copyright 2026 SundayRX — Licensed under the [Apache License, Version 2.0](LICENSE) (`Apache-2.0`).
