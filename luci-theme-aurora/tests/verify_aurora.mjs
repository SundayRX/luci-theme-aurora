#!/usr/bin/env node
/**
 * Automated static, contract & hygiene verification suite for luci-theme-aurora
 * Run: node tests/verify_aurora.mjs
 */

import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PARENT_DIR = path.resolve(ROOT, '..');
const IS_STANDALONE_REPO = path.basename(ROOT) === 'luci-theme-aurora'
	&& fs.existsSync(path.join(PARENT_DIR, '.gitattributes'))
	&& fs.existsSync(path.join(PARENT_DIR, '.github', 'workflows'));
const SKIP_WALK_DIRS = new Set(['.git', 'node_modules', '.agent-work', 'build_dir', 'staging_dir', 'tmp', 'dist', 'dist-raw', 'out-apk', 'out-ipk']);
const SKIP_WALK_FILES = new Set(['.DS_Store', 'Thumbs.db', 'Desktop.ini', 'ehthumbs.db']);
const BINARY_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.ico', '.webp', '.woff', '.woff2', '.ttf', '.otf', '.gz', '.ipk', '.apk', '.lmo', '.zip', '.tar', '.xz', '.zst', '.pdf', '.bundle']);
let passed = 0;
let failed = 0;

function assert(cond, msg) {
	if (cond) {
		passed++;
		console.log(`  [PASS] ${msg}`);
	} else {
		failed++;
		console.error(`  [FAIL] ${msg}`);
	}
}

function walk(dir, skipNames = SKIP_WALK_DIRS) {
	const out = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		if (entry.isDirectory() ? skipNames.has(entry.name) : SKIP_WALK_FILES.has(entry.name)) continue;
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) out.push(...walk(full, skipNames));
		else out.push(full);
	}
	return out;
}

console.log('=== luci-theme-aurora Verification Suite ===');

// 1. Required files present
const requiredFiles = [
	'Makefile',
	'LICENSE',
	'README.md',
	'root/etc/config/aurora',
	'root/etc/uci-defaults/30_luci-theme-aurora',
	'root/usr/share/luci/menu.d/luci-theme-aurora.json',
	'root/usr/share/rpcd/acl.d/luci-theme-aurora.json',
	'htdocs/luci-static/aurora/css/cascade.css',
	'htdocs/luci-static/aurora/css/login.css',
	'htdocs/luci-static/aurora/css/pages/overview.css',
	'htdocs/luci-static/aurora/css/pages/graphs.css',
	'htdocs/luci-static/aurora/css/pages/status.css',
	'htdocs/luci-static/aurora/css/pages/network.css',
	'htdocs/luci-static/aurora/css/pages/system.css',
	'htdocs/luci-static/aurora/css/pages/services.css',
	'htdocs/luci-static/aurora/img/aurora.svg',
	'htdocs/luci-static/resources/menu-aurora.js',
	'htdocs/luci-static/resources/aurora-enhance.js',
	'htdocs/luci-static/resources/aurora-overview.js',
	'htdocs/luci-static/resources/aurora-graphs.js',
	'htdocs/luci-static/resources/aurora-network.js',
	'htdocs/luci-static/resources/aurora-status.js',
	'htdocs/luci-static/resources/aurora-system.js',
	'htdocs/luci-static/resources/aurora-services.js',
	'htdocs/luci-static/resources/aurora-sshkeys.js',
	'htdocs/luci-static/resources/aurora/ui-kit.css',
	'htdocs/luci-static/resources/aurora/ui-kit.js',
	'htdocs/luci-static/resources/view/aurora-config.js',
	'ucode/template/themes/aurora/head.ut',
	'ucode/template/themes/aurora/header.ut',
	'ucode/template/themes/aurora/footer.ut',
	'ucode/template/themes/aurora/page_scripts.ut',
	'ucode/template/themes/aurora/out_header_login.ut',
	'ucode/template/themes/aurora/header_login.ut',
	'ucode/template/themes/aurora/sysauth.ut',
	'ucode/template/themes/aurora/footer_login.ut',
	'po/templates/aurora.pot',
	'po/zh_Hans/aurora.po'
];

for (const rel of requiredFiles) {
	assert(fs.existsSync(path.join(ROOT, rel)), `Required file exists: ${rel}`);
}

const allFiles = walk(ROOT);
const scanRoot = IS_STANDALONE_REPO ? PARENT_DIR : ROOT;
const scanFiles = IS_STANDALONE_REPO ? walk(PARENT_DIR) : allFiles;

// 2. LF line endings, UTF-8 BOM, shebang, and POSIX shell checks across all text/script files
const crlfFiles = [];
const bomFiles = [];
for (const file of scanFiles) {
	if (BINARY_EXTS.has(path.extname(file).toLowerCase())) continue;
	const buf = fs.readFileSync(file);
	if (buf.includes(0x0d)) crlfFiles.push(path.relative(scanRoot, file));
	if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) bomFiles.push(path.relative(scanRoot, file));
}
assert(crlfFiles.length === 0, `All text files (${scanFiles.length} scanned) use Unix LF line endings (CRLF count=${crlfFiles.length}${crlfFiles.length ? ': ' + crlfFiles.join(', ') : ''})`);
assert(bomFiles.length === 0, `All text files have zero UTF-8 BOM (BOM count=${bomFiles.length}${bomFiles.length ? ': ' + bomFiles.join(', ') : ''})`);

const uciDefaultPath = path.join(ROOT, 'root/etc/uci-defaults/30_luci-theme-aurora');
assert(fs.readFileSync(uciDefaultPath).subarray(0, 10).equals(Buffer.from('#!/bin/sh\n')), '30_luci-theme-aurora starts with exact Unix LF #!/bin/sh\\n shebang');

const shScriptDirs = ['root/etc/uci-defaults', 'root/etc/init.d', 'root/etc/hotplug.d', 'root/usr/libexec']
	.map(rel => path.join(ROOT, rel))
	.filter(d => fs.existsSync(d));
const shScripts = shScriptDirs.flatMap(d => walk(d)).filter(f => fs.statSync(f).isFile());
if (process.platform !== 'win32') {
	for (const shFile of shScripts) {
		const rel = path.relative(ROOT, shFile);
		try {
			execFileSync('sh', ['-n', shFile], { stdio: 'pipe' });
			assert(true, `POSIX sh -n syntax valid: ${rel}`);
		} catch (err) {
			assert(false, `POSIX sh -n syntax valid: ${rel} (${err.stderr?.toString() || err.message})`);
		}
	}
}

// 3. JavaScript/MJS syntax check using node --check and explicit LF write guard (no platform EOL)
const jsFiles = scanFiles.filter(f => f.endsWith('.js') || f.endsWith('.mjs'));
const eolToken = 'os.' + 'EOL';
const eolViolations = [];
for (const jsFile of jsFiles) {
	const rel = path.relative(scanRoot, jsFile);
	if (fs.readFileSync(jsFile, 'utf8').includes(eolToken)) eolViolations.push(rel);
	try {
		execFileSync(process.execPath, ['--check', jsFile], { stdio: 'pipe' });
		assert(true, `JS syntax valid: ${rel}`);
	} catch (err) {
		assert(false, `JS syntax valid: ${rel} (${err.stderr?.toString() || err.message})`);
	}
}
assert(eolViolations.length === 0, `JS/MJS scripts never use platform EOL (${eolViolations.length ? eolViolations.join(', ') : 'none'})`);

// 4. JSON syntax check
const jsonFiles = allFiles.filter(f => f.endsWith('.json'));
for (const jf of jsonFiles) {
	const rel = path.relative(ROOT, jf);
	try {
		JSON.parse(fs.readFileSync(jf, 'utf8'));
		assert(true, `JSON valid: ${rel}`);
	} catch (err) {
		assert(false, `JSON valid: ${rel} (${err.message})`);
	}
}

// 5. CSS brace balance & zero external CDN URLs
const cssFiles = allFiles.filter(f => f.endsWith('.css'));
for (const cf of cssFiles) {
	const rel = path.relative(ROOT, cf);
	const text = fs.readFileSync(cf, 'utf8');
	let depth = 0;
	let minDepth = 0;
	for (const ch of text) {
		if (ch === '{') depth++;
		else if (ch === '}') depth--;
		if (depth < minDepth) minDepth = depth;
	}
	assert(depth === 0 && minDepth === 0, `CSS braces balanced: ${rel}`);
	assert(!/https?:\/\//i.test(text), `CSS has zero external URLs/CDNs: ${rel}`);
}

// 6. ucode template contract & zero device hardcoding
const utFiles = allFiles.filter(f => f.endsWith('.ut'));
for (const uf of utFiles) {
	const rel = path.relative(ROOT, uf);
	const text = fs.readFileSync(uf, 'utf8');
	const opens = (text.match(/\{[%{#]/g) || []).length;
	const closes = (text.match(/[%#}]\}/g) || []).length;
	assert(opens === closes, `ucode template tags balanced: ${rel} (${opens}/${closes})`);
	assert(!/redmi|ax6000|xiaomi|huawei|zte|airoha|mt7986|an7581|immortalwrt|openclash|filetransfer/i.test(text), `Template is hardware/plugin-agnostic: ${rel}`);
}

const sysauthText = fs.readFileSync(path.join(ROOT, 'ucode/template/themes/aurora/sysauth.ut'), 'utf8');
for (const token of ['auth_plugin', 'auth_message', 'auth_fields', 'auth_html', 'auth_assets', 'luci_username', 'luci_password']) {
	assert(sysauthText.includes(token), `sysauth.ut preserves LuCI 25.12 auth token: ${token}`);
}
assert(
	sysauthText.includes("access('/etc/config/aurora')") &&
	sysauthText.includes("get_first('aurora', 'global', 'brand_title')") &&
	sysauthText.includes("version.distname ?? ''") &&
	sysauthText.includes('brand_title'),
	'sysauth.ut honors UCI aurora.global.brand_title consistently with header.ut and falls back to version.distname'
);

// 7. Makefile & Apache-2.0 license contract checks
const mk = fs.readFileSync(path.join(ROOT, 'Makefile'), 'utf8');
assert(mk.includes('PKG_NAME:=luci-theme-aurora'), 'Makefile sets PKG_NAME:=luci-theme-aurora');
assert(mk.includes('PKG_LICENSE:=Apache-2.0'), 'Makefile sets PKG_LICENSE:=Apache-2.0');
assert(mk.includes('LUCI_DEPENDS:=+luci-base'), 'Makefile depends only on +luci-base');
assert(mk.includes('CONFIG_LUCI_CSSTIDY:='), 'Makefile disables csstidy');
assert(mk.includes('LUCI_MINIFY_UT:=0'), 'Makefile disables ucode bytecode minification');
assert(mk.includes('/etc/config/aurora'), 'Makefile preserves /etc/config/aurora in conffiles');
const pkgLic = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8');
assert(pkgLic.includes('Apache License') && pkgLic.includes('Version 2.0'), 'Package LICENSE matches official Apache-2.0 text');
if (IS_STANDALONE_REPO) {
	const rootLic = fs.readFileSync(path.join(PARENT_DIR, 'LICENSE'), 'utf8');
	assert(rootLic === pkgLic, 'Root LICENSE matches package Apache-2.0 LICENSE');
	const gitAttrs = fs.readFileSync(path.join(PARENT_DIR, '.gitattributes'), 'utf8');
	for (const rule of ['* text=auto eol=lf', 'Makefile text eol=lf', 'luci-theme-aurora/root/** text eol=lf', 'luci-theme-aurora/root/etc/config/* text eol=lf', 'luci-theme-aurora/root/etc/uci-defaults/* text eol=lf']) {
		assert(gitAttrs.includes(rule), `.gitattributes enforces Unix LF rule: ${rule}`);
	}
}
const selfPath = path.resolve(fileURLToPath(import.meta.url));
assert(allFiles.filter(f => path.resolve(f) !== selfPath).every(f => !fs.readFileSync(f, 'utf8').includes('LicenseRef-' + 'Proprietary')), 'Package files contain zero proprietary license references');
const auroraCfg = fs.readFileSync(path.join(ROOT, 'root/etc/config/aurora'), 'utf8');
assert(/option\s+brand_title\s+''/.test(auroraCfg), "Default /etc/config/aurora leaves brand_title empty ('') for runtime distname fallback");

// 8. Static asset integrity check (readability & runtime correctness over gzip caps)
const staticAssets = [
	'htdocs/luci-static/aurora/css/cascade.css',
	'htdocs/luci-static/aurora/css/login.css',
	'htdocs/luci-static/aurora/css/pages/overview.css',
	'htdocs/luci-static/aurora/css/pages/graphs.css',
	'htdocs/luci-static/aurora/css/pages/status.css',
	'htdocs/luci-static/aurora/css/pages/network.css',
	'htdocs/luci-static/aurora/css/pages/system.css',
	'htdocs/luci-static/aurora/css/pages/services.css',
	'htdocs/luci-static/aurora/img/aurora.svg',
	'htdocs/luci-static/resources/menu-aurora.js',
	'htdocs/luci-static/resources/aurora-enhance.js',
	'htdocs/luci-static/resources/aurora-overview.js',
	'htdocs/luci-static/resources/aurora-graphs.js',
	'htdocs/luci-static/resources/aurora-network.js',
	'htdocs/luci-static/resources/aurora-status.js',
	'htdocs/luci-static/resources/aurora-system.js',
	'htdocs/luci-static/resources/aurora-services.js',
	'htdocs/luci-static/resources/aurora-sshkeys.js',
	'htdocs/luci-static/resources/aurora/ui-kit.css',
	'htdocs/luci-static/resources/aurora/ui-kit.js',
	'htdocs/luci-static/resources/view/aurora-config.js'
];
for (const rel of staticAssets) {
	const sz = fs.statSync(path.join(ROOT, rel)).size;
	assert(sz > 0, `Static asset is non-empty (${sz} B): ${rel}`);
}

// 8b. OpenWrt 25.12 LuCI critical CSS compatibility & decoupling contracts
const readCss = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const cascadeText = readCss('htdocs/luci-static/aurora/css/cascade.css');
const pageCssMap = {
	overview: readCss('htdocs/luci-static/aurora/css/pages/overview.css'),
	graphs: readCss('htdocs/luci-static/aurora/css/pages/graphs.css'),
	status: readCss('htdocs/luci-static/aurora/css/pages/status.css'),
	network: readCss('htdocs/luci-static/aurora/css/pages/network.css'),
	system: readCss('htdocs/luci-static/aurora/css/pages/system.css'),
	services: readCss('htdocs/luci-static/aurora/css/pages/services.css')
};
const allThemeCssText = [cascadeText, ...Object.values(pageCssMap)].join('\n');

assert(!/\[data-page/.test(cascadeText), 'Core cascade.css contains zero [data-page] selectors');

for (const [label, needle] of [
	['alert-message fade-out transition for ui.js dismiss', '.alert-message.fade-out'],
	['native LuCI tooltip container styling', '.cbi-tooltip-container'],
	['UIDropdown closed classless <ul> hides unselected <li>', '.cbi-dropdown > ul > li {'],
	['UIDropdown reveals displayed selections via li[display]', '.cbi-dropdown > ul > li[display]'],
	['UIDropdown open menu max-height transition for ui.js focusFn', 'transition: max-height 0.125s ease-in'],
	['UIDropdown hides closed multi-select checkboxes', '.cbi-dropdown > ul > li > form'],
	['Flexible viewport-aware dropdown upward flip contract', '.cbi-dropdown[open][data-au-flip="up"] > ul.dropdown'],
	['LuCI split ComboButton styling', '.cbi-dropdown:is(.btn, .cbi-button)'],
	['Thermal color-coded sidebar temperature badge', '.au-sys-temp[data-au-temp-level="hot"]'],
	['4-tier Wi-Fi RSSI signal color badges', '[data-au-rssi="excellent"]'],
	['Network/Band identity ownership chip (Linear × Tailscale)', '.au-net-chip'],
	['LuCI-heritage soft coral WAN tone separated from alert red', '[data-au-net-tone="coral"]'],
	['Automatic VLAN sub-interface micro-tag contract', '.au-vlan-tag'],
	['low-specificity (:where) modal default contract', ':where(#modal_overlay) > .modal'],
	['Linear section-grouped sidebar navigation', '.au-nav-group-head'],
	['Hybrid .btn.alert-message button normalization', '.btn.alert-message'],
	['ecosystem semantic CSS variable bridge (--surface-raised)', '--surface-raised'],
	['universal dark/light surface token alias (--bg-white)', '--bg-white'],
	['universal opt-in light surface contract ([data-au-surface="light"])', '[data-au-surface="light"]'],
	['Global compact floating frosted-glass Save Dock', '.cbi-page-actions:has(> .cbi-button-link)'],
	['Quiet collapsible multi-instance section creator', '.au-create-folded'],
	['Nested 2nd & 3rd level sub-tab visual hierarchy', '[data-tab] [data-tab] ul.cbi-tabmenu'],
	['Modal live telemetry status card grid', '.au-stat-grid'],
	['Wide code-editor modal (APK/OPKG configuration)', '[data-au-modal="code"]'],
	['Reusable instant table search bar', '.au-tbl-search'],
	['Universal service status banner & pill normalizer', '.au-svc-pill'],
	['Vertical tab [data-errors] validation alert preservation', 'li[data-errors] > a'],
	['25.12 dual-section modal sibling ul.cbi-tabmenu support', '.cbi-section:has(> h3):has(> ul.cbi-tabmenu)'],
	['Native LuCI [data-tab-title] inactive tab visibility contract', '[data-tab-title]:not([data-tab-active="true"])'],
	['Viewport-aware horizontal dropdown edge clamp contract', '.cbi-dropdown[open][data-au-align="left"] > ul.dropdown'],
	['reduced-motion accessibility guard', 'prefers-reduced-motion'],
	['Unified Aurora loading pill & view-loader system', '#view > .spinning:only-child'],
	['Core table alignment excludes UI-Kit .au-data-table', ':not(.au-data-table)'],
	['Shared pane header component (.au-pane-head)', '.au-pane-head'],
	['Split ComboButton uses flex-start without WebKit max-content overflow', 'justify-content: flex-start;'],
	['Split ComboButton clears ul min-width for WebKit box-sizing compatibility', 'min-width: auto;'],
	['Save Dock normalizes wrapped ComboButton containers generically', ':has(> .cbi-dropdown)'],
	['Mobile Save Dock gives split ComboButton natural share without squishing', 'flex: 1.4 0 auto;'],
	['Shared topbar shortcut button classes', '.au-topbar-shortcut'],
	['Shared topbar shortcut active current state', '.au-topbar-shortcut.is-current'],
	['Shared topbar shortcut mobile collapse breakpoint', '@media (max-width: 900px)'],
	['Topbar polling ghost pill matches active poll-status', '.au-indicators > span[data-au-poll-ghost]'],
	['Topbar polling ghost pill pulsing dot', '.au-indicators > span[data-au-poll-ghost]::before'],
	['Modal bottom UIKit action-bar spacing and separator fallback', ':where(#modal_overlay) > .modal > .au-action-bar:last-child']
]) {
	assert(cascadeText.includes(needle), `cascade.css core contract: ${label}`);
}
assert(!cascadeText.includes('min-width: max-content;'), 'cascade.css avoids WebKit border-box min-width: max-content bug');

for (const [group, label, needle] of [
	['overview', 'Overview 4-KPI Bento Hero Grid', '.au-bento-grid'],
	['overview', 'Mirrored Overview Network header & lossless device elevation', '.au-ov-iface-ico'],
	['overview', 'Port network membership pills on Overview', '.au-port-net-pill'],
	['overview', 'Column-first system card grid and single-line firmware cell', '[data-au-sys-row="firmware"]'],
	['network', 'Virtual dynamic interface dashed identity card contract', '[data-au-iface-kind="virtual"]'],
	['network', 'Bridge member port strip contract', '.au-bridge-strip'],
	['network', 'Wireless Radio Bento card architecture', '.au-radio-card'],
	['network', 'Wireless multi-SSID Bento sub-card grid', '.au-ssid-grid'],
	['network', 'Network Interface Bento identity icon', '.au-iface-ico'],
	['network', 'Network Interfaces horizontal card-row layout', '#cbi-network-interface'],
	['network', 'Network Wireless grouped radio/AP card-row layout', '[data-page="admin-network-wireless"] #cbi-wireless'],
	['network', 'DNS 2-column desktop icon workbench & divider contract', 'data-au-dns-sep'],
	['network', 'DHCP UniFi client lease console KPI hero & live search', '.au-dhcp-hero'],
	['network', 'DHCP click-to-copy IP chip & semantic lease timer', '.au-lease-ttl'],
	['network', 'Network Diagnostics live terminal header', '.au-diag-head'],
	['network', 'Network Routes native table polish', 'admin-network-routes'],
	['system', 'Backup / Flash Firmware 2-column Bento cards', '.au-flash-card'],
	['system', 'System Reboot focused danger card', '[data-page="admin-system-reboot"] #view'],
	['system', 'Aurora Appearance segmented visual controls', '.au-seg-btn'],
	['system', 'Repository Public Keys cardized dropzone', '.au-repokey-dropzone'],
	['system', 'Startup local rc script editor ([data-tab="rc"])', '[data-tab="rc"] textarea'],
	['status', 'Live colorized system/kernel log console viewer', '.au-log-viewer'],
	['status', 'nftables interactive chain filter toolbar', '.au-nft-bar'],
	['graphs', 'Channel Analysis hidden tab measurement guard', 'admin-status-channel_analysis'],
	['graphs', 'Channel Analysis channel/bandwidth micro-pills', '.au-ch-pill'],
	['graphs', 'Channel Analysis same-hue primary channel highlight cap bar', '.au-ch-cap'],
	['graphs', 'Wireless realtime SVG series palette (#rssi/#rate/#noise)', '#rssi, #tx'],
	['services', 'Official nlbwmon KPI dashboard header', 'admin-services-nlbw']
]) {
	assert(pageCssMap[group].includes(needle), `pages/${group}.css contract: ${label}`);
}

// 8b-2. Zero nested :has() selectors across ALL CSS files (Selectors Level 4 compliance)
for (const cf of cssFiles) {
	const rel = path.relative(ROOT, cf);
	const txt = fs.readFileSync(cf, 'utf8');
	let nestedHas = [];
	txt.split('\n').forEach((line, idx) => {
		let depth = 0, inHas = 0;
		for (let j = 0; j < line.length; j++) {
			if (line.slice(j, j + 5) === ':has(') {
				if (inHas > 0) nestedHas.push(idx + 1);
				inHas++; depth++; j += 4;
			} else if (line[j] === '(' && inHas > 0) {
				depth++;
			} else if (line[j] === ')' && inHas > 0) {
				depth--; if (depth === 0) inHas = 0;
			}
		}
	});
	assert(nestedHas.length === 0, `${rel} has zero nested :has() selectors (violations=${nestedHas.join(',') || 'none'})`);
}

// 8b-2b. corner-shape scoping & 50%/999px roundness guard across ALL CSS files
for (const cf of cssFiles) {
	const rel = path.relative(ROOT, cf);
	const txt = fs.readFileSync(cf, 'utf8');
	assert(!/(?:^|[},;\s])\*\s*\{[^}]*corner-shape\s*:\s*(?:superellipse|squircle)/i.test(txt), `${rel} never applies superellipse/squircle corner-shape via universal * wildcard`);
	const missingRound = [];
	const ruleRe = /([^{}@]+)\{([^{}]+)\}/g;
	let rm;
	while ((rm = ruleRe.exec(txt)) !== null) {
		const sel = rm[1].trim();
		if (/::-webkit-scrollbar/.test(sel)) continue;
		const body = rm[2];
		const br = body.match(/border-radius\s*:\s*([^;]+)/);
		if (!br) continue;
		if (/(?:^|\s)(?:50%|100%|999px|999rem|99px)(?:\s|$|!)/.test(br[1].trim()) && !/corner-shape\s*:\s*round\b/.test(body)) {
			missingRound.push(sel.replace(/\s+/g, ' '));
		}
	}
	assert(missingRound.length === 0, `${rel} declares corner-shape: round on every 50%/999px rule (missing=${missingRound.join(' | ') || 'none'})`);
}

{
	const loginCssTxt = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/aurora/css/login.css'), 'utf8');
	const cascadeCssTxt = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/aurora/css/cascade.css'), 'utf8');
	const has25RoundRule = (txt, cls) => {
		const re = new RegExp(`(?:^|[},;\\s])\\.${cls}\\s*\\{([^}]+)\\}`, 'm');
		const m = txt.match(re);
		return !!m && /border-radius\s*:\s*25%\s*;/.test(m[1]) && /corner-shape\s*:\s*round\s*;/.test(m[1]);
	};
	assert(has25RoundRule(loginCssTxt, 'au-login-logo'), 'login.css .au-login-logo declares border-radius: 25% and corner-shape: round matching aurora.svg rx="8"');
	assert(has25RoundRule(cascadeCssTxt, 'au-brand-logo'), 'cascade.css .au-brand-logo declares border-radius: 25% and corner-shape: round matching aurora.svg rx="8"');
	const badBrandShapes = [];
	for (const cf of cssFiles) {
		const rel = path.relative(ROOT, cf);
		const txt = fs.readFileSync(cf, 'utf8');
		const ruleRe = /([^{}@]+)\{([^{}]+)\}/g;
		let rm;
		while ((rm = ruleRe.exec(txt)) !== null) {
			const sel = rm[1].trim();
			const body = rm[2];
			if (/\.(?:au-login-logo|au-brand-logo)(?![-\w])/.test(sel) && /corner-shape\s*:\s*(?:squircle|superellipse\b)/i.test(body)) {
				badBrandShapes.push(`${rel}: ${sel.replace(/\s+/g, ' ')}`);
			}
		}
	}
	assert(badBrandShapes.length === 0, `No CSS file overrides .au-login-logo or .au-brand-logo with squircle/superellipse corner-shape (violations=${badBrandShapes.join(' | ') || 'none'})`);
}

// 8b-3. LuCI 25.12 runtime lifecycle & regression contracts
{
	const enhJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-enhance.js'), 'utf8');
	const netJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-network.js'), 'utf8');
	const statusJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-status.js'), 'utf8');
	const sysJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-system.js'), 'utf8');
	const svcJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-services.js'), 'utf8');
	const ovJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-overview.js'), 'utf8');
	const cfgJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/view/aurora-config.js'), 'utf8');
	const kitJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora/ui-kit.js'), 'utf8');
	const sysUt = fs.readFileSync(path.join(ROOT, 'ucode/template/themes/aurora/sysauth.ut'), 'utf8');
	const headUt = fs.readFileSync(path.join(ROOT, 'ucode/template/themes/aurora/head.ut'), 'utf8');
	const headerUt = fs.readFileSync(path.join(ROOT, 'ucode/template/themes/aurora/header.ut'), 'utf8');
	const menuJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/menu-aurora.js'), 'utf8');
	assert(!enhJs.includes("removeAttribute('open')"), 'aurora-enhance.js preserves native UIDropdown outside-click cleanup');
	assert(enhJs.includes('subnet:') && netJs.includes("id.icon === 'lan' ? 'subnet'"), 'aurora-enhance.js & aurora-network.js separate logical interface subnet icon from physical RJ45 port icon');
	assert(['.au-ov-iface-ico', '.au-ov-iface-tag', '.au-ov-mirror-dev', '.au-ov-dev-upgraded'].every(s => pageCssMap.overview.includes(s)), 'pages/overview.css implements mirrored Overview Network header & lossless device elevation');
	assert(['.au-port-nets', '.au-port-net-pill'].every(s => pageCssMap.overview.includes(s)) && ovJs.includes('extractPortNetworks'), 'pages/overview.css & aurora-overview.js surface port network membership pills on Overview');
	assert(enhJs.includes('classifyHardwareBand') && pageCssMap.network.includes('.au-radio-band-pill') && ['.au-ov-band-title', '.au-ov-ssid-bar'].every(s => pageCssMap.overview.includes(s)) && cascadeText.includes('.au-mstat-band-pill'), 'aurora-enhance.js & split CSS expose authoritative Wi-Fi hardware band pills across Overview, Wireless, and Edit Modal');
	assert(enhJs.includes('applyRssi(mTds[mt])') && sysJs.includes('au-sec-auto-h3') && netJs.includes('admin-network-firewall-zones'), 'Modal RSSI pills, headerless LED Add elevation, and Firewall Zones Add elevation present');
	assert(cascadeText.includes('[data-au-rssi="none"]') && cascadeText.includes('.ifacebadge[data-signal]:not([data-au-rssi])'), 'Zero-FOUC station signal pill & none RSSI styling contract present');
	assert(!headUt.includes('String.prototype.format') && !enhJs.includes('String.prototype.format'), 'head.ut and aurora-enhance.js leave String.prototype.format untouched');
	assert(!enhJs.includes('createTreeWalker') && !enhJs.includes('UNIT_DENY_KEY_RE') && ['UNIT_METRIC_KEY_RE', 'isMetricKey', 'cleanUnits: cleanByteUnits'].every(k => enhJs.includes(k)), 'aurora-enhance.js uses strict metric-slot whitelist without full-DOM TreeWalker scans');
	assert(cascadeText.includes('#modal_overlay > .modal.alert-message') && cascadeText.includes('.au-sm-timer') && enhJs.includes('enhanceStatusModal'), 'Opaque Aurora alert/apply status modal & countdown pill contract present');
	assert(enhJs.includes('syncHostCell') && cascadeText.includes('.au-has-host') && cascadeText.includes('margin: auto 0;') && svcJs.includes('hookNlbwChart') && pageCssMap.services.includes('#chartjs-tooltip.au-pie-tip') && pageCssMap.services.includes('data-au-pie-hi'), 'Dot-free semantic chips, host alignment, centered modals, unclipped IPv6 tooltip & nlbw chart polish present');
	assert(ovJs.includes('getWANNetworks') && ovJs.includes('getZones'), 'aurora-overview.js resolves live upstream names & firewall zones generically via LuCI APIs');
	assert(cascadeText.includes('"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", monospace') && /em\s*\{\s*font-style:\s*normal;\s*\}/.test(cascadeText), 'cascade.css unifies CJK font fallbacks and disables unintended italic emphasis');
	assert(cascadeText.includes('@supports (appearance: base-select)') && cascadeText.includes('::picker(select)') && pageCssMap.services.includes('.au-ddns-acts') && pageCssMap.system.includes('.au-ntp-clock') && cascadeText.includes('#cbi-upload') && pageCssMap.network.includes('select[data-au-fw-pol=') && pageCssMap.network.includes('#cbi-eqos-config') && pageCssMap.graphs.includes('[data-tab] .center') && netJs.includes('data-au-fw-pol') && svcJs.includes('au-ddns-acts') && sysJs.includes('au-ntp-clock'), 'Custom native select picker, DDNS/NTP/transfer/firewall/eQoS/statistics Bento upgrades present');
	assert(['netRank:', 'leaseRank:', 'reorder:'].every(k => enhJs.includes(k)) && ovJs.indexOf("label: _('Online Devices')") < ovJs.indexOf("label: _('CPU Load')") && ovJs.includes('netApi.reorder') && netJs.includes('sortByBand'), 'Generic Overview KPI, port/network/interface/device & DHCP lease ordering contract present');
	assert(enhJs.includes('DHCPV6_STAT_ZH') && enhJs.includes('个数据包'), 'DHCPv6 statistics tooltip localization contract present');
	assert(cfgJs.includes('ui.AbstractElement.extend') && cfgJs.includes('dom.bindClassInstance'), 'aurora-config.js widgets implement native ui.AbstractElement contract');
	assert(kitJs.includes('ui.AbstractElement.extend') && kitJs.includes('dom.bindClassInstance'), 'ui-kit.js TagFilterOption implements native ui.AbstractElement contract');
	assert(cfgJs.includes("localStorage.removeItem('aurora.sidebar.compact')"), 'aurora-config.js syncs sidebar_compact browser override on save');
	assert(!netJs.includes("ta.value = ''; ta.textContent = ''"), 'Diagnostics Clear button preserves textarea non-dirty state');
	assert(statusJs.includes("bid === 'scrollUpButton'") && statusJs.includes("bid === 'scrollDownButton'"), 'Logs scroll buttons bind native #scrollUpButton/#scrollDownButton IDs');
	assert(sysUt.includes('listen_https') && sysUt.includes('loading.svg'), 'sysauth.ut preserves native uHTTPd HTTPS upgrade probe');
	assert(headUt.includes('--au-accent-on:'), 'head.ut derives readable --au-accent-on for custom HEX accents');
	assert(['overview.css', 'graphs.css', 'status.css', 'network.css', 'system.css', 'services.css'].every(c => headUt.includes(c)) && headUt.includes('/css/pages/'), 'head.ut maps SSR routes to all 6 on-demand page stylesheets');
	assert(headerUt.includes('crumb_parts') && !headerUt.includes('au-breadcrumb" id="au-breadcrumb">{{') && !/<div class="au-breadcrumb"[^>]*>[\s\S]{0,200}?\bhostname\b/.test(headerUt), 'header.ut resolves SSR breadcrumb without falling back to hostname');
	assert(headerUt.includes('aurora.nav.cache.v1') && headerUt.includes('aurora.nav.scroll'), 'header.ut synchronously pre-hydrates sidebar, breadcrumb, and scroll');
	assert(menuJs.includes('aurora.nav.scroll') && menuJs.includes('aurora.nav.cache.v1') && menuJs.includes('ensureActiveNavVisible'), 'menu-aurora.js persists sidebar scroll, caches nav tree, and reveals deep active items');
	assert(cascadeText.includes('clamp(14px, min(0.9722vw, 1.7073vh), 19.6px)') && cascadeText.includes('--au-text-2: #1e293b;') && cascadeText.includes('max-width: 82rem;') && cascadeText.includes('max-width: 96rem;') && allThemeCssText.includes('min-aspect-ratio: 175/100') && cascadeText.includes('.au-nav-filter-wrap'), 'Split CSS implements aspect-safe rem scaling, 2-tier Safe-Zone, widescreen aspect preset, high contrast tokens, and quick-filter');
	assert(cascadeText.includes('not([data-tab-active="false"] *)') && pageCssMap.network.includes('#cbi-network-interface .table:has(.tr.cbi-section-table-row ~ .tr.cbi-section-table-row ~ .tr.cbi-section-table-row)') && pageCssMap.system.includes('.au-mnt-grid:has(> .cbi-value ~ .cbi-value ~ .cbi-value)'), 'Split CSS scopes Safe-Zone expansion to visible tables and upgrades Interfaces/Mounts/NTP/eQoS to widescreen 3-column presets');
	assert(headerUt.includes('au-nav-filter') && headerUt.includes('activeIdx') && menuJs.includes('bindNavFilter') && menuJs.includes('activeGrpIdx'), 'header.ut and menu-aurora.js implement synchronized accordion sidebar & live quick-filter');
	assert(['opt_temp_level', '/sys/class/hwmon', '/tmp/pon_bosa_temp_mc', 'data-au-sensor="pon"'].every(t => headerUt.includes(t)), 'header.ut supports hardware-agnostic optical/PON module SSR telemetry & 0~70C thresholds');
	assert(ovJs.includes('polishSystemCard') && ovJs.includes('buildFirmwareTiers') && ovJs.includes('data-au-sys-last'), 'aurora-overview.js implements column-first system row ordering and 3-tier firmware fitting');
	assert(pageCssMap.overview.includes('grid-auto-flow: column;') && pageCssMap.overview.includes('--au-sys-rows') && pageCssMap.overview.includes('[data-au-sys-row="firmware"]'), 'pages/overview.css implements column-first system card grid and single-line firmware cell');
	const graphsJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-graphs.js'), 'utf8');
	const pageScriptsUt = fs.readFileSync(path.join(ROOT, 'ucode/template/themes/aurora/page_scripts.ut'), 'utf8');
	assert(pageScriptsUt.includes("admin-statistics-") && ['aurora-network', 'aurora-status', 'aurora-system', 'aurora-services'].every(m => pageScriptsUt.includes(m)) && graphsJs.includes('enhanceStatisticsGraphs') && graphsJs.includes('enhanceChannelAnalysis') && graphsJs.includes('renderVectorChart') && graphsJs.includes('aurora:rrd-data'), 'page_scripts.ut & aurora-graphs.js implement route-split JS loading, channel analysis, and Stage-3 interactive vector RRD charts');
	assert(
		svcJs.includes('enhanceDdnsTables') &&
		!svcJs.includes('drag-handle') &&
		['.au-ddns-host-wrap', '.au-ddns-sched', '.drag-handle', 'order: 9'].every(s => pageCssMap.services.includes(s)),
		'aurora-services.js & pages/services.css implement Plan A DDNS services table formatting and CSS order drag-handle relocation without mutating drag DOM order'
	);
	assert(
		cascadeText.includes('.au-svc-kv-grid :is(.td, td):not(:first-child)') &&
		cascadeText.includes('flex-wrap: wrap;') &&
		cascadeText.includes('env(safe-area-inset-bottom, 0px)'),
		'cascade.css fixes .au-svc-kv-grid value cell spacing/wrap and adds mobile env(safe-area-inset-bottom) clearance'
	);
	const loginCssMob = readCss('htdocs/luci-static/aurora/css/login.css');
	const uiKitCssMob = readCss('htdocs/luci-static/resources/aurora/ui-kit.css');
	assert(headUt.includes('viewport-fit=cover'), 'head.ut enables viewport-fit=cover for iOS safe-area insets');
	assert(
		loginCssMob.includes('min-height: 100dvh;') &&
		loginCssMob.includes('env(safe-area-inset-top, 0px)') &&
		loginCssMob.includes('font-size: 16px;'),
		'login.css includes 100dvh, 4-way safe-area insets, and 16px mobile anti-zoom'
	);
	assert(
		!cascadeText.includes('inset 0 1px 0 rgba(255,255,255,.18)') &&
		cascadeText.includes('.table:where(:not(.nft-rules):not(.au-data-table):has(.td[data-title]))') &&
		cascadeText.includes('ul.cbi-tabmenu:not(#modal_overlay *):not(:has(> li:nth-child(5)))') &&
		cascadeText.includes('.td[data-title]:has(.zone-forwards)') &&
		cascadeText.includes('min-height: 100dvh;'),
		'cascade.css unifies flat primary buttons, lowers stacked table specificity via :where, scopes page tabs outside modals, and hardens 100dvh mobile layout'
	);
	for (const cf of cssFiles) {
		const rel = path.relative(ROOT, cf);
		const txt = fs.readFileSync(cf, 'utf8');
		assert(!/\.[0-9]+\.[0-9]+rem\b/.test(txt), `${rel}: zero malformed decimal rem syntax typos`);
	}
	assert(
		pageCssMap.status.includes('.au-log-filters-bar') &&
		pageCssMap.status.includes('.au-log-row:not(:has(.au-log-ts))') &&
		pageCssMap.network.includes('grid-template-columns: minmax(0, 1fr);') &&
		pageCssMap.network.includes('.au-diag-head') &&
		pageCssMap.system.includes('[data-page="admin-system-ntpc"] #cbi-ntpclient-ntpserver') &&
		pageCssMap.system.includes('.au-mnt-usage') &&
		pageCssMap.graphs.includes('stroke-width: 0.7px !important;') &&
		pageCssMap.graphs.includes('stroke-width: 0.85px !important;') &&
		pageCssMap.services.includes('minmax(min(100%, 21.429rem), 1fr)') &&
		uiKitCssMob.includes('.au-sselect[data-au-flip="up"] > .au-sselect-menu') &&
		uiKitCssMob.includes('bottom: calc(1rem + env(safe-area-inset-bottom, 0px));'),
		'Page CSS and ui-kit.css implement N-20261205-01 mobile grid, safe-area, typo, and specificity fixes'
	);
	assert(
		cascadeText.includes('@media (min-width: 961px) and (max-width: 1180px)') &&
		cascadeText.includes('--au-sidebar-w: 15.5rem;') &&
		cascadeText.includes('.cbi-section-node:has(> .table):not(:has(.cbi-dropdown))') &&
		cascadeText.includes(':where(#modal_overlay) > .modal > .table:not(.au-data-table)') &&
		cascadeText.includes('.td[data-title] > :is(input:not([type="checkbox"]):not([type="radio"]), .cbi-dropdown)') &&
		cascadeText.includes(':has(.th:nth-child(3), .td:nth-child(3))') &&
		uiKitCssMob.includes('overflow-x: auto;') &&
		uiKitCssMob.includes('@media (max-width: 1120px)') &&
		uiKitCssMob.includes('@media (min-width: 901px) and (max-width: 1180px)') &&
		uiKitCssMob.includes('@media (max-width: 640px)') &&
		!uiKitCssMob.includes('@media (max-width: 600px)') &&
		uiKitCssMob.includes('.au-data-table .td[data-title]:empty {\n\t\tdisplay: none;') &&
		pageCssMap.graphs.includes('[data-page="admin-status-channel_analysis"] [data-tab-title] > .table:has(.td[data-title])') &&
		pageCssMap.graphs.includes('[data-page^="admin-statistics-collectd"] .table:not(:has(.tr.placeholder))') &&
		pageCssMap.overview.includes('@media (max-width: 1179px)') &&
		pageCssMap.overview.includes('@media (min-width: 1180px)') &&
		pageCssMap.overview.includes('[data-au-sec="dhcp"] .table:not(:has(.tr.placeholder))') &&
		pageCssMap.services.includes('@media (min-width: 641px) and (max-width: 1320px)') &&
		pageCssMap.services.includes('[data-page^="admin-services-upnp"] .table:not(:has(.tr.placeholder))') &&
		pageCssMap.network.includes('[data-page="admin-network-switch"] :is(.cbi-section, .cbi-section-node):has(> .table)') &&
		pageCssMap.network.includes('.au-dhcp-card .table:not(:has(.td[data-title])):not(:has(.tr.placeholder))') &&
		!pageCssMap.status.includes('@media (max-width: 600px)') &&
		pageCssMap.status.includes('[data-page="admin-status-processes"] .table:has(.td[data-title]) .tr:not(.table-titles):not(.placeholder)') &&
		pageCssMap.system.includes('@media (min-width: 641px) {\n\t[data-page="admin-system-ntpc"] #cbi-ntpclient-ntpserver .table :is(.th, .td):nth-child(2)'),
		'Core and page stylesheets implement all 9 N-20261206-01 mobile/tablet table, width-cliff, breakpoint alignment, and NTP cascade-order fixes'
	);
	assert(
		netJs.includes('/^(?:none|unspecified|未指定|默认|default)$/i') &&
		netJs.includes("isDef ? 'def'") &&
		netJs.includes("isZh ? '默认' : 'Default'") &&
		netJs.includes("isZh ? '跟随接口默认租期' : 'Follow interface default lease time'") &&
		pageCssMap.network.includes('.au-lease-ttl[data-au-ttl="def"]') &&
		pageCssMap.network.includes('background: var(--au-surface-hover);') &&
		pageCssMap.network.includes('color: var(--au-text-3);'),
		'aurora-network.js and pages/network.css implement N-20261208-01 neutral default lease pill (def) with zh/en labels, tooltip, and authentic Aurora tokens'
	);
	assert(
		/\.au-pin-ico\s*\{[^}]*\}/.test(pageCssMap.system) &&
		!/\.au-pin-ico\s*\{[^}]*(?:translateY|transform)/i.test(pageCssMap.system),
		'pages/system.css .au-pin-ico omits erroneous translateY offset so lock icon vertically centers inside .label'
	);
	assert(['.au-stat-card', '.au-stat-plot', '.au-stat-tip', '.au-stat-legend', '.au-stat-zeroline', '.au-stat-skel', 'is-refreshing', '.au-stat-card.is-empty', '.au-stat-empty-badge', '.au-stat-empty-overlay', 'data-au-stat-ready="1"', 'data-au-stat-cols="2"'].every(s => pageCssMap.graphs.includes(s)), 'pages/graphs.css implements vector chart card shell, zero-axis line, loading/refresh/empty states, hover tooltip, legend pills, and 1/2-col switch');
	assert(['fmtTrimmed', 'posAcc', 'negAcc', 'au-stat-zeroline', 'statRefreshEpoch', 'statInflight', 'targetEl.isConnected', 't.hidden = false', 'measureChartWidth', '__auRenderedW', 'cardRo', 'renderLoadingCard', 'renderEmptyCard', 'isEmptyRrdPayload', 'STAT_WARMUP_DELAYS', 'aurora:rrd-refresh', 'is-refreshing', 'data-au-stat-ready'].every(s => graphsJs.includes(s)), 'aurora-graphs.js implements safe decimal trimming, signed stacking, generation-guarded URL refresh, empty-state vector shell, warmup retry, Way-B PNG recovery, responsive width invalidation, and zero-flash loading states');
	const uciInit = fs.readFileSync(path.join(ROOT, 'root/etc/uci-defaults/30_luci-theme-aurora'), 'utf8');
	assert(uciInit.includes('command uci -c "$conf_dir" -t "$save_dir"') && uciInit.includes('tx_tmp="${tx_pkg}_init_'), '30_luci-theme-aurora isolates UCI reads/commits via private confdir and temporary package name');
	assert(!/\buci\s+commit\s+(aurora|luci)\b/.test(uciInit), '30_luci-theme-aurora never runs direct uci commit on aurora/luci packages');
	assert(uciInit.includes('cmp -s "$tx_snap" "$tx_target"') && uciInit.includes('cp -p "$tx_target" "$stage_file"'), '30_luci-theme-aurora checks concurrent saves and preserves file permissions atomically');

	// 8b-4. Runtime VM contract checks (band alias normalization & semantic unit normalization)
	{
		const bandSrc = enhJs.slice(enhJs.indexOf('var BAND_META ='), enhJs.indexOf('var wifiRegistry ='));
		const bandCtx = vm.createContext({});
		vm.runInContext(bandSrc, bandCtx);
		for (const [label, input, expected] of [
			['band alias 2.4ghz', { band: '2.4ghz' }, '2g'],
			['band alias 2.4 GHz', { band: '2.4 GHz' }, '2g'],
			['band alias 2.4g', { band: '2.4g' }, '2g'],
			['band alias 2.4', { band: '2.4' }, '2g'],
			['canonical 2g', { band: '2g' }, '2g'],
			['band alias 5ghz', { band: '5ghz' }, '5g'],
			['band alias 6e', { band: '6e' }, '6g'],
			['band alias 6ghz', { band: '6ghz' }, '6g'],
			['band alias 60ghz', { band: '60ghz' }, '60g'],
			['freq 2412', { freq: 2412 }, '2g'],
			['freq 5180', { freq: 5180 }, '5g'],
			['freq 5955', { freq: 5955 }, '6g'],
			['freq 60480', { freq: 60480 }, '60g'],
			['channel 6', { channel: 6 }, '2g'],
			['channel 36', { channel: 36 }, '5g'],
			['i18n 2.4 GHz', { i18n: 'Generic 802.11bgn (2.4 GHz)' }, '2g'],
			['name radio0', { name: 'radio0' }, '2g'],
			['name radio1', { name: 'radio1' }, '5g'],
			['name radio2', { name: 'radio2' }, '6g'],
			['unknown band returns null', { band: 'unknown' }, null]
		]) {
			const got = vm.runInContext(`classifyHardwareBand(${JSON.stringify(input)})`, bandCtx);
			assert((got ? got.key : null) === expected, `classifyHardwareBand(${label}) -> ${expected}`);
		}

		const unitSrc = enhJs.slice(enhJs.indexOf('var UNIT_RE ='), enhJs.indexOf('function normalizeByteUnits('));
		const unitCtx = vm.createContext({});
		vm.runInContext(unitSrc, unitCtx);
		for (const [k, want] of [
			['RX:', true], ['TX', true], ['下载量 (字节)', true], ['Download (Bytes)', true],
			['接收速率 / 发送速率', true], ['Size', true], ['Memory', true], ['VSZ', true],
			['Available', true], ['已用 / 可用', true],
			['Hostname', false], ['主机名', false], ['主机', false], ['SSID', false],
			['文件名', false], ['Filename', false], ['Model', false], ['型号', false],
			['Name', false], ['名称', false], ['Comment', false], ['备注', false], ['主机 / 大小', false]
		]) {
			assert(vm.runInContext(`isMetricKey(${JSON.stringify(k)})`, unitCtx) === want, `isMetricKey(${JSON.stringify(k)}) -> ${want}`);
		}
		for (const sample of ['net1MiB', 'cbid.network.net1MiB.ipaddr', 'Guest 1MiB', 'Guest 1 MiB', 'DESKTOP-1MiB', 'backup 1 MiB.bin']) {
			const pure = vm.runInContext(`isPureUnitText(${JSON.stringify(sample)})`, unitCtx);
			assert(pure === false, `isPureUnitText rejects non-unit text: ${sample}`);
		}
		for (const sample of ['net1MiB', 'cbid.network.net1MiB.ipaddr', 'DESKTOP-1MiB', 'Guest 1MiB']) {
			const out = vm.runInContext(`cleanByteUnits(${JSON.stringify(sample)})`, unitCtx);
			assert(out === sample, `cleanByteUnits preserves identifier/non-unit string: ${sample}`);
		}
		for (const [raw, expected] of [
			['1024.00 KiB', '1024.00 KB'],
			['109.2 MiB (12345 Pkts.)', '109.2 MB (12345 Pkts.)'],
			['22.40 MiB / 110.50 MiB (20%)', '22.40 MB / 110.50 MB (20%)'],
			['142.80 Mibit/s (17.85 MiB/s)', '142.80 Mbit/s (17.85 MB/s)'],
			['▲ 109.2 MiB', '▲ 109.2 MB']
		]) {
			const pure = vm.runInContext(`isPureUnitText(${JSON.stringify(raw)})`, unitCtx);
			const out = vm.runInContext(`cleanByteUnits(${JSON.stringify(raw)})`, unitCtx);
			assert(pure === true && out === expected, `semantic unit normalizer converts: ${raw} -> ${expected}`);
		}

		const fmtSrc = graphsJs.slice(graphsJs.indexOf('function fmtTrimmed('), graphsJs.indexOf('function fmtTimeTick('));
		const fmtCtx = vm.createContext({});
		vm.runInContext(fmtSrc, fmtCtx);
		for (const [val, unit, expected] of [
			[100, '%', '100%'],
			[-100, '%', '-100%'],
			[1000, 'B', '1000 B'],
			[-100, 'B', '-100 B'],
			[1024, 'B', '1 KB'],
			[-1024, 'B/s', '-1 KB/s'],
			[1000, 'bit/s', '1 Kbit/s'],
			[100, 'bit/s', '100 bit/s'],
			[0, '%', '0%'],
			[-0, 'B', '0 B'],
			[-0.001, 'B', '0 B'],
			[-0.001, '%', '0%'],
			[12.5, 'ms', '12.5 ms'],
			[12.0, 'ms', '12 ms'],
			[-0.05, 'dBm', '-0.05 dBm'],
			[-3, 'dBm', '-3 dBm'],
			[null, 'B', '—'],
			[undefined, '%', '—'],
			[NaN, 'B', '—'],
			[Infinity, 'B', '—']
		]) {
			const valExpr = Number.isNaN(val) ? 'NaN' : (val === Infinity ? 'Infinity' : (Object.is(val, -0) ? '-0' : JSON.stringify(val)));
			const got = vm.runInContext(`fmtAxisVal(${valExpr}, ${JSON.stringify(unit)})`, fmtCtx);
			assert(got === expected, `fmtAxisVal(${val}, ${JSON.stringify(unit)}) -> ${JSON.stringify(expected)} (got ${JSON.stringify(got)})`);
		}

		// collectd raw-byte memory normalization regression (memory/swap/df with vlabel "MB")
		const normSrc = graphsJs.slice(graphsJs.indexOf('var STAT_PALETTE ='), graphsJs.indexOf('function statEl(')) +
			'\n' + graphsJs.slice(graphsJs.indexOf('function pickStatColor('), graphsJs.indexOf('function openStatLightbox('));
		const normCtx = vm.createContext({});
		vm.runInContext(normSrc, normCtx);
		const memRaw = vm.runInContext(`normalizeRrdData(${JSON.stringify({
			title: 'Router: Memory usage',
			plugin: 'memory',
			unit: 'MB',
			stacked: true,
			timestamps: [1700000000, 1700000060],
			series: [
				{ name: 'Used', values: [140387669, 141867691] },
				{ name: 'Cached', values: [86061056, 86777856] },
				{ name: 'Buffered', values: [53248, 53248] },
				{ name: 'Free', values: [227661824, 224745472] }
			]
		})}, 'memory', 'Memory')`, normCtx);
		assert(memRaw.unit === 'B' && normCtx.fmtAxisVal(memRaw.series[0].values[0], memRaw.unit) === '134 MB' && normCtx.fmtAxisVal(memRaw.series[2].values[0], memRaw.unit) === '52 KB' && normCtx.fmtAxisVal(memRaw.series[3].values[0], memRaw.unit) === '217 MB', 'normalizeRrdData normalizes raw-byte collectd memory series labeled MB into binary Bytes');
		const memSmall = vm.runInContext(`normalizeRrdData(${JSON.stringify({
			title: 'Memory', plugin: 'memory', unit: 'MB', timestamps: [1, 2],
			series: [{ name: 'Used', values: [134, 136] }]
		})}, 'memory', 'Memory')`, normCtx);
		assert(memSmall.unit === 'MB' && normCtx.fmtAxisVal(memSmall.series[0].values[0], memSmall.unit) === '134 MB', 'normalizeRrdData preserves already-scaled MB memory values');
		const memPct = vm.runInContext(`normalizeRrdData(${JSON.stringify({
			title: 'Memory %', plugin: 'memory', unit: '%', timestamps: [1, 2],
			series: [{ name: 'Used', values: [31, 32] }]
		})}, 'memory', 'Memory')`, normCtx);
		assert(memPct.unit === '%', 'normalizeRrdData keeps percentage memory unit untouched');

		// isEmptyRrdPayload & enhanceStatisticsGraphs post-reboot no_data / pending / P3 / legacy fallback VM lifecycle
		const emptyCheckSrc = graphsJs.slice(graphsJs.indexOf('var STAT_PALETTE ='), graphsJs.indexOf('function openStatLightbox('));
		const emptyCtx = vm.createContext({});
		vm.runInContext(emptyCheckSrc, emptyCtx);
		assert(emptyCtx.isEmptyRrdPayload({ error: 'no_data' }) === true, 'isEmptyRrdPayload detects bridge { error: "no_data" }');
		assert(emptyCtx.isEmptyRrdPayload({ title: 'CPU', plugin: 'cpu', unit: '%', timestamps: [1, 2], series: [{ name: 'User', values: [null, null] }] }) === true, 'isEmptyRrdPayload detects all-null series payload');
		assert(emptyCtx.isEmptyRrdPayload({ error: 'unsupported_stack' }) === false && emptyCtx.isEmptyRrdPayload({ error: 'pending' }) === false && emptyCtx.isEmptyRrdPayload({ error: 'unavailable' }) === false, 'isEmptyRrdPayload preserves PNG fallback & pending errors');
		assert(emptyCtx.isEmptyRrdPayload({ title: 'CPU', plugin: 'cpu', unit: '%', timestamps: [1, 2], series: [{ name: 'User', values: [null, 3.2] }] }) === false, 'isEmptyRrdPayload rejects payload with finite sample');

		{
			const fullGraphsSrc = graphsJs.slice(graphsJs.indexOf('var STAT_PALETTE ='), graphsJs.indexOf('return baseclass.extend('));
			const scheduledTimers = [];
			const clearedTimers = new Set();
			const dispatchedEvents = [];
			let nextTimerId = 1, reschedCount = 0;

			function mkDomNode(tag, attrs = {}) {
				let clsSet = new Set(String(attrs.class || '').split(/\s+/).filter(Boolean));
				const listeners = {}, attrMap = {};
				let ownW = null;
				for (const [k, v] of Object.entries(attrs)) if (k !== 'class' && v != null) attrMap[k] = String(v);
				const node = {
					tagName: tag.toUpperCase(),
					children: [],
					parentNode: null,
					hidden: false,
					offsetWidth: 160,
					src: attrs.src || '',
					value: attrs.value || '',
					style: {},
					attrs: attrMap,
					get isConnected() {
						let cur = node;
						while (cur) { if (cur === doc.body) return true; cur = cur.parentNode; }
						return false;
					},
					get className() { return [...clsSet].join(' '); },
					set className(v) { clsSet = new Set(String(v || '').split(/\s+/).filter(Boolean)); },
					classList: {
						add: (...ns) => ns.forEach(n => clsSet.add(n)),
						remove: (...ns) => ns.forEach(n => clsSet.delete(n)),
						contains: n => clsSet.has(n),
						toggle: (n, f) => { const y = f == null ? !clsSet.has(n) : !!f; if (y) clsSet.add(n); else clsSet.delete(n); return y; }
					},
					get firstChild() { return node.children[0] || null; },
					get nextSibling() {
						if (!node.parentNode) return null;
						const i = node.parentNode.children.indexOf(node);
						return i >= 0 ? (node.parentNode.children[i + 1] || null) : null;
					},
					get previousElementSibling() {
						if (!node.parentNode) return null;
						const i = node.parentNode.children.indexOf(node);
						return i > 0 ? node.parentNode.children[i - 1] : null;
					},
					setAttribute: (k, v) => { attrMap[k] = String(v); if (k === 'class') node.className = v; },
					getAttribute: k => Object.prototype.hasOwnProperty.call(attrMap, k) ? attrMap[k] : null,
					hasAttribute: k => Object.prototype.hasOwnProperty.call(attrMap, k),
					addEventListener: (k, fn) => { (listeners[k] || (listeners[k] = [])).push(fn); },
					dispatchEvent: ev => { for (const fn of (listeners[ev.type] || [])) fn(ev); return true; },
					click: () => node.dispatchEvent({ type: 'click', stopPropagation() {} }),
					appendChild: c => {
						if (!c || typeof c !== 'object') return c;
						if (c.parentNode) { const pi = c.parentNode.children.indexOf(c); if (pi >= 0) c.parentNode.children.splice(pi, 1); }
						c.parentNode = node; node.children.push(c); return c;
					},
					insertBefore: (c, ref) => {
						if (c.parentNode) { const pi = c.parentNode.children.indexOf(c); if (pi >= 0) c.parentNode.children.splice(pi, 1); }
						const idx = ref ? node.children.indexOf(ref) : -1;
						if (idx >= 0) node.children.splice(idx, 0, c); else node.children.push(c);
						c.parentNode = node; return c;
					},
					closest: sel => {
						const parts = sel.split(',').map(s => s.trim());
						let cur = node;
						while (cur) {
							if (parts.some(p => p.startsWith('.') ? cur.classList.contains(p.slice(1)) : (p === '[data-plugin]' ? cur.hasAttribute('data-plugin') : (p === '[data-tab-active="false"]' ? cur.getAttribute('data-tab-active') === 'false' : false))))
								return cur;
							cur = cur.parentNode;
						}
						return null;
					},
					querySelectorAll: sel => {
						const out = [];
						const match = n => sel.split(',').map(s => s.trim()).some(p => {
							if (p === '[data-plugin] img') return n.tagName === 'IMG' && n.closest('[data-plugin]');
							if (p === 'img') return n.tagName === 'IMG';
							if (p.startsWith('.au-stat-card.is-empty')) return n.classList.contains('au-stat-card') && n.classList.contains('is-empty');
							if (p.startsWith('.')) return p.slice(1).split('.').every(c => n.classList.contains(c));
							if (p === 'select[data-name="refresh"]') return n.tagName === 'SELECT' && n.getAttribute('data-name') === 'refresh';
							if (p === 'select[data-name="host"]') return n.tagName === 'SELECT' && n.getAttribute('data-name') === 'host';
							if (p === 'select[data-name="timespan"]') return n.tagName === 'SELECT' && n.getAttribute('data-name') === 'timespan';
							if (p === '[data-au-rrd-json]') return n.hasAttribute('data-au-rrd-json');
							if (p === '[data-au-rrd-url]') return n.hasAttribute('data-au-rrd-url');
							return false;
						});
						const walkNodes = cur => {
							for (const ch of cur.children) {
								if (ch.tagName !== '#TEXT') {
									if (match(ch)) out.push(ch);
									walkNodes(ch);
								}
							}
						};
						walkNodes(node);
						return out;
					},
					querySelector: sel => node.querySelectorAll(sel)[0] || null
				};
				let rawTxt = '';
				Object.defineProperties(node, {
					clientWidth: {
						get: () => ownW != null ? ownW : (node.parentNode ? node.parentNode.clientWidth : 640),
						set: v => { ownW = v; }
					},
					textContent: {
						get: () => node.children.length ? node.children.map(c => c.textContent || '').join('') : rawTxt,
						set: v => { rawTxt = String(v ?? ''); node.children = []; }
					},
					innerHTML: {
						get: () => rawTxt,
						set: v => { rawTxt = String(v ?? ''); node.children = []; }
					}
				});
				return node;
			}

			const doc = {
				hidden: false,
				activeElement: null,
				documentElement: mkDomNode('html', { lang: 'zh-cn' }),
				body: mkDomNode('body', { 'data-page': 'admin-statistics-graphs' }),
				createElement: tag => mkDomNode(tag),
				createElementNS: (_ns, tag) => mkDomNode(tag),
				createTextNode: txt => { const t = mkDomNode('#text'); t.textContent = txt; return t; },
				addEventListener: () => {},
				getElementById: id => id === 'view' ? viewNode : null
			};
			const viewNode = mkDomNode('div', { id: 'view' });
			doc.body.appendChild(viewNode);
			const ctrl = mkDomNode('p', { class: 'controls' });
			const refSel = mkDomNode('select', { 'data-name': 'refresh', value: '0' });
			ctrl.appendChild(refSel);
			viewNode.appendChild(ctrl);
			const tabPanel = mkDomNode('div', { 'data-tab-title': '处理器', 'data-plugin': 'cpu', 'data-plugin-instance': '0' });
			viewNode.appendChild(tabPanel);
			const img = mkDomNode('img', { src: 'blob:legacy-png' });
			tabPanel.appendChild(img);

			const graphCtx = vm.createContext({
				document: doc,
				window: {
					dispatchEvent: ev => { dispatchedEvents.push(ev.type); return true; },
					getComputedStyle: () => ({ fontSize: '14px', paddingLeft: '14px', paddingRight: '14px' })
				},
				Event: function (t) { this.type = t; },
				CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; },
				setTimeout: (fn, ms) => { const id = nextTimerId++; scheduledTimers.push({ id, fn, ms }); return id; },
				clearTimeout: id => { clearedTimers.add(id); }
			});
			vm.runInContext(fullGraphsSrc + '; this.__enhance = enhanceStatisticsGraphs;', graphCtx);
			const runEnhance = () => graphCtx.__enhance(viewNode, () => { reschedCount++; }, { observe() {} });

			// Phase 1: pending -> .is-loading
			img.__auRrdData = { error: 'pending' };
			runEnhance();
			let card = tabPanel.querySelector('.au-stat-card');
			assert(card && card.classList.contains('is-loading') && !card.classList.contains('is-legacy') && img.hidden === true && viewNode.getAttribute('data-au-stat-cols') === '2', 'Post-reboot pending mounts .is-loading and hides legacy PNG');

			// Phase 2: no_data -> .is-empty Aurora card + warmup timer scheduled (NOT .is-legacy)
			img.__auRrdData = { error: 'no_data' };
			runEnhance();
			card = tabPanel.querySelector('.au-stat-card');
			const activeTimersAfterNoData = scheduledTimers.filter(t => !clearedTimers.has(t.id));
			assert(card && card.classList.contains('is-empty') && !card.classList.contains('is-legacy') && img.hidden === true && img.isConnected && viewNode.getAttribute('data-au-stat-cols') === '2' && activeTimersAfterNoData.length === 1 && card.querySelector('.au-stat-empty-body')?.innerHTML.includes('au-stat-empty-overlay') && card.querySelector('.au-stat-empty-retry'), 'Bridge { error: "no_data" } mounts .au-stat-card.is-empty instead of legacy PNG and schedules bounded warmup retry');

			// Manual refresh click on empty card dispatches aurora:rrd-refresh + resize and marks is-refreshing
			card.querySelector('.au-stat-empty-retry').click();
			assert(card.classList.contains('is-refreshing') && dispatchedEvents.includes('aurora:rrd-refresh') && dispatchedEvents.includes('resize'), 'Empty card refresh button dispatches Aurora & native LuCI refresh events cleanly');

			// Phase 3: pending again during empty -> preserves .is-empty + .is-refreshing without flashing .is-loading/.is-legacy
			img.__auRrdData = { error: 'pending' };
			runEnhance();
			assert(card.classList.contains('is-empty') && card.classList.contains('is-refreshing') && !card.classList.contains('is-loading') && !card.classList.contains('is-legacy'), 'Pending while empty keeps .is-empty with .is-refreshing instead of flashing skeleton or PNG');

			// Phase 4: first real datapoints arrive -> upgrades cleanly to vector chart & cancels warmup timer
			img.__auRrdData = { title: 'Router: Processor usage on core #0', plugin: 'cpu', unit: '%', stacked: true, timestamps: [1700000000, 1700000060], series: [{ name: 'User', values: [4.5, 6.2] }] };
			runEnhance();
			const wBeforeResize = card.__auRenderedW;
			assert(!card.classList.contains('is-empty') && !card.classList.contains('is-refreshing') && !card.classList.contains('is-legacy') && card.querySelector('.au-stat-plot') && scheduledTimers.filter(t => t.ms >= 10000).every(t => clearedTimers.has(t.id)), 'Real datapoints upgrade .is-empty directly to vector chart and cancel warmup timer');

			// Phase 5: pending refresh + container resize updates SVG rendered width immediately
			card.clientWidth = 360;
			img.__auRrdData = { error: 'pending' };
			runEnhance();
			assert(card.classList.contains('is-refreshing') && card.__auRenderedW !== wBeforeResize && card.__auRenderedW < wBeforeResize, 'Resize during pending refresh re-renders existing vector chart to current width (P3)');

			// Phase 6: unsupported_stack continues falling back to .is-legacy & reveals original IMG
			img.__auRrdData = { error: 'unsupported_stack' };
			runEnhance();
			assert(card.classList.contains('is-legacy') && !card.classList.contains('is-empty') && img.hidden === false && img.parentNode === card.querySelector('.au-stat-img-clip'), 'Non-empty error { error: "unsupported_stack" } continues falling back to .is-legacy PNG');
		}

		// polishSystemCard 3/2/1-col responsive row ordering regression (live transitions)
		const sysSrc = ovJs.slice(ovJs.indexOf('var SYS_ROWS ='), ovJs.indexOf('function polishOverview()'));
		let mq3 = false, mq2 = false;
		function mkSysEl(tag, cls) {
			const attrs = {};
			const props = {};
			const el = {
				tagName: tag.toUpperCase(),
				children: [],
				parentNode: null,
				attrs,
				clientWidth: 0,
				classList: { contains: c => cls === c },
				style: {
					getPropertyValue: k => props[k] || '',
					setProperty: (k, v) => { props[k] = String(v); },
					removeProperty: k => { delete props[k]; }
				},
				getAttribute: k => Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null,
				hasAttribute: k => Object.prototype.hasOwnProperty.call(attrs, k),
				setAttribute: (k, v) => { attrs[k] = String(v); },
				removeAttribute: k => { delete attrs[k]; },
				querySelector: sel => sel === ':scope > tbody' ? null : (sel.includes('.table') ? el : null),
				insertBefore: (node, ref) => {
					const oldIdx = el.children.indexOf(node);
					if (oldIdx >= 0) el.children.splice(oldIdx, 1);
					const refIdx = ref ? el.children.indexOf(ref) : -1;
					if (refIdx >= 0) el.children.splice(refIdx, 0, node);
					else el.children.push(node);
					node.parentNode = el;
					return node;
				}
			};
			return el;
		}
		const tblEl = mkSysEl('table', 'table');
		for (const label of ['主机名', '型号', '架构', '目标平台', '内核版本', '固件版本', '本地时间', '已稳定运行', '温度', 'CPU 使用率 (%)', '平均负载', '编译作者']) {
			const tr = mkSysEl('div', 'tr');
			const tdK = mkSysEl('div', 'td'); tdK.textContent = label;
			const tdV = mkSysEl('div', 'td'); tdV.textContent = 'val';
			tr.children.push(tdK, tdV);
			tblEl.children.push(tr);
		}
		const secEl = { querySelector: sel => sel.includes('table') ? tblEl : null };
		const sysCtx = vm.createContext({
			sa: (el, k, v) => { el.setAttribute(k, v); },
			window: {
				matchMedia: q => ({ matches: q.includes('1400') ? mq3 : (q.includes('1024') ? mq2 : false) })
			},
			getComputedStyle: () => ({}),
			fitFirmwareRow: () => {}
		});
		vm.runInContext(sysSrc + '; this.__polishSys = polishSystemCard;', sysCtx);
		const keysOf = () => tblEl.children.map(r => r.getAttribute('data-au-sys-row'));
		const lastMarks = () => tblEl.children.map(r => r.hasAttribute('data-au-sys-last') ? 1 : 0);

		mq3 = true; mq2 = true;
		sysCtx.__polishSys(secEl);
		assert(JSON.stringify(keysOf()) === JSON.stringify(['hostname', 'model', 'arch', 'target', 'firmware', 'kernel', 'time', 'uptime', 'cpu', 'load', 'temp', 'author']) && tblEl.style.getPropertyValue('--au-sys-rows') === '4' && JSON.stringify(lastMarks()) === JSON.stringify([0,0,0,1,0,0,0,1,0,0,0,1]), 'polishSystemCard 3-col ultrawide sets 1,2,3,4 | 6,5,7,8 | 10,11,9,99 and --au-sys-rows=4');

		mq3 = false; mq2 = true;
		sysCtx.__polishSys(secEl);
		assert(JSON.stringify(keysOf()) === JSON.stringify(['hostname', 'model', 'arch', 'target', 'firmware', 'kernel', 'cpu', 'load', 'temp', 'uptime', 'time', 'author']) && tblEl.style.getPropertyValue('--au-sys-rows') === '6' && JSON.stringify(lastMarks()) === JSON.stringify([0,0,0,0,0,1,0,0,0,0,0,1]), 'polishSystemCard 2-col desktop sets 1,2,3,4,6,5 | 10,11,9,8,7,99 and --au-sys-rows=6');

		mq3 = false; mq2 = false;
		sysCtx.__polishSys(secEl);
		assert(JSON.stringify(keysOf()) === JSON.stringify(['hostname', 'model', 'arch', 'target', 'firmware', 'kernel', 'cpu', 'load', 'temp', 'uptime', 'time', 'author']) && tblEl.style.getPropertyValue('--au-sys-rows') === '' && JSON.stringify(lastMarks()) === JSON.stringify([0,0,0,0,0,0,0,0,0,0,0,1]), 'polishSystemCard 1-col mobile sets 1,2,3,4,6,5,10,11,9,8,7,99 and clears --au-sys-rows');

		mq3 = true; mq2 = true;
		sysCtx.__polishSys(secEl);
		assert(JSON.stringify(keysOf()) === JSON.stringify(['hostname', 'model', 'arch', 'target', 'firmware', 'kernel', 'time', 'uptime', 'cpu', 'load', 'temp', 'author']), 'polishSystemCard transitions cleanly back from 1-col to 3-col');

		// Optical/PON generic identity, ranking & VLAN split regression (Layer 1 open hardware)
		const enhOptSrc = enhJs.slice(0, enhJs.indexOf('function iconKindFromSrc')) + '\n' + enhJs.slice(enhJs.indexOf('function formatDeviceHtml'), enhJs.indexOf('function bindCopyAction'));
		const optCtx = vm.createContext({
			document: { documentElement: { getAttribute: () => 'zh-cn' }, body: { textContent: '' } },
			window: {},
			pgMkEl: (t, c, x) => ({ tagName: t.toUpperCase(), className: c || '', textContent: x || '' })
		});
		vm.runInContext(enhOptSrc + '; this.__resolve = resolveNetIdentity; this.__rank = netOrderRank; this.__fmt = formatDeviceHtml;', optCtx);
		assert(
			['pon0', 'pon0.41', 'gpon0', 'xgs-pon', 'epon0', 'bosa0', '光口', '光纤', '光模块'].every(k => {
				const r = optCtx.__resolve(k);
				return r.tone === 'cyan' && r.tag === 'PON' && r.icon === 'optical';
			}) && ['sfp0', 'sfp1.100', 'qsfp0'].every(k => {
				const r = optCtx.__resolve(k);
				return r.tone === 'cyan' && r.tag === 'SFP' && r.icon === 'optical';
			}),
			'resolveNetIdentity classifies generic optical/PON/BOSA/SFP/光口/光纤/光模块 interfaces and VLAN children cleanly'
		);
		const rWan = optCtx.__rank('wan', 'pppoe-wan', false);
		const rPon = optCtx.__rank('', 'pon0.41', false);
		const rSfp = optCtx.__rank('', 'sfp0', false);
		const rLan = optCtx.__rank('lan', 'lan1', false);
		assert(rWan < rPon && rPon < rLan && rWan < rSfp && rSfp < rLan, `netOrderRank places optical uplinks between WAN and LAN (wan=${rWan}, pon=${rPon}, sfp=${rSfp}, lan=${rLan})`);
		assert(optCtx.__fmt('pon0.41') === '<span>pon0</span><span class="au-vlan-tag">VLAN 41</span>', 'formatDeviceHtml splits pon0.41 into pon0 + VLAN 41 badge');

		// aurora-overview.js optical section match + pure-wired device (no wireless/storage, 0 clients)
		const secSrc = ovJs.slice(ovJs.indexOf('var SECTION_ICONS ='), ovJs.indexOf('function parsePct'));
		const secCtx = vm.createContext({});
		vm.runInContext(secSrc + '; this.__match = matchSectionMeta;', secCtx);
		assert(
			['PON', 'GPON', 'EPON', 'XGS-PON', 'BOSA', 'Optical', 'SFP', '光口', '光纤', '光模块'].every(t => secCtx.__match(t).key === 'optical'),
			'Overview SECTION_ICONS matches generic optical/PON/BOSA headings'
		);

		const wiredDoc = {
			documentElement: { lang: 'zh-CN', getAttribute: k => (k === 'lang' ? 'zh-CN' : null) },
			body: { textContent: '系统', getAttribute: () => 'admin-status-overview' },
			getElementById: () => null,
			querySelector: () => null,
			createElement: tag => mkWiredEl(tag),
			createTextNode: txt => mkWiredEl('#text', '', txt)
		};
		const mkWiredEl = (tag, cls, txt) => {
			const attrs = {};
			const clsSet = new Set(String(cls || '').split(/\s+/).filter(Boolean));
			const el = {
				tagName: tag.toUpperCase(),
				children: [],
				childNodes: [],
				parentNode: null,
				attrs,
				style: {},
				classList: {
					add: (...xs) => xs.forEach(x => clsSet.add(x)),
					remove: (...xs) => xs.forEach(x => clsSet.delete(x)),
					contains: x => clsSet.has(x),
					toggle: (x, f) => (f == null ? (clsSet.has(x) ? clsSet.delete(x) : clsSet.add(x)) : (f ? clsSet.add(x) : clsSet.delete(x)))
				},
				appendChild: c => { if (c && typeof c === 'object') { c.parentNode = el; el.children.push(c); el.childNodes.push(c); } return c; },
				insertBefore: (c, ref) => {
					const i = ref ? el.children.indexOf(ref) : -1;
					if (i >= 0) { el.children.splice(i, 0, c); el.childNodes.splice(i, 0, c); }
					else { el.children.push(c); el.childNodes.push(c); }
					if (c && typeof c === 'object') c.parentNode = el;
					return c;
				},
				setAttribute: (k, v) => { attrs[k] = String(v); },
				getAttribute: k => Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null,
				hasAttribute: k => Object.prototype.hasOwnProperty.call(attrs, k),
				removeAttribute: k => { delete attrs[k]; },
				remove: () => {},
				querySelectorAll: sel => {
					const out = [];
					const match = n => sel.split(',').some(p => {
						p = p.trim().replace(/^:scope\s*>\s*/, '');
						if (p === '.td' || p === 'td') return n.classList.contains('td');
						if (p === '.au-port-up') return n.classList.contains('au-port-up');
						if (p === '.au-port-grid > .ifacebox') return n.classList.contains('ifacebox') && n.parentNode?.classList.contains('au-port-grid');
						if (p === '.au-bento-card') return n.classList.contains('au-bento-card');
						if (p === '.au-bento-segs') return n.classList.contains('au-bento-segs');
						if (p === 'h2') return n.tagName === 'H2';
						if (p.startsWith('.')) return n.classList.contains(p.slice(1).split(/[\s:[]/)[0]);
						return false;
					});
					const walkAll = cur => { for (const ch of cur.children) { if (match(ch)) out.push(ch); walkAll(ch); } };
					walkAll(el);
					return out;
				},
				querySelector: sel => el.querySelectorAll(sel)[0] || null
			};
			let t = txt == null ? '' : String(txt), ih = '';
			Object.defineProperties(el, {
				className: {
					get: () => Array.from(clsSet).join(' '),
					set: v => { clsSet.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(x => clsSet.add(x)); }
				},
				textContent: { get: () => (el.children.length ? el.children.map(c => c.textContent).join('') : t), set: v => { t = String(v ?? ''); el.children = []; el.childNodes = []; } },
				innerHTML: { get: () => ih, set: v => { ih = String(v ?? ''); el.children = []; el.childNodes = []; } },
				nextSibling: { get: () => (el.parentNode ? el.parentNode.children[el.parentNode.children.indexOf(el) + 1] || null : null) },
				nextElementSibling: { get: () => el.nextSibling }
			});
			return el;
		};
		const wiredCtx = vm.createContext({
			document: wiredDoc,
			window: { __auroraNet: { cleanUnits: s => s, icons: { optical: '<circle cx="12" cy="12" r="3"/>', lan: '<path/>' } } },
			mk: mkWiredEl,
			_: t => t
		});
		const wiredSrc = ovJs.slice(ovJs.indexOf('function parsePct'), ovJs.indexOf('function extractPortNetworks')) + '\n'
			+ ovJs.slice(ovJs.indexOf('function ovSvg'), ovJs.indexOf('function enhanceOverviewIdentities'));
		vm.runInContext(wiredSrc + '; this.__hero = updateHeroBento; this.__ovHead = syncOvMirroredHead;', wiredCtx);
		const wiredView = mkWiredEl('div', '');
		const h2El = mkWiredEl('h2', '', '状态');
		const sysSec = mkWiredEl('div', 'cbi-section');
		for (const [k, v] of [['型号', 'Open Wired Gateway'], ['架构', 'ARMv8'], ['内核', '6.12.0'], ['CPU 使用率', '2%'], ['平均负载', '0.02, 0.01, 0.00']]) {
			const r = mkWiredEl('div', 'tr');
			r.appendChild(mkWiredEl('div', 'td', k));
			r.appendChild(mkWiredEl('div', 'td', v));
			sysSec.appendChild(r);
		}
		const memSec = mkWiredEl('div', 'cbi-section');
		const mr = mkWiredEl('div', 'tr');
		mr.appendChild(mkWiredEl('div', 'td', '已使用'));
		mr.appendChild(mkWiredEl('div', 'td', '128.00 MiB / 512.00 MiB (25%)'));
		memSec.appendChild(mr);
		const netSec = mkWiredEl('div', 'cbi-section');
		const cr = mkWiredEl('div', 'tr');
		cr.appendChild(mkWiredEl('div', 'td', '活动连接'));
		cr.appendChild(mkWiredEl('div', 'td', '12 / 65536 (0%)'));
		netSec.appendChild(cr);
		const portGrid = mkWiredEl('div', 'au-port-grid');
		const upBox = mkWiredEl('div', 'ifacebox au-port-up');
		const downBox = mkWiredEl('div', 'ifacebox');
		portGrid.appendChild(upBox);
		portGrid.appendChild(downBox);
		wiredView.appendChild(h2El);
		wiredView.appendChild(sysSec);
		wiredView.appendChild(memSec);
		wiredView.appendChild(netSec);
		wiredView.appendChild(portGrid);
		wiredCtx.__hero(wiredView, { system: sysSec, memory: memSec, network: netSec }, { bandCnt: { '2.4G': 0, '5G': 0, '6G': 0, 'Wi-Fi': 0 }, wifiSta: 0, dhcpRows: 0 });
		const nb = mkWiredEl('div', 'ifacebox'), nh = mkWiredEl('div', 'ifacebox-head');
		nh.appendChild(mkWiredEl('strong', '', 'IPv4'));
		nb.appendChild(nh);
		wiredCtx.__ovHead(nb, nh, { ifaceName: 'wan', ifaceIcon: 'wan', devName: 'pon0.41', devIcon: 'optical' });
		const devPillKids = nh.querySelector('.au-ov-mirror-dev')?.children || [];
		assert(
			wiredView.querySelectorAll('.au-bento-card').length === 4 &&
			wiredView.querySelectorAll('.au-bento-segs').length === 0 &&
			devPillKids.some(k => k.classList.contains('au-vlan-tag') && k.textContent === 'VLAN 41'),
			'Pure-wired optical Overview renders 4 Bento cards without empty segments and splits pon0.41 VLAN tag'
		);

		// aurora-network.js bridge optical member icon & aurora:net-ready deferred icon refresh regression
		const netJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-network.js'), 'utf8');
		const netSrc = netJs.slice(netJs.indexOf('function pg()'), netJs.indexOf('function enhanceDnsWorkbench('));
		const mkNetEl = (tag, cls, txt, extraAttrs) => {
			const attrs = Object.assign({}, extraAttrs || {});
			const clsSet = new Set(String(cls || '').split(/\s+/).filter(Boolean));
			let rawHtml = '';
			let rawTxt = txt == null ? '' : String(txt);
			const el = {
				tagName: tag.toUpperCase(),
				children: [],
				parentNode: null,
				nodeValue: tag === '#text' ? rawTxt : undefined,
				classList: {
					add: (...xs) => xs.forEach(x => clsSet.add(x)),
					remove: (...xs) => xs.forEach(x => clsSet.delete(x)),
					contains: x => clsSet.has(x)
				},
				appendChild: c => { if (c && typeof c === 'object') { c.parentNode = el; el.children.push(c); } return c; },
				insertBefore: (c, ref) => {
					const i = ref ? el.children.indexOf(ref) : -1;
					if (i >= 0) el.children.splice(i, 0, c); else el.children.push(c);
					if (c && typeof c === 'object') c.parentNode = el;
					return c;
				},
				setAttribute: (k, v) => { attrs[k] = String(v); },
				getAttribute: k => Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null,
				hasAttribute: k => Object.prototype.hasOwnProperty.call(attrs, k),
				removeAttribute: k => { delete attrs[k]; },
				closest: sel => {
					let cur = el;
					while (cur) {
						if (sel.startsWith('.') && cur.classList.contains(sel.slice(1))) return cur;
						cur = cur.parentNode;
					}
					return null;
				},
				querySelectorAll: sel => {
					const out = [];
					const match = n => sel.split(',').some(p => {
						p = p.trim();
						if (p === '#cbi-network-interface .tr.cbi-section-table-row') return n.classList.contains('cbi-section-table-row');
						if (p === ':scope > .td:nth-child(2)') return n.parentNode === el && n.classList.contains('td') && el.children.filter(c => c.classList.contains('td')).indexOf(n) === 1;
						if (p === ':scope > .td:first-child') return n.parentNode === el && n.classList.contains('td') && el.children.filter(c => c.classList.contains('td')).indexOf(n) === 0;
						if (p.startsWith(':scope > .')) return n.parentNode === el && n.classList.contains(p.slice(10));
						const imgM = p.match(/^img\[src\*="([^"]+)"\]$/);
						if (imgM) return n.tagName === 'IMG' && String(n.getAttribute('src') || '').includes(imgM[1]);
						if (p === 'img' || p === 'strong' || p === 'small') return n.tagName === p.toUpperCase();
						if (p.startsWith('.')) return p.slice(1).split('.').every(c => n.classList.contains(c));
						return false;
					});
					const walkAll = cur => { for (const ch of cur.children) { if (match(ch)) out.push(ch); walkAll(ch); } };
					walkAll(el);
					return out;
				},
				querySelector: sel => el.querySelectorAll(sel)[0] || null
			};
			Object.defineProperties(el, {
				firstChild: { get: () => el.children[0] || null },
				nextSibling: { get: () => (el.parentNode ? el.parentNode.children[el.parentNode.children.indexOf(el) + 1] || null : null) },
				className: { get: () => Array.from(clsSet).join(' '), set: v => { clsSet.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(x => clsSet.add(x)); } },
				textContent: { get: () => (el.children.length ? el.children.map(c => c.textContent).join('') : rawTxt), set: v => { rawTxt = String(v ?? ''); rawHtml = ''; el.children = []; } },
				innerHTML: { get: () => rawHtml, set: v => { rawHtml = String(v ?? ''); rawTxt = ''; el.children = []; } }
			});
			return el;
		};
		const netWin = {};
		const netCtx = vm.createContext({
			document: { createElement: t => mkNetEl(t), querySelectorAll: () => [], querySelector: () => null },
			window: netWin
		});
		vm.runInContext(netSrc + '; this.__iface = enhanceInterfacesUI;', netCtx);
		const brScope = mkNetEl('div', '');
		const brRow = mkNetEl('div', 'tr cbi-section-table-row');
		const td1 = mkNetEl('div', 'td');
		const td2 = mkNetEl('div', 'td', '已连接');
		const box = mkNetEl('div', 'ifacebox');
		const head = mkNetEl('div', 'ifacebox-head', 'LAN');
		const body = mkNetEl('div', 'ifacebox-body');
		body.appendChild(mkNetEl('small', '', 'br-lan'));
		body.appendChild(mkNetEl('img', '', '', { src: '/icons/bridge.png', title: 'Bridge' }));
		for (const [imgSrc, imgTitle] of [
			['/icons/ethernet.png', 'Ethernet Switch (lan1)'],
			['/icons/ethernet.png', 'Optical (pon0)'],
			['/icons/wifi.png', 'Wireless Network (rax0)']
		]) {
			const wrap = mkNetEl('span', 'cbi-tooltip-container');
			wrap.appendChild(mkNetEl('img', '', '', { src: imgSrc, title: imgTitle }));
			body.appendChild(wrap);
		}
		box.appendChild(head);
		box.appendChild(body);
		td1.appendChild(box);
		brRow.appendChild(td1);
		brRow.appendChild(td2);
		brScope.appendChild(brRow);
		netCtx.__iface(brScope);
		const earlyPill = box.querySelector('.au-iface-dev-pill');
		assert(earlyPill && earlyPill.getAttribute('data-au-ico-fb') === '1', 'aurora-network defers final icon badge until __auroraNet icons are ready');
		netWin.__auroraNet = {
			resolve: optCtx.__resolve,
			isOptical: s => /(?:^|[^a-z0-9])(?:x?g?s?-?pon|epon|sfp|fiber|optical)\d*\b|光口|光纤|光模块/i.test(String(s || '')),
			icons: { bridge: '<BRIDGE_ICON/>', optical: '<OPTICAL_ICON/>', wifi: '<WIFI_ICON/>', lan: '<LAN_ICON/>', subnet: '<SUBNET_ICON/>', other: '<OTHER_ICON/>' },
			ownText: n => n.textContent || ''
		};
		netCtx.__iface(brScope);
		const stripPorts = td1.querySelectorAll('.au-bridge-port');
		assert(
			earlyPill.getAttribute('data-au-ico-fb') === null &&
			earlyPill.innerHTML.includes('<BRIDGE_ICON/>') &&
			stripPorts.length === 3 &&
			stripPorts[0].innerHTML.includes('<LAN_ICON/>') &&
			stripPorts[1].innerHTML.includes('<OPTICAL_ICON/>') &&
			stripPorts[2].innerHTML.includes('<WIFI_ICON/>'),
			'aurora-network upgrades deferred devPill & renders optical/wifi/lan icons for bridge members cleanly'
		);
	}
}

// 8c. Zero private/single-firmware plugin hardcoding across all theme CSS & JS
for (const rel of [
	'htdocs/luci-static/aurora/css/cascade.css',
	'htdocs/luci-static/aurora/css/pages/overview.css',
	'htdocs/luci-static/aurora/css/pages/graphs.css',
	'htdocs/luci-static/aurora/css/pages/status.css',
	'htdocs/luci-static/aurora/css/pages/network.css',
	'htdocs/luci-static/aurora/css/pages/system.css',
	'htdocs/luci-static/aurora/css/pages/services.css',
	'htdocs/luci-static/resources/menu-aurora.js',
	'htdocs/luci-static/resources/aurora-enhance.js',
	'htdocs/luci-static/resources/aurora-overview.js',
	'htdocs/luci-static/resources/aurora-graphs.js',
	'htdocs/luci-static/resources/aurora-network.js',
	'htdocs/luci-static/resources/aurora-status.js',
	'htdocs/luci-static/resources/aurora-system.js',
	'htdocs/luci-static/resources/aurora-services.js',
	'htdocs/luci-static/resources/aurora-sshkeys.js',
	'htdocs/luci-static/resources/view/aurora-config.js',
	'htdocs/luci-static/resources/aurora/ui-kit.js',
	'htdocs/luci-static/resources/aurora/ui-kit.css'
]) {
	const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
	assert(!/redmi|ax6000|xiaomi|huawei|zte|airoha|mt7986|an7581|immortalwrt|openclash|filetransfer/i.test(src), `Theme/UI-Kit is hardware & private-plugin agnostic: ${rel}`);
}

// 8d. aurora/ui-kit Tier-1 composable primitives & Tier-2 backward-compatible APIs (v3)
const uikitText = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora/ui-kit.js'), 'utf8');
assert(/\bapiVersion\s*:\s*3\b/.test(uikitText), 'aurora/ui-kit declares apiVersion: 3');
for (const api of [
	'apiVersion',
	'createCard',
	'createStatusPill',
	'createMetricGrid',
	'createKeyValueList',
	'createActionBar',
	'createDisclosure',
	'createMasterDetail',
	'createEmptyState',
	'createHelpBadge',
	'createInlineAction',
	'createInlineActions',
	'createNotice',
	'createSplitGrid',
	'createFormField',
	'createInlineInputRow',
	'createSearchSelect',
	'createStatusBar',
	'createTagList',
	'showToast',
	'renderStatusHero',
	'renderStepWorkflow',
	'renderQrGallery',
	'openQrModal',
	'createTagFilterOption'
]) {
	assert(new RegExp(`\\b${api}\\s*:`).test(uikitText), `aurora/ui-kit exports API: ${api}`);
}
const uikitCssText = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora/ui-kit.css'), 'utf8');
const cascTextForSeam = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/aurora/css/cascade.css'), 'utf8');
const enhTextForSeam = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-enhance.js'), 'utf8');
for (const [label, needle] of [
	['TagFilterOption preserves unknown keys & regex spaces', 'preserveUnknown'],
	['TagFilterOption exposes pending entry & focus helpers', 'getPendingEntries'],
	['TagFilterOption focusBucket helper', 'focusBucket'],
	['TagFilterOption updates chips in-place and restores delete focus continuity', 'colDelBtns'],
	['StepWorkflow supports grouped timeline & diagnostics', '.au-wf-group'],
	['StepWorkflow detail diagnostic styling', '.au-wf-diag'],
	['UI-Kit v3 QR modal centering & dark-safe pad contract', '.au-qr-pad'],
	['UI-Kit v3 inline actions contract', '.au-inline-acts'],
	['UI-Kit v3 searchable select contract', '.au-sselect'],
	['UI-Kit v3 status bar & tag list contract', '.au-sbar'],
	['UI-Kit v3 responsive data table & form contract', '.au-data-table'],
	['UI-Kit v3 modal bottom action-bar separator fallback', ':where(#modal_overlay) > .modal .au-action-bar:last-child']
]) {
	assert(uikitText.includes(needle) || uikitCssText.includes(needle), `aurora/ui-kit contract: ${label}`);
}
assert(enhTextForSeam.includes("modal.classList.contains('au-qr-modal')"), 'aurora-enhance.js delegates .au-qr-modal directly to UI-Kit');
assert(pageCssMap.status.includes('repeat(auto-fit, minmax(min(100%, 14rem), 1fr))') && pageCssMap.status.includes('[data-page="admin-status-processes"] .cbi-section > p:has(> button, > .btn)') && pageCssMap.graphs.includes('[data-page="admin-status-channel_analysis"] .cbi-section > p:has(> button, > .btn)'), 'Split CSS absorbs native log filter grid, processes header bar, and channel analysis header bar seams');
assert(!/\.au-page\s*\{[^}]*max-width:\s*1200px/.test(uikitCssText) && uikitCssText.includes(':is(.au-card-body, .au-disc-body) >') && uikitCssText.includes('.au-card-body.collapsed') && uikitCssText.includes('.au-inline-act > :not(.au-inline-act-main):not([data-au-punct]) + .au-inline-act-main') && uikitText.includes('markPunctAffix') && uikitCssText.includes('.au-hero .au-action-bar.au-hero-actions') && uikitCssText.includes('.au-data-table .tr:not(.placeholder) > :is(.th, .td).right') && uikitCssText.includes('.au-data-table .td[data-title]:not([data-title=""])'), 'UI-Kit v3 .au-page tracks theme Safe-Zone, .au-data-table enforces column alignment and labeled-only mobile grid, .au-card-body/.au-disc-body/.au-inline-act enforce spacing, and mobile <=600px unclips KPI titles');

// 8e. Runtime VM regression: native LuCI ui.showModal variadic classes & openQrModal clipboard lifecycle guard
{
	function runQrClipboardScenario(mode, opts = {}) {
		const copies = [];
		const textareasCreated = [];
		const showModalClassBatches = [];
		let pendingResolve, pendingReject;
		const pendingPromise = new Promise((res, rej) => { pendingResolve = res; pendingReject = rej; });
		let document;
		function descendants(n) { return n && typeof n === 'object' ? [n].concat(...n.children.map(descendants)) : []; }
		function E(tag, attrs, children) {
			attrs = attrs || {};
			const node = { tag, nodeName: tag, attrs: { ...attrs }, children: [], parentNode: null, style: {}, events: {}, value: attrs.value || '', disabled: attrs.disabled != null, hidden: attrs.hidden != null };
			if (tag === 'textarea') textareasCreated.push(node);
			let classes = String(attrs.class || '').split(/\s+/).filter(Boolean);
			node.classList = {
				add(...names) {
					for (const n of names) {
						const s = String(n);
						if (!s || /\s/.test(s)) throw new Error("InvalidCharacterError: The token provided ('" + s + "') contains HTML space characters");
						if (!classes.includes(s)) classes.push(s);
					}
				},
				remove(...names) { classes = classes.filter(n => !names.includes(n)); },
				contains: n => classes.includes(n),
				toggle: (n, force) => { const y = force == null ? !classes.includes(n) : force; node.classList[y ? 'add' : 'remove'](n); return y; }
			};
			node.appendChild = c => { if (c && typeof c === 'object') { if (c.parentNode) c.remove(); c.parentNode = node; } node.children.push(c); return c; };
			node.removeChild = c => { const i = node.children.indexOf(c); if (i >= 0) node.children.splice(i, 1); if (c && typeof c === 'object') c.parentNode = null; return c; };
			node.remove = () => { if (node.parentNode) node.parentNode.removeChild(node); };
			node.replaceChildren = (...args) => { node.children.slice().forEach(node.removeChild); args.forEach(node.appendChild); };
			node.contains = t => descendants(node).includes(t);
			node.setAttribute = (k, v) => { node.attrs[k] = String(v); if (k === 'class') node.className = v; };
			node.getAttribute = k => Object.prototype.hasOwnProperty.call(node.attrs, k) ? node.attrs[k] : null;
			node.addEventListener = (k, fn) => { (node.events[k] || (node.events[k] = [])).push(fn); };
			node.trigger = (k, extra) => {
				const ev = { target: node, currentTarget: node, preventDefault() {}, ...extra };
				if (k === 'click' && node.disabled) return;
				for (const fn of (node.events[k] || [])) fn(ev);
			};
			node.click = () => node.trigger('click');
			node.focus = () => { document.activeElement = node; };
			node.select = () => {};
			node.setSelectionRange = () => {};
			node.matches = sel => sel.split(',').some(p => {
				p = p.trim();
				if (p.startsWith('.')) return p.slice(1).split('.').every(c => node.classList.contains(c));
				return p === tag;
			});
			node.querySelectorAll = sel => descendants(node).slice(1).filter(c => c.matches(sel));
			node.querySelector = sel => node.querySelectorAll(sel)[0] || null;
			Object.defineProperties(node, {
				textContent: { get: () => node.children.map(c => typeof c === 'object' ? c.textContent : String(c)).join(''), set: v => node.replaceChildren(String(v)) },
				className: { get: () => classes.join(' '), set: v => { classes = String(v).split(/\s+/).filter(Boolean); } }
			});
			(Array.isArray(children) ? children : children == null ? [] : [children]).forEach(node.appendChild);
			for (const k of Object.keys(attrs)) if (typeof attrs[k] === 'function') node.addEventListener(k, attrs[k]);
			return node;
		}
		document = {
			documentElement: E('html'),
			head: E('head'),
			body: E('body'),
			activeElement: null,
			createTextNode: t => E('#text', {}, [String(t)]),
			createElement: tag => E(tag),
			createElementNS: (_ns, tag) => E(tag),
			execCommand: cmd => { copies.push(cmd); return mode !== 'copy-fail'; }
		};
		document.documentElement.appendChild(document.head);
		document.documentElement.appendChild(document.body);
		const dialog = E('div', { role: 'dialog' });
		document.body.appendChild(dialog);
		const ui = {
			showModal: (t, b, ...classes) => {
				showModalClassBatches.push(classes);
				dialog.className = 'modal';
				if (classes.length) dialog.classList.add(...classes);
				dialog.replaceChildren(E('h4', {}, t), ...b);
				document.body.classList.add('modal-overlay-active');
				return dialog;
			},
			hideModal: () => { document.body.classList.remove('modal-overlay-active'); }
		};
		const ctx = vm.createContext({
			E, document, ui,
			dom: { elem: n => !!n && typeof n.tag === 'string', bindClassInstance() {} },
			baseclass: { extend: v => v },
			L: { resource: n => '/luci-static/resources/' + n },
			_: t => t,
			window: { isSecureContext: true },
			navigator: { clipboard: { writeText: () => (mode === 'resolve' ? Promise.resolve() : pendingPromise) } },
			setTimeout, console
		});
		const kit = vm.runInContext('(function(){\n' + uikitText + '\n})()', ctx);
		const trigger = E('button');
		document.body.appendChild(trigger);
		const ctrl = kit.openQrModal({
			trigger,
			className: opts.className,
			items: [{ title: 'QR', text: 'https://example.invalid/token' }]
		});
		const cpBtn = ctrl.dialog.querySelector('.au-qr-copy');
		const closeBtn = ctrl.dialog.querySelector('.au-qr-foot').querySelector('button');
		cpBtn.click();
		if (mode === 'closed') closeBtn.click();
		else if (mode === 'replaced') ui.showModal('Replacement', [], 'other');
		const focusBeforeSettling = document.activeElement;
		return Promise.resolve().then(async () => {
			if (mode === 'reject-open' || mode === 'copy-fail' || mode === 'closed' || mode === 'replaced') pendingReject(new Error('denied'));
			else if (mode === 'resolve') pendingResolve();
			await new Promise(r => setImmediate(r));
			await new Promise(r => setImmediate(r));
			return {
				passedClasses: showModalClassBatches[0],
				appliedClasses: ctrl.dialog.className.split(/\s+/),
				execCount: copies.length,
				textareas: textareasCreated.length,
				leftoverTextareas: ctrl.dialog.querySelectorAll('textarea').length,
				focusMoved: document.activeElement !== focusBeforeSettling,
				resText: ctrl.dialog.querySelector('.au-qr-copy-res')?.textContent || ''
			};
		});
	}
	const rResolve = await runQrClipboardScenario('resolve');
	assert(JSON.stringify(rResolve.passedClasses) === JSON.stringify(['au-ui-kit', 'au-qr-modal']) && rResolve.execCount === 0 && rResolve.resText === 'Copied', 'UI-Kit openQrModal passes separate class tokens to variadic ui.showModal and resolves clipboard');
	const rMultiClass = await runQrClipboardScenario('resolve', { className: '  au-qr-wide   au-qr-custom  ' });
	assert(JSON.stringify(rMultiClass.passedClasses) === JSON.stringify(['au-ui-kit', 'au-qr-modal', 'au-qr-wide', 'au-qr-custom']) && ['au-ui-kit', 'au-qr-modal', 'au-qr-wide', 'au-qr-custom'].every(c => rMultiClass.appliedClasses.includes(c)), 'UI-Kit openQrModal splits multi-token opts.className for native DOMTokenList');
	const rRejectOpen = await runQrClipboardScenario('reject-open');
	assert(rRejectOpen.execCount === 1 && rRejectOpen.resText === 'Copied' && rRejectOpen.leftoverTextareas === 0, 'UI-Kit openQrModal falls back cleanly while modal stays open');
	const rCopyFail = await runQrClipboardScenario('copy-fail');
	assert(rCopyFail.execCount === 1 && rCopyFail.resText === 'Copy failed. Select the text to copy it manually.' && rCopyFail.leftoverTextareas === 0, 'UI-Kit openQrModal surfaces copy failure message and removes temporary textarea');
	const rClosed = await runQrClipboardScenario('closed');
	assert(rClosed.execCount === 0 && rClosed.textareas === 0 && rClosed.focusMoved === false, 'UI-Kit openQrModal suppresses fallbackCopy DOM & focus side-effects after modal closes');
	const rReplaced = await runQrClipboardScenario('replaced');
	assert(rReplaced.execCount === 0 && rReplaced.textareas === 0 && rReplaced.focusMoved === false, 'UI-Kit openQrModal suppresses fallbackCopy DOM & focus side-effects after modal replacement');

	// UI-Kit renderStatusHero opts.extra supports DOM node, string, and node array without TypeError
	const heroDoc = { documentElement: null, head: null, body: null, createTextNode: t => ({ tag: '#text', textContent: String(t) }) };
	function heroE(tag, attrs, children) {
		const node = { tag, attrs: attrs || {}, children: [], textContent: '' };
		node.classList = { add() {}, remove() {}, contains: () => false };
		node.appendChild = c => { if (c && typeof c === 'object') node.children.push(c); return c; };
		Object.defineProperty(node, 'textContent', { get: () => node.children.map(c => c.textContent || '').join('') });
		(Array.isArray(children) ? children : children == null ? [] : [children]).forEach(c => node.appendChild(typeof c === 'object' ? c : heroDoc.createTextNode(c)));
		return node;
	}
	const heroCtx = vm.createContext({
		E: heroE,
		document: heroDoc,
		ui: {},
		dom: { elem: n => !!n && typeof n.tag === 'string', bindClassInstance() {} },
		baseclass: { extend: v => v },
		L: { resource: n => '/luci-static/resources/' + n },
		_: t => t,
		window: {},
		console
	});
	const heroKit = vm.runInContext('(function(){\n' + uikitText + '\n})()', heroCtx);
	const heroDomExtra = heroKit.renderStatusHero({ title: 'Hero', extra: heroE('div', { class: 'au-test-extra' }, 'ok') });
	const heroStrExtra = heroKit.renderStatusHero({ title: 'Hero', extra: 'plain-text' });
	const heroArrExtra = heroKit.renderStatusHero({ title: 'Hero', extra: [heroE('span', {}, 'a'), heroE('span', {}, 'b')] });
	assert(
		heroDomExtra.tag === 'section' &&
		heroDomExtra.children.some(c => c.attrs?.class === 'au-test-extra') &&
		heroStrExtra.children.some(c => c.tag === '#text' && c.textContent === 'plain-text') &&
		heroArrExtra.children.filter(c => c.tag === 'span').length === 2,
		'UI-Kit renderStatusHero appends opts.extra (DOM node, string, array) safely without TypeError'
	);
}

// 8f. Cross-split CSS consolidation, tablet port grid contract & portal popup/flip lifecycle
assert(
	['.au-iface-dev-pill', '.au-vlan-tag', '.au-stat-tip-btn', '.au-stat-kv', '#au-tip-portal', '.au-help-pop.au-pop-active'].every(cls => cascTextForSeam.includes(cls)),
	'cascade.css contains shared cross-route pill, modal stat KV, tooltip portal, and active help-pop rules'
);
assert(
	pageCssMap.overview.includes('2.571rem auto minmax(0, 1fr)') &&
	!pageCssMap.overview.includes('max-width: 9.5rem') &&
	pageCssMap.overview.includes('.au-port-nets.is-multi') &&
	pageCssMap.overview.includes('.au-port-tip-dev'),
	'overview.css unlocks port right-column width, multi-service density, and tooltip sub-device badges'
);
{
	function makePortalDom(triggerBottom) {
		function descendants(n) { return n && typeof n === 'object' ? [n].concat(...n.children.map(descendants)) : []; }
		function E(tag, attrs, children) {
			attrs = attrs || {};
			let classes = String(attrs.class || '').split(/\s+/).filter(Boolean);
			const node = {
				tag, nodeName: tag, attrs: { ...attrs }, children: [], parentNode: null, style: {}, events: {}, hidden: attrs.hidden != null, offsetWidth: 220, offsetHeight: 180, isConnected: true,
				classList: {
					add(...names) { for (const n of names) if (!classes.includes(n)) classes.push(n); },
					remove(...names) { classes = classes.filter(n => !names.includes(n)); },
					contains: n => classes.includes(n)
				},
				appendChild(c) { if (c && typeof c === 'object') { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = node; } node.children.push(c); return c; },
				removeChild(c) { const i = node.children.indexOf(c); if (i >= 0) node.children.splice(i, 1); if (c && typeof c === 'object') c.parentNode = null; return c; },
				setAttribute(k, v) { node.attrs[k] = String(v); if (k === 'class') classes = String(v).split(/\s+/).filter(Boolean); },
				removeAttribute(k) { delete node.attrs[k]; },
				getAttribute: k => Object.prototype.hasOwnProperty.call(node.attrs, k) ? node.attrs[k] : null,
				addEventListener(k, fn) { (node.events[k] || (node.events[k] = [])).push(fn); },
				click() { for (const fn of (node.events.click || [])) fn({ target: node, currentTarget: node, preventDefault() {}, stopPropagation() {} }); },
				focus() {},
				getBoundingClientRect: () => ({ left: 40, right: 120, top: triggerBottom - 28, bottom: triggerBottom, width: 80, height: 28 }),
				closest: () => null,
				matches: sel => sel.split(',').some(p => { p = p.trim(); return p.startsWith('.') ? p.slice(1).split('.').every(c => node.classList.contains(c)) : p === tag; }),
				querySelectorAll: sel => descendants(node).slice(1).filter(c => c.matches(sel)),
				querySelector: sel => node.querySelectorAll(sel)[0] || null
			};
			(Array.isArray(children) ? children : children == null ? [] : [children]).forEach(c => node.appendChild(typeof c === 'object' ? c : E('#text', {}, [])));
			return node;
		}
		const doc = {
			documentElement: E('html', {}, []),
			head: E('head'),
			body: E('body'),
			createTextNode: () => E('#text'),
			addEventListener() {},
			querySelector: () => null,
			querySelectorAll: sel => doc.documentElement.querySelectorAll(sel)
		};
		doc.documentElement.clientWidth = 1024;
		doc.documentElement.clientHeight = 768;
		doc.documentElement.appendChild(doc.head);
		doc.documentElement.appendChild(doc.body);
		return { E, document: doc };
	}
	const { E, document: pDoc } = makePortalDom(720);
	const pCtx = vm.createContext({
		E, document: pDoc, ui: {},
		dom: { elem: n => !!n && typeof n.tag === 'string', bindClassInstance() {} },
		baseclass: { extend: v => v }, L: { resource: n => '/luci-static/resources/' + n }, _: t => t,
		window: { innerWidth: 1024, innerHeight: 768, addEventListener() {} },
		setTimeout, clearTimeout, console
	});
	const pKit = vm.runInContext('(function(){\n' + uikitText + '\n})()', pCtx);
	const helpWrap = pKit.createHelpBadge({ title: 'Help', content: 'Portal body check' });
	const modalCard = E('div', { class: 'modal' }, [helpWrap]);
	pDoc.body.appendChild(modalCard);
	helpWrap.querySelector('.au-help-dot').click();
	const portaledPop = pDoc.body.children.find(c => c.classList && c.classList.contains('au-help-pop'));
	assert(
		!!portaledPop && portaledPop.classList.contains('au-pop-fixed') && portaledPop.classList.contains('au-pop-active') && !modalCard.querySelector('.au-help-pop'),
		'UIKit createHelpBadge portals .au-help-pop to document.body when opened and avoids ancestor transform traps'
	);
	helpWrap.querySelector('.au-help-dot').click();
	assert(
		!pDoc.body.children.some(c => c.classList && c.classList.contains('au-help-pop')) && helpWrap.querySelector('.au-help-pop') === portaledPop,
		'UIKit createHelpBadge restores .au-help-pop cleanly when closed'
	);
	const sel = pKit.createSearchSelect({ items: [{ value: 'a', label: 'Alpha' }], value: 'a' });
	pDoc.body.appendChild(sel);
	sel.open();
	assert(sel.getAttribute('data-au-flip') === 'up', 'UIKit createSearchSelect flips upward near bottom of viewport');
	sel.close();
	assert(sel.getAttribute('data-au-flip') === null, 'UIKit createSearchSelect clears data-au-flip on close');
}

// 8g. Optical/PON module temperature telemetry contract checks (0~70C thresholds, no phantom CPU, partial-SSR merge)
{
	const ovText = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-overview.js'), 'utf8');
	const menuText = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/menu-aurora.js'), 'utf8');
	const enhText = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-enhance.js'), 'utf8');
	assert(enhText.includes('data-au-sensor') && enhText.includes('t >= 70'), 'aurora-enhance.js enhanceThermalChips preserves optical 0~70C thresholds');

	function mkChipDom(initialBox) {
		const store = new Map();
		const sessionStorage = {
			getItem: k => (store.has(k) ? store.get(k) : null),
			setItem: (k, v) => store.set(k, String(v)),
			removeItem: k => store.delete(k)
		};
		function mkNode(tag, attrs = {}) {
			const attrMap = { ...attrs };
			const node = {
				tag, tagName: tag.toUpperCase(), children: [], parentNode: null, title: '', _text: '',
				get className() { return attrMap.class || ''; },
				set className(v) { attrMap.class = String(v || ''); },
				classList: { contains: () => false, add() {}, remove() {}, toggle() {} },
				style: {},
				set innerHTML(v) { node.children = []; if (String(v).includes('au-sys-temp-k')) node.appendChild(mkNode('span', { class: 'au-sys-temp-k' })); },
				get firstChild() { return node.children[0] || null; },
				get textContent() { return node.tag === '#text' ? node._text : node.children.map(c => c.textContent).join(''); },
				set textContent(v) { if (node.tag === '#text') node._text = String(v); else node.children = v === '' ? [] : [Object.assign(mkNode('#text'), { _text: String(v) })]; },
				appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = node; node.children.push(c); return c; },
				removeChild(c) { const i = node.children.indexOf(c); if (i >= 0) node.children.splice(i, 1); c.parentNode = null; return c; },
				remove() { if (node.parentNode) node.parentNode.removeChild(node); },
				setAttribute(k, v) { attrMap[k] = String(v); },
				getAttribute: k => (Object.prototype.hasOwnProperty.call(attrMap, k) ? attrMap[k] : null),
				hasAttribute: k => Object.prototype.hasOwnProperty.call(attrMap, k),
				closest(sel) { let p = node.parentNode; while (p) { if (sel === '.au-sys-chip' && (p.className || '').includes('au-sys-chip')) return p; p = p.parentNode; } return null; },
				querySelector(sel) {
					const m = sel.match(/^\[data-au-sensor="([^"]+)"\]$/);
					return m ? (node.children.find(c => c.getAttribute('data-au-sensor') === m[1]) || null) : null;
				},
				querySelectorAll: () => [],
				addEventListener() {}
			};
			return node;
		}
		const chip = mkNode('div', { class: 'au-sys-chip' });
		const box = mkNode('div', { id: 'au-sys-temps', class: 'au-sys-temps' });
		chip.appendChild(box);
		if (typeof initialBox === 'function') initialBox(box, mkNode, sessionStorage);
		const doc = {
			documentElement: mkNode('html'), body: mkNode('body'),
			createElement: tag => mkNode(tag),
			createTextNode: t => Object.assign(mkNode('#text'), { _text: String(t) }),
			getElementById: id => (id === 'au-sys-temps' ? box : null),
			querySelector: () => null, querySelectorAll: () => [], addEventListener() {}
		};
		const win = { addEventListener() {}, document: doc, location: { href: '' }, sessionStorage };
		const ctx = vm.createContext({
			baseclass: { extend: proto => function () { Object.assign(this, proto); this.__init__.call(this); } },
			ui: { menu: { load: () => ({ then() {} }) } }, L: { bind: fn => fn }, E: (t, a, c) => mkNode(t, a), _: t => t,
			window: win, document: doc, sessionStorage, Object, Array, String, Number, JSON, Math, RegExp, parseFloat, parseInt, isNaN, console
		});
		const MenuCls = vm.runInContext('(function(){\n' + menuText + '\n})()', ctx);
		new MenuCls();
		const tempSrc = ovText.slice(ovText.indexOf('function classifyTemp('), ovText.indexOf('var wifiSyncSeq ='))
			+ '\n' + ovText.slice(ovText.indexOf('function commitSysTemps('), ovText.indexOf('function resolveNetIdentity('));
		vm.runInContext(tempSrc, ctx);
		return { ctx, box, chip, sessionStorage };
	}

	const { ctx: c1, box: b1, sessionStorage: s1 } = mkChipDom();
	for (const [val, want] of [[-5, 'warm'], [0, 'cold'], [25, 'cold'], [35, 'ok'], [47.2, 'ok'], [60, 'warm'], [69.9, 'warm'], [70, 'hot']]) {
		assert(vm.runInContext(`classifyOptTemp(${val})`, c1) === want, `classifyOptTemp(${val}) -> ${want}`);
	}
	c1.commitSysTemps(b1, 'PON: 47.2°C', '');
	const savedOnt = JSON.parse(s1.getItem('aurora.sys.temps') || '[]');
	assert(
		savedOnt.length === 1 && savedOnt[0].s === 'pon' && savedOnt[0].k === 'PON' && savedOnt[0].v === '47°' && savedOnt[0].l === 'ok',
		'commitSysTemps extracts pure ONT PON temperature without creating phantom CPU sensor'
	);

	c1.commitSysTemps(b1, 'CPU: 52.0°C, SFP: 63.6°C, 2.4G: 44.0°C', '2g');
	const savedMix = JSON.parse(s1.getItem('aurora.sys.temps') || '[]');
	assert(
		savedMix.map(x => `${x.s}:${x.k}:${x.v}:${x.l}`).join('|') === 'cpu:CPU:52°:ok|pon:SFP:64°:warm|2g:2.4G:44°:cold',
		'commitSysTemps persists cpu -> pon -> 2g ordering and SFP warm level'
	);

	const { box: b2 } = mkChipDom((box, mkNode, ss) => {
		ss.setItem('aurora.sys.temps', JSON.stringify([
			{ s: 'cpu', k: 'CPU', v: '42°', l: 'cold', t: 'CPU Temperature: 42°C' },
			{ s: 'pon', k: 'PON', v: '47°', l: 'ok', t: 'Optical Module Temperature: 47.2°C' }
		]));
		const cpuEl = mkNode('span', { class: 'au-sys-temp', 'data-au-sensor': 'cpu', 'data-au-temp-level': 'ok' });
		cpuEl.innerHTML = '<span class="au-sys-temp-k"></span>';
		cpuEl.firstChild.textContent = 'CPU';
		cpuEl.appendChild(Object.assign(mkNode('#text'), { _text: '48°' }));
		box.appendChild(cpuEl);
	});
	assert(
		b2.children.length === 2 &&
		b2.children[0].getAttribute('data-au-sensor') === 'cpu' && b2.children[0].textContent === 'CPU48°' &&
		b2.children[1].getAttribute('data-au-sensor') === 'pon' && b2.children[1].textContent === 'PON47°',
		'menu-aurora.js restoreSystemChip merges cached PON pill alongside fresh SSR CPU pill'
	);
}

// 8h. Single-port SC optical icons, menu wizard/optical mapping, and footer/sysauth ~commit7 formatting
{
	const enhText = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-enhance.js'), 'utf8');
	const ovText = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-overview.js'), 'utf8');
	const menuText = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/menu-aurora.js'), 'utf8');
	const footerText = fs.readFileSync(path.join(ROOT, 'ucode/template/themes/aurora/footer.ut'), 'utf8');

	const scCage = '<rect x="4" y="6" width="16" height="14" rx="2"/>';
	const scFerrule = '<circle cx="12" cy="13" r="4"/><path d="M12 13h.01"/>';
	const retiredDualBore = 'cx="8.5" cy="12" r="2.2"';
	assert(
		enhText.includes(scCage) && enhText.includes(scFerrule) && !enhText.includes('M4.9 4.9l2.8 2.8') && !enhText.includes(retiredDualBore),
		'aurora-enhance.js MODAL_ICONS.optical uses single-port SC BiDi vector icon'
	);
	assert(
		ovText.includes(scCage) && ovText.includes(scFerrule) && ovText.includes("key: 'optical', ni: 'optical'") && !ovText.includes('M4.9 4.9l2.8 2.8') && !ovText.includes(retiredDualBore),
		'aurora-overview.js SECTION_ICONS optical renders single-port SC BiDi icon directly and via ni:optical'
	);
	assert(
		menuText.includes(scCage) && menuText.includes(scFerrule) && !menuText.includes(retiredDualBore),
		'menu-aurora.js ICON_PATHS.optical uses single-port SC BiDi vector icon'
	);

	const iconSrc = menuText.slice(menuText.indexOf('var ICON_PATHS ='), menuText.indexOf('var SEARCH_SVG ='));
	const iconCtx = vm.createContext({ String, RegExp });
	vm.runInContext(iconSrc + '; this.PATHS = ICON_PATHS; this.ALIAS = ICON_ALIAS; this.RULES = ICON_RULES; this.resolve = resolveIcon;', iconCtx);
	const svgRe = /<(?:path|rect|circle|g|line|polyline|polygon)\b/;
	const allPathsValid = Object.entries(iconCtx.PATHS).every(([k, v]) => typeof v === 'string' && svgRe.test(v) && !v.includes('undefined'));
	assert(allPathsValid, 'menu-aurora.js every ICON_PATHS entry is a non-empty valid SVG fragment');
	const allAliasesValid = Object.keys(iconCtx.ALIAS).every(ak => {
		const a0 = iconCtx.resolve(ak, 'default', ak, false);
		const a1 = iconCtx.resolve(ak, 'default', ak, true);
		return typeof a0 === 'string' && svgRe.test(a0) && !a0.includes('undefined') && typeof a1 === 'string' && svgRe.test(a1) && !a1.includes('undefined');
	});
	assert(allAliasesValid, 'menu-aurora.js every ICON_ALIAS entry resolves cleanly via resolveIcon');
	const allRulesValid = iconCtx.RULES.every(([rk]) => {
		const svg = iconCtx.PATHS[rk] || iconCtx.PATHS[iconCtx.ALIAS[rk]];
		return typeof svg === 'string' && svgRe.test(svg) && !svg.includes('undefined');
	});
	assert(allRulesValid, `menu-aurora.js all ${iconCtx.RULES.length} ICON_RULES keys resolve directly or via ICON_ALIAS to non-empty SVG`);
	assert(iconCtx.resolve('rtp2httpd', 'services', 'RTP2HTTPD', true) === iconCtx.PATHS.media, 'resolveIcon maps rtp2httpd to non-empty media/stream icon');
	assert(iconCtx.resolve('udpxy', 'services', 'UDPXY', true) === iconCtx.PATHS.media, 'resolveIcon maps udpxy to non-empty media/stream icon');
	assert(iconCtx.resolve('stream', 'services', 'Stream', true) === iconCtx.PATHS.stream, 'resolveIcon maps stream to non-empty stream icon');
	assert(iconCtx.resolve('pon-wizard', 'network', 'PON Wizard', true) === iconCtx.PATHS.wizard, 'resolveIcon maps pon-wizard to wizard icon');
	assert(iconCtx.resolve('wan_iptv_wizard', 'network', '光猫配对向导 Modem Pairing Wizard', true) === iconCtx.PATHS.wizard, 'resolveIcon maps wan_iptv_wizard to wizard icon');
	assert(iconCtx.resolve('quickstart', 'system', 'Quick Setup Guide', true) === iconCtx.PATHS.wizard, 'resolveIcon maps quickstart to wizard icon');
	assert(iconCtx.resolve('pon', 'default', 'PON', false) === iconCtx.PATHS.optical, 'resolveIcon maps pon group to optical icon');
	assert(iconCtx.resolve('pon-status', 'status', 'GPON Status', true) === iconCtx.PATHS.optical, 'resolveIcon maps pon-status to optical icon');
	assert(iconCtx.resolve('bosa', 'network', 'BOSA Optical', true) === iconCtx.PATHS.optical, 'resolveIcon maps bosa to single-port SC optical icon');
	assert(iconCtx.resolve('sfp', 'network', '光模块 SFP', true) === iconCtx.PATHS.optical, 'resolveIcon maps sfp/光模块 to optical icon');
	assert(iconCtx.resolve('iptv-sync', 'services', 'IPTV 同步', true) === iconCtx.PATHS.media_sync, 'resolveIcon preserves media_sync for iptv-sync');
	assert(iconCtx.resolve('iptv', 'services', 'IPTV', true) === iconCtx.PATHS.media, 'resolveIcon preserves media for iptv');
	assert(iconCtx.resolve('fw-netfence', 'services', '网络围栏', true) === iconCtx.PATHS.firewall, 'resolveIcon preserves firewall for fw-netfence');
	assert(
		iconCtx.resolve('mwan3', 'network', 'MultiWAN Manager', true) === iconCtx.PATHS.balance &&
		iconCtx.resolve('load-balance', 'network', 'Load Balance', true) === iconCtx.PATHS.balance &&
		iconCtx.resolve('traffic-balance', 'services', '流量平衡', true) === iconCtx.PATHS.balance &&
		iconCtx.resolve('nlbw', 'services', 'Bandwidth Monitor 流量监控', true) === iconCtx.PATHS.bandwidth,
		'resolveIcon maps generic load-balancing/mwan/平衡 menus to balance scales icon ahead of bandwidth traffic rule'
	);

	for (const [name, ut] of [['footer.ut', footerText], ['sysauth.ut', sysauthText]]) {
		assert(
			ut.includes('const dist_label =') &&
			ut.includes('/-SNAPSHOT$/i') &&
			ut.includes('/^r0-([0-9a-f]{7})[0-9a-f]*$/i') &&
			ut.includes('replace ?') &&
			ut.includes('match ?') &&
			ut.includes('{{ dist_label }}') &&
			!ut.includes('{{ version.distversion }} {{ version.distrevision }}'),
			`${name} normalizes distro version as <dist> <ver>~<commit7> with bare-scope ucode guards`
		);
	}
}

// 8i. Full-module DOM runtime smoke test (aurora-enhance.js __init__ + all 7 route enhancers)
{
	function mkDomEnv() {
		const store = new Map();
		const sessionStorage = {
			getItem: k => (store.has(k) ? store.get(k) : null),
			setItem: (k, v) => store.set(k, String(v)),
			removeItem: k => store.delete(k)
		};
		const observers = [];
		const winListeners = {};
		const docListeners = {};
		const idMap = new Map();
		function matchesPart(el, part) {
			let p = part.trim();
			if (!p) return false;
			if (p === ':scope') return true;
			const notRe = /:not\(([^()]+)\)/g;
			let notOk = true;
			p = p.replace(notRe, (_, inner) => {
				if (inner.split(',').some(sub => matchesPart(el, sub.trim()))) notOk = false;
				return '';
			});
			if (!notOk) return false;
			const isMatch = p.match(/:is\(([^()]+)\)/);
			if (isMatch) {
				const okIs = isMatch[1].split(',').some(sub => matchesPart(el, sub.trim()));
				if (!okIs) return false;
				p = p.replace(isMatch[0], '');
			}
			const attrRe = /\[([a-zA-Z0-9_-]+)(?:([*^$|~]?=)"([^"]*)")?\]/g;
			let am;
			while ((am = attrRe.exec(p)) !== null) {
				const v = el.getAttribute(am[1]);
				if (!am[2]) { if (v === null) return false; }
				else if (am[2] === '=') { if (v !== am[3]) return false; }
				else if (am[2] === '*=') { if (!v || !v.includes(am[3])) return false; }
				else if (am[2] === '^=') { if (!v || !v.startsWith(am[3])) return false; }
				else if (am[2] === '$=') { if (!v || !v.endsWith(am[3])) return false; }
			}
			p = p.replace(attrRe, '').replace(/:[a-zA-Z-]+(?:\([^)]*\))?/g, '');
			const tokens = p.match(/(?:#|\.|^[a-zA-Z0-9_-]+)[a-zA-Z0-9_-]*/g) || [];
			for (const tok of tokens) {
				if (tok.startsWith('#')) { if (el.getAttribute('id') !== tok.slice(1)) return false; }
				else if (tok.startsWith('.')) { if (!el.classList.contains(tok.slice(1))) return false; }
				else if (el.tagName !== tok.toUpperCase()) return false;
			}
			return true;
		}
		function matchSelector(root, el, sel) {
			try {
				if (sel.includes(':has(')) return false;
				return sel.split(',').some(branch => {
					const b = branch.trim();
					if (!b) return false;
					if (b.startsWith(':scope >')) {
						if (el.parentNode !== root) return false;
						return matchesPart(el, b.slice(8).trim());
					}
					const segs = b.split(/\s+/).filter(Boolean);
					if (segs.length === 1) return matchesPart(el, segs[0]);
					if (!matchesPart(el, segs[segs.length - 1])) return false;
					let cur = el.parentNode;
					for (let si = segs.length - 2; si >= 0; si--) {
						if (segs[si] === '>') continue;
						while (cur && !matchesPart(cur, segs[si])) cur = cur.parentNode;
						if (!cur) return false;
						cur = cur.parentNode;
					}
					return true;
				});
			} catch {
				return false;
			}
		}
		function elIndex(n) { return n.parentNode ? n.parentNode.children.indexOf(n) : -1; }
		function mkNode(tag, attrs = {}, text = '') {
			const attrMap = Object.assign({}, attrs);
			if (attrMap.className && !attrMap.class) { attrMap.class = attrMap.className; delete attrMap.className; }
			const clsSet = new Set(String(attrMap.class || '').split(/\s+/).filter(Boolean));
			const styleProps = {};
			const listeners = {};
			let txt = text == null ? '' : String(text);
			const el = {
				tagName: tag.toUpperCase(),
				nodeType: tag === '#text' ? 3 : (tag === '#fragment' ? 11 : 1),
				children: [],
				childNodes: [],
				parentNode: null,
				classList: {
					add: (...xs) => xs.forEach(x => { if (x) clsSet.add(x); }),
					remove: (...xs) => xs.forEach(x => clsSet.delete(x)),
					contains: x => clsSet.has(x),
					toggle: (x, f) => {
						const next = f == null ? !clsSet.has(x) : !!f;
						if (next) clsSet.add(x); else clsSet.delete(x);
						return next;
					}
				},
				style: {
					getPropertyValue: k => styleProps[k] || '',
					setProperty: (k, v) => { styleProps[k] = String(v); },
					removeProperty: k => { delete styleProps[k]; }
				},
				appendChild(c) {
					if (!c) return c;
					if (c.parentNode && c.parentNode !== el) c.parentNode.removeChild(c);
					c.parentNode = el;
					el.childNodes.push(c);
					if (c.nodeType === 1) el.children.push(c);
					return c;
				},
				insertBefore(c, ref) {
					if (!c) return c;
					if (c.parentNode) c.parentNode.removeChild(c);
					const ci = ref ? el.childNodes.indexOf(ref) : -1;
					if (ci >= 0) el.childNodes.splice(ci, 0, c); else el.childNodes.push(c);
					if (c.nodeType === 1) {
						const ei = ref && ref.nodeType === 1 ? el.children.indexOf(ref) : -1;
						if (ei >= 0) el.children.splice(ei, 0, c); else el.children.push(c);
					}
					c.parentNode = el;
					return c;
				},
				removeChild(c) {
					const ci = el.childNodes.indexOf(c); if (ci >= 0) el.childNodes.splice(ci, 1);
					const ei = el.children.indexOf(c); if (ei >= 0) el.children.splice(ei, 1);
					c.parentNode = null;
					return c;
				},
				remove() { if (el.parentNode) el.parentNode.removeChild(el); },
				setAttribute(k, v) { attrMap[k] = String(v); if (k === 'id') idMap.set(String(v), el); },
				getAttribute(k) { return k === 'class' ? Array.from(clsSet).join(' ') : (Object.prototype.hasOwnProperty.call(attrMap, k) ? attrMap[k] : null); },
				hasAttribute(k) { return Object.prototype.hasOwnProperty.call(attrMap, k); },
				removeAttribute(k) { delete attrMap[k]; },
				addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
				dispatchEvent(ev) { (listeners[ev?.type] || []).forEach(fn => fn(ev)); return true; },
				cloneNode(deep) {
					const copy = mkNode(tag, Object.assign({}, attrMap), el.nodeType === 3 ? txt : '');
					if (deep) el.childNodes.forEach(ch => copy.appendChild(ch.cloneNode(true)));
					return copy;
				},
				focus() {},
				getBoundingClientRect: () => ({ left: 40, top: 40, right: 200, bottom: 80, width: 160, height: 40 }),
				matches: sel => matchSelector(el, el, sel),
				closest(sel) {
					let cur = el;
					while (cur && cur.nodeType === 1) {
						if (matchSelector(cur, cur, sel)) return cur;
						cur = cur.parentNode;
					}
					return null;
				},
				querySelectorAll(sel) {
					const out = [];
					const walkAll = cur => {
						for (const ch of cur.children) {
							if (matchSelector(el, ch, sel)) out.push(ch);
							walkAll(ch);
						}
					};
					walkAll(el);
					return out;
				},
				querySelector: sel => el.querySelectorAll(sel)[0] || null
			};
			if (attrMap.id) idMap.set(attrMap.id, el);
			Object.defineProperties(el, {
				className: { get: () => Array.from(clsSet).join(' '), set: v => { clsSet.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(x => clsSet.add(x)); } },
				parentElement: { get: () => el.parentNode },
				firstChild: { get: () => el.childNodes[0] || null },
				lastElementChild: { get: () => el.children[el.children.length - 1] || null },
				nextSibling: { get: () => (el.parentNode ? el.parentNode.childNodes[el.parentNode.childNodes.indexOf(el) + 1] || null : null) },
				nextElementSibling: { get: () => (el.parentNode ? el.parentNode.children[elIndex(el) + 1] || null : null) },
				previousElementSibling: { get: () => (el.parentNode ? el.parentNode.children[elIndex(el) - 1] || null : null) },
				nodeValue: { get: () => txt, set: v => { txt = String(v ?? ''); } },
				textContent: {
					get: () => (el.nodeType === 3 ? txt : (el.childNodes.length ? el.childNodes.map(c => c.textContent).join('') : txt)),
					set: v => { txt = String(v ?? ''); el.childNodes = []; el.children = []; }
				},
				innerHTML: {
					get: () => el.children.map(c => c.outerHTML || '').join(''),
					set: v => { el._html = String(v ?? ''); el.childNodes = []; el.children = []; }
				}
			});
			return el;
		}
		const docEl = mkNode('html', { lang: 'zh-CN', 'data-aurora-mode': 'auto', 'data-aurora-auto-help': '1' });
		const body = mkNode('body', { class: 'modal-overlay-active', 'data-page': 'admin-network-firewall' });
		docEl.appendChild(body);
		const mc = mkNode('div', { id: 'maincontent' });
		const view = mkNode('div', { id: 'view' });
		mc.appendChild(view);
		body.appendChild(mc);

		const picker = mkNode('div', { id: 'au-theme-picker' });
		picker.appendChild(mkNode('button', { id: 'au-theme-toggle' }));
		const tMenu = mkNode('div', { id: 'au-theme-menu' });
		for (const m of ['light', 'dark', 'auto']) tMenu.appendChild(mkNode('button', { class: 'au-theme-opt', 'data-mode': m }));
		picker.appendChild(tMenu);
		body.appendChild(picker);

		const temps = mkNode('div', { id: 'au-sys-temps' });
		const ponT = mkNode('span', { class: 'au-sys-temp', 'data-au-sensor': 'pon' }, 'PON 47.2°C');
		const cpuT = mkNode('span', { class: 'au-sys-temp', 'data-au-sensor': 'cpu' }, 'CPU 52°C');
		temps.appendChild(ponT); temps.appendChild(cpuT);
		body.appendChild(temps);

		const zSec = mkNode('div', { class: 'cbi-section' });
		const zbWan = mkNode('span', { class: 'zonebadge' }); zbWan.appendChild(mkNode('strong', {}, 'wan:'));
		const zbLan = mkNode('span', { class: 'zonebadge' }); zbLan.appendChild(mkNode('strong', {}, 'lan:'));
		const zbEmp = mkNode('span', { class: 'zonebadge zonebadge-empty' }); zbEmp.appendChild(mkNode('em', {}, 'unspecified'));
		zSec.appendChild(zbWan); zSec.appendChild(zbLan); zSec.appendChild(zbEmp);
		const cbiVal = mkNode('div', { class: 'cbi-value' });
		const cbiTitle = mkNode('label', { class: 'cbi-value-title' }, 'Setting');
		const cbiField = mkNode('div', { class: 'cbi-value-field' });
		const cbiDesc = mkNode('div', { class: 'cbi-value-description' }, 'Plain help description.');
		cbiField.appendChild(cbiDesc);
		cbiVal.appendChild(cbiTitle); cbiVal.appendChild(cbiField);
		zSec.appendChild(cbiVal);
		view.appendChild(zSec);

		const svcSec = mkNode('div', { class: 'cbi-section' });
		const svcP = mkNode('p'); svcP.appendChild(mkNode('font', { color: 'green' }, 'RUNNING'));
		svcSec.appendChild(svcP);
		view.appendChild(svcSec);

		const ovl = mkNode('div', { id: 'modal_overlay' });
		const cbiModal = mkNode('div', { class: 'modal cbi-modal' });
		cbiModal.appendChild(mkNode('h4', {}, 'Edit » "wan"'));
		const zbPon = mkNode('span', { class: 'zonebadge' }); zbPon.appendChild(mkNode('strong', {}, 'pon0:'));
		cbiModal.appendChild(zbPon);
		const alertModal = mkNode('div', { class: 'modal alert-message warning' });
		alertModal.appendChild(mkNode('h4', {}, 'Notice'));
		alertModal.appendChild(mkNode('p', {}, 'Warning message'));
		ovl.appendChild(cbiModal); ovl.appendChild(alertModal);
		body.appendChild(ovl);

		const doc = {
			documentElement: docEl, body,
			createElement: t => mkNode(t),
			createTextNode: t => mkNode('#text', {}, t),
			createDocumentFragment: () => mkNode('#fragment'),
			getElementById: id => idMap.get(id) || null,
			querySelector: sel => docEl.querySelector(sel),
			querySelectorAll: sel => docEl.querySelectorAll(sel),
			addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); }
		};
		const mkE = (t, a, c) => {
			const node = mkNode(t, a);
			const items = Array.isArray(c) ? c : (c == null ? [] : [c]);
			for (const ch of items) {
				if (ch == null || ch === false) continue;
				if (typeof ch === 'object' && ch.nodeType === 11) {
					ch.childNodes.slice().forEach(fc => node.appendChild(fc));
				} else if (typeof ch === 'object' && ch.nodeType) {
					node.appendChild(ch);
				} else {
					node.appendChild(mkNode('#text', {}, String(ch)));
				}
			}
			return node;
		};
		const win = {
			document: doc, sessionStorage, innerWidth: 1280, innerHeight: 800,
			matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
			addEventListener: (ev, fn) => { (winListeners[ev] = winListeners[ev] || []).push(fn); },
			requestAnimationFrame: fn => 0,
			getComputedStyle: () => ({ getPropertyValue: () => '' }),
			scrollTo() {},
			L: { require: () => Promise.resolve([]), env: { dispatchpath: ['admin', 'network', 'firewall'] }, url: () => '#' }
		};
		function MutationObserverMock(cb) { observers.push(cb); }
		MutationObserverMock.prototype.observe = function () {};
		MutationObserverMock.prototype.disconnect = function () {};
		MutationObserverMock.prototype.takeRecords = function () { return []; };
		const ctx = vm.createContext({
			window: win, document: doc, self: win, sessionStorage, L: win.L,
			Node: function () {},
			MutationObserver: MutationObserverMock,
			CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; },
			Event: function (t) { this.type = t; },
			E: mkE,
			_: t => t,
			ui: {}, dom: {},
			rpc: { declare: () => () => Promise.resolve({}) },
			baseclass: { extend: proto => function () { Object.assign(this, proto); if (typeof this.__init__ === 'function') this.__init__(); } },
			Object, Array, String, Number, Boolean, Math, Date, RegExp, Promise, Map, Set, JSON,
			parseInt, parseFloat, isNaN, isFinite, console, setTimeout, clearTimeout, requestAnimationFrame: win.requestAnimationFrame, getComputedStyle: win.getComputedStyle
		});
		return { ctx, win, observers, zbWan, zbLan, zbEmp, zbPon, cbiDesc, cbiTitle, svcSec, alertModal, ponT, cpuT };
	}

	const env = mkDomEnv();
	const runModule = rel => {
		const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/^'require[^']*';\s*$/gm, '');
		const Cls = vm.runInContext('(function(){\n' + raw + '\n})()', env.ctx);
		return typeof Cls === 'function' ? new Cls() : Cls;
	};
	runModule('htdocs/luci-static/resources/aurora-enhance.js');
	await new Promise(r => setTimeout(r, 10));
	env.observers.forEach(cb => cb([]));
	await new Promise(r => setTimeout(r, 10));

	assert(
		env.zbWan.getAttribute('data-au-net-tone') === 'coral' &&
		env.zbLan.getAttribute('data-au-net-tone') === 'emerald' &&
		env.zbEmp.getAttribute('data-au-net-tone') === 'muted' &&
		env.zbPon.getAttribute('data-au-net-tone') === 'cyan',
		'aurora-enhance.js syncZones() executes without recursion and styles page & modal zonebadges'
	);
	assert(
		env.cbiDesc.getAttribute('data-au-help-done') === '1' && !!env.cbiTitle.querySelector('.au-help') &&
		env.svcSec.getAttribute('data-au-svc') === 'on' &&
		env.alertModal.getAttribute('data-au-status-tone') === 'warning' &&
		env.ponT.getAttribute('data-au-temp-level') === 'ok' &&
		env.cpuT.getAttribute('data-au-temp-level') === 'ok' &&
		!!env.win.__auroraNet?.icons?.optical,
		'aurora-enhance.js full __init__ + runPageEnhancements enhances help bubbles, svc pills, modals, and optical icons without error'
	);

	for (const routeMod of [
		'htdocs/luci-static/resources/aurora-overview.js',
		'htdocs/luci-static/resources/aurora-network.js',
		'htdocs/luci-static/resources/aurora-status.js',
		'htdocs/luci-static/resources/aurora-system.js',
		'htdocs/luci-static/resources/aurora-services.js',
		'htdocs/luci-static/resources/aurora-graphs.js',
		'htdocs/luci-static/resources/aurora-sshkeys.js'
	]) {
		let ok = true;
		try {
			runModule(routeMod);
			await new Promise(r => setTimeout(r, 5));
		} catch (err) {
			ok = false;
			console.error(`  [ERR] ${routeMod}: ${err.stack || err.message}`);
		}
		assert(ok, `Route enhancer loads and initializes cleanly without throwing: ${routeMod}`);
	}
}

// 8j. Adaptive Overview port pills, modem tone/icon, semantic ordering, and tooltip sub-device VM tests
{
	const enhJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-enhance.js'), 'utf8');
	const ovJs = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-overview.js'), 'utf8');
	const enhOptSrc = enhJs.slice(0, enhJs.indexOf('function iconKindFromSrc'));
	const modCtx = vm.createContext({
		document: { documentElement: { getAttribute: () => 'zh-cn' }, body: { textContent: '' } },
		window: {}
	});
	vm.runInContext(enhOptSrc + '; this.__resolve = resolveNetIdentity; this.__icons = MODAL_ICONS;', modCtx);
	assert(
		['modem', 'wan_modem', 'ont', 'mgmt', '光猫'].every(k => {
			const r = modCtx.__resolve(k);
			return r.tone === 'amber' && r.icon === 'modem';
		}) &&
		['control', 'monitor', 'mount', 'front', 'font', 'contact'].every(k => modCtx.__resolve(k).icon !== 'modem') &&
		/<(?:path|rect|circle)\b/.test(modCtx.__icons.modem || ''),
		'aurora-enhance.js assigns amber tone & modem icon to modem/ont/mgmt without false-matching control/monitor/mount/front'
	);

	function mkPortDomNode(tag, attrs = {}, text = '') {
		const attrMap = Object.assign({}, attrs);
		const clsSet = new Set(String(attrMap.class || '').split(/\s+/).filter(Boolean));
		let txt = text == null ? '' : String(text);
		const el = {
			tagName: tag.toUpperCase(),
			nodeType: tag === '#text' ? 3 : 1,
			children: [],
			childNodes: [],
			parentNode: null,
			hidden: false,
			clientWidth: 0,
			style: {},
			classList: {
				add: (...xs) => xs.forEach(x => { if (x) clsSet.add(x); }),
				remove: (...xs) => xs.forEach(x => clsSet.delete(x)),
				contains: x => clsSet.has(x),
				toggle: (x, f) => {
					const next = f == null ? !clsSet.has(x) : !!f;
					if (next) clsSet.add(x); else clsSet.delete(x);
					return next;
				}
			},
			appendChild(c) {
				if (!c) return c;
				if (c.parentNode) c.parentNode.removeChild(c);
				c.parentNode = el;
				el.childNodes.push(c);
				if (c.nodeType === 1) el.children.push(c);
				return c;
			},
			insertBefore(c, ref) {
				if (!c) return c;
				if (c.parentNode) c.parentNode.removeChild(c);
				const ci = ref ? el.childNodes.indexOf(ref) : -1;
				if (ci >= 0) el.childNodes.splice(ci, 0, c); else el.childNodes.push(c);
				if (c.nodeType === 1) {
					const ei = ref && ref.nodeType === 1 ? el.children.indexOf(ref) : -1;
					if (ei >= 0) el.children.splice(ei, 0, c); else el.children.push(c);
				}
				c.parentNode = el;
				return c;
			},
			removeChild(c) {
				const ci = el.childNodes.indexOf(c); if (ci >= 0) el.childNodes.splice(ci, 1);
				const ei = el.children.indexOf(c); if (ei >= 0) el.children.splice(ei, 1);
				c.parentNode = null;
				return c;
			},
			remove() { if (el.parentNode) el.parentNode.removeChild(el); },
			setAttribute(k, v) { attrMap[k] = String(v); },
			getAttribute(k) { return k === 'class' ? Array.from(clsSet).join(' ') : (Object.prototype.hasOwnProperty.call(attrMap, k) ? attrMap[k] : null); },
			hasAttribute(k) { return Object.prototype.hasOwnProperty.call(attrMap, k); },
			removeAttribute(k) { delete attrMap[k]; },
			getBoundingClientRect: () => ({ width: el.clientWidth, height: 20, top: 0, left: 0 }),
			matches(sel) {
				return sel.split(',').some(branch => {
					let p = branch.trim().replace(/^:scope\s*>\s*/, '');
					if (!p) return false;
					const notRe = /:not\(([^()]+)\)/g;
					let okNot = true;
					p = p.replace(notRe, (_, inner) => {
						if (inner.split(',').some(s => el.matches(s.trim()))) okNot = false;
						return '';
					});
					if (!okNot) return false;
					const attrRe = /\[([a-zA-Z0-9_-]+)(?:([*^$|~]?=)"([^"]*)")?\]/g;
					let am;
					while ((am = attrRe.exec(p)) !== null) {
						const v = el.getAttribute(am[1]);
						if (!am[2] && v === null) return false;
						if (am[2] === '*=' && (!v || !v.includes(am[3]))) return false;
					}
					p = p.replace(attrRe, '');
					const toks = p.match(/(?:\.[a-zA-Z0-9_-]+|^[a-zA-Z0-9_-]+)/g) || [];
					return toks.every(t => t.startsWith('.') ? el.classList.contains(t.slice(1)) : el.tagName === t.toUpperCase());
				});
			},
			querySelectorAll(sel) {
				const out = [];
				const matchChain = (ch, b) => {
					const parts = b.split(/\s+/);
					if (!ch.matches(parts[parts.length - 1])) return false;
					let cur = ch.parentNode;
					for (let pi = parts.length - 2; pi >= 0; pi--) {
						if (parts[pi] === '>') continue;
						if (parts[pi] === ':scope') return cur === el;
						while (cur && !cur.matches(parts[pi])) cur = cur.parentNode;
						if (!cur) return false;
						cur = cur.parentNode;
					}
					return true;
				};
				const walkAll = cur => {
					for (const ch of cur.children) {
						const ok = sel.split(',').some(branch => {
							const b = branch.trim();
							if (b.startsWith(':scope >')) {
								const rest = b.slice(8).trim();
								const firstSpace = rest.indexOf(' ');
								if (firstSpace === -1) return ch.parentNode === el && ch.matches(rest);
								const directPart = rest.slice(0, firstSpace).trim();
								const tailPart = rest.slice(firstSpace + 1).trim();
								const tailOk = matchChain(ch, tailPart);
								if (!tailOk) return false;
								let p = ch.parentNode;
								while (p && p !== el) {
									if (p.parentNode === el && p.matches(directPart)) return true;
									p = p.parentNode;
								}
								return false;
							}
							const parts = b.split(/\s*>\s*/);
							if (parts.length === 1) return ch.matches(parts[0]);
							let curP = ch;
							for (let pi = parts.length - 1; pi >= 0; pi--) {
								if (!curP || !curP.matches(parts[pi])) return false;
								curP = curP.parentNode;
							}
							return true;
						});
						if (ok) out.push(ch);
						walkAll(ch);
					}
				};
				walkAll(el);
				return out;
			},
			querySelector: sel => el.querySelectorAll(sel)[0] || null
		};
		Object.defineProperties(el, {
			className: { get: () => Array.from(clsSet).join(' '), set: v => { clsSet.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(x => clsSet.add(x)); } },
			firstChild: { get: () => el.childNodes[0] || null },
			lastElementChild: { get: () => el.children[el.children.length - 1] || null },
			nextSibling: { get: () => (el.parentNode ? el.parentNode.childNodes[el.parentNode.childNodes.indexOf(el) + 1] || null : null) },
			nodeValue: { get: () => txt, set: v => { txt = String(v ?? ''); } },
			textContent: {
				get: () => (el.nodeType === 3 ? txt : (el.childNodes.length ? el.childNodes.map(c => c.textContent).join('') : txt)),
				set: v => { txt = String(v ?? ''); el.childNodes = []; el.children = []; }
			},
			innerHTML: {
				get: () => '',
				set: v => { el._html = String(v ?? ''); el.childNodes = []; el.children = []; }
			}
		});
		return el;
	}
	const portSrc =
		ovJs.slice(ovJs.indexOf('function resolveNetIdentity'), ovJs.indexOf('function extractKV')) + '\n' +
		ovJs.slice(ovJs.indexOf('function mk('), ovJs.indexOf('function makeKpiCard(')) + '\n' +
		ovJs.slice(ovJs.indexOf('function extractPortNetworks'), ovJs.indexOf('function enhanceSectionHeadings')) + '\n' +
		ovJs.slice(ovJs.indexOf('function ovSvg'), ovJs.indexOf('function pickPool')) + '\n' +
		ovJs.slice(ovJs.indexOf('var OV_OPT_RE'), ovJs.indexOf('function resolveHardwareDevIcon'));
	const portCtx = vm.createContext({
		document: { createElement: t => mkPortDomNode(t), createTextNode: t => mkPortDomNode('#text', {}, t) },
		window: {
			__auroraNet: {
				resolve: modCtx.__resolve,
				icons: { wan: '<circle/>', virtual: '<circle/>', media: '<rect/>', modem: '<rect/>', lan: '<path/>', optical: '<rect/>' },
				cleanUnits: s => s
			}
		},
		_: t => t,
		Math, Array, String, RegExp
	});
	vm.runInContext(
		portSrc + '; this.__short = extractDevShortName; this.__extract = extractPortNetworks; this.__fit = fitPortNetPills; this.__enhance = enhancePorts;',
		portCtx
	);

	assert(
		portCtx.__short('802.1Q VLAN: "wan.4090"') === 'wan.4090' &&
		portCtx.__short('别名接口: "@wan"') === '@wan' &&
		portCtx.__short('隧道接口: "pppoe-wan"') === 'pppoe-wan' &&
		portCtx.__short('网桥: "br-lan"') === 'br-lan' &&
		portCtx.__short('Ethernet Switch (lan1)') === 'lan1',
		'extractDevShortName extracts clean sub-device badges across VLAN/alias/tunnel/bridge/switch titles'
	);

	const portView = mkPortDomNode('div');
	const portGrid = mkPortDomNode('div');
	const wanBox = mkPortDomNode('div', { class: 'ifacebox' });
	const wanHead = mkPortDomNode('div', { class: 'ifacebox-head' }, 'wan');
	const tipWrap = mkPortDomNode('div', { class: 'ifacebox-head cbi-tooltip-container' });
	const tipEl = mkPortDomNode('div', { class: 'cbi-tooltip' });
	tipEl.appendChild(mkPortDomNode('#text', {}, '属于以下网络:'));
	for (const [ifName, zone, iconSrc, devTitle] of [
		['modem', 'wan', '/icons/vlan.svg', '802.1Q VLAN: "wan.4090"'],
		['iptv', 'lan', '/icons/vlan.svg', '802.1Q VLAN: "wan.99"'],
		['wan6', 'wan', '/icons/alias.svg', '别名接口: "@wan"'],
		['wan', 'wan', '/icons/vlan.svg', '802.1Q VLAN: "wan.1007"']
	]) {
		const ib = mkPortDomNode('span', { class: 'ifacebadge' });
		ib.appendChild(mkPortDomNode('span', { class: 'zonebadge', title: '属于区域: ' + zone }));
		ib.appendChild(mkPortDomNode('#text', {}, ' ' + ifName + ': '));
		ib.appendChild(mkPortDomNode('img', { src: iconSrc, title: devTitle }));
		tipEl.appendChild(ib);
	}
	tipWrap.appendChild(tipEl);
	const wanBody = mkPortDomNode('div', { class: 'ifacebox-body' });
	wanBody.appendChild(mkPortDomNode('img', { src: '/icons/port_up.svg' }));
	wanBody.appendChild(mkPortDomNode('#text', {}, '2.5GbE'));
	wanBox.appendChild(wanHead);
	wanBox.appendChild(tipWrap);
	wanBox.appendChild(wanBody);
	portGrid.appendChild(wanBox);
	portView.appendChild(portGrid);

	portCtx.__enhance(portView);
	portCtx.__enhance(portView);
	const sortedPills = wanBox.querySelectorAll('.au-port-net-pill:not(.au-port-net-more)');
	const tipDevs = tipEl.querySelectorAll('.au-port-tip-dev');
	assert(
		wanBox.getAttribute('data-au-net-tone') === 'blue' &&
		sortedPills.map(p => p.textContent).join(',') === 'WAN,WAN6,IPTV,MODEM' &&
		sortedPills[1].classList.contains('is-virtual') &&
		sortedPills[3].getAttribute('data-au-net-tone') === 'amber' &&
		sortedPills[3].getAttribute('data-au-ico-key') === 'modem' &&
		tipEl.classList.contains('au-port-net-tip') &&
		tipDevs.map(d => d.textContent).join(',') === 'wan.1007,@wan,wan.99,wan.4090',
		'enhancePorts locks wan primary tone to blue, sorts disordered services, assigns modem amber/icon, and appends idempotent tooltip device badges'
	);

	// N-20261129-02: wan + wan6 + iptv + pon (pon in wan zone keeps cyan + optical) and wan_br / iptv_br ordering
	const mkMultiPortBox = (portName, specs) => {
		const view = mkPortDomNode('div');
		const grid = mkPortDomNode('div');
		const box = mkPortDomNode('div', { class: 'ifacebox' });
		const head = mkPortDomNode('div', { class: 'ifacebox-head' }, portName);
		const tWrap = mkPortDomNode('div', { class: 'ifacebox-head cbi-tooltip-container' });
		const tip = mkPortDomNode('div', { class: 'cbi-tooltip' });
		tip.appendChild(mkPortDomNode('#text', {}, '属于以下网络:'));
		for (const [ifName, zone, iconSrc, devTitle] of specs) {
			const ib = mkPortDomNode('span', { class: 'ifacebadge' });
			ib.appendChild(mkPortDomNode('span', { class: 'zonebadge', title: '属于区域: ' + zone }));
			ib.appendChild(mkPortDomNode('#text', {}, ' ' + ifName + ': '));
			ib.appendChild(mkPortDomNode('img', { src: iconSrc, title: devTitle }));
			tip.appendChild(ib);
		}
		tWrap.appendChild(tip);
		const body = mkPortDomNode('div', { class: 'ifacebox-body' });
		body.appendChild(mkPortDomNode('img', { src: '/icons/port_up.svg' }));
		body.appendChild(mkPortDomNode('#text', {}, '1GbE'));
		box.appendChild(head);
		box.appendChild(tWrap);
		box.appendChild(body);
		grid.appendChild(box);
		view.appendChild(grid);
		portCtx.__enhance(view);
		return {
			box,
			tip,
			pills: box.querySelectorAll('.au-port-net-pill:not(.au-port-net-more)'),
			devs: tip.querySelectorAll('.au-port-tip-dev')
		};
	};
	const ponRes = mkMultiPortBox('wan', [
		['pon', 'wan', '/icons/vlan.svg', '802.1Q VLAN: "wan.4090"'],
		['iptv', 'lan', '/icons/vlan.svg', '802.1Q VLAN: "wan.99"'],
		['wan6', 'wan', '/icons/alias.svg', '别名接口: "@wan"'],
		['wan', 'wan', '/icons/vlan.svg', '802.1Q VLAN: "wan.1007"']
	]);
	assert(
		ponRes.box.getAttribute('data-au-net-tone') === 'blue' &&
		ponRes.pills.map(p => p.textContent).join(',') === 'WAN,WAN6,IPTV,PON' &&
		ponRes.pills[3].getAttribute('data-au-net-tone') === 'cyan' &&
		ponRes.pills[3].getAttribute('data-au-ico-key') === 'optical' &&
		ponRes.devs.map(d => d.textContent).join(',') === 'wan.1007,@wan,wan.99,wan.4090',
		'enhancePorts handles wan+wan6+iptv+pon with blue wan lock, cyan/optical pon badge regardless of wan zone, and ordered tooltip devices'
	);
	const brRes = mkMultiPortBox('eth0', [
		['iptv_br', 'lan', '/icons/bridge.svg', '网桥: "br-iptv"'],
		['wan_br', 'wan', '/icons/bridge.svg', '网桥: "br-wan"']
	]);
	assert(
		brRes.pills.map(p => p.textContent).join(',') === 'WAN_BR,IPTV_BR' &&
		brRes.pills[0].getAttribute('data-au-net-tone') === 'blue' &&
		brRes.pills[1].getAttribute('data-au-net-tone') === 'teal',
		'enhancePorts orders wan_br (blue) ahead of iptv_br (teal)'
	);

	// No-layout fallback check (3, 4, 5 pills)
	const mkFitWrap = count => {
		const w = mkPortDomNode('div', { class: 'au-port-nets' });
		w.__auAllTitle = 'ALL';
		for (let i = 0; i < count; i++) {
			const p = mkPortDomNode('span', { class: 'au-port-net-pill' }, 'N' + i);
			w.appendChild(p);
		}
		return w;
	};
	const fb3 = portCtx.__fit(mkFitWrap(3), 2);
	const fb4 = portCtx.__fit(mkFitWrap(4), 2);
	const fb5Wrap = mkFitWrap(5);
	const fb5 = portCtx.__fit(fb5Wrap, 2);
	assert(
		fb3.shown === 3 && fb3.hidden === 0 &&
		fb4.shown === 4 && fb4.hidden === 0 &&
		fb5.shown === 4 && fb5.hidden === 1 && fb5Wrap.querySelector('.au-port-net-more')?.textContent === '+1',
		'fitPortNetPills safely caps non-layout environments at 4 items without truncation errors'
	);

	// Simulated geometry check: >2 lines triggers +X trim until <= 2 lines
	const simWrap = mkFitWrap(6);
	simWrap.clientWidth = 180;
	simWrap.getBoundingClientRect = () => ({ width: 180, height: 48, top: 0, left: 0 });
	const assignSimRects = () => {
		const visible = simWrap.children.filter(c => !c.hidden && c.style.display !== 'none');
		visible.forEach((c, idx) => {
			const row = Math.floor(idx / 2);
			c.getBoundingClientRect = () => ({ width: 70, height: 20, top: 10 + row * 22, left: (idx % 2) * 80 });
		});
	};
	assignSimRects();
	for (const ch of simWrap.children) {
		const origHide = ch;
		Object.defineProperty(origHide, 'hidden', {
			get() { return origHide._h || false; },
			set(v) { origHide._h = !!v; assignSimRects(); }
		});
	}
	const origAppend = simWrap.appendChild.bind(simWrap);
	simWrap.appendChild = c => {
		const r = origAppend(c);
		assignSimRects();
		return r;
	};
	const simRes = portCtx.__fit(simWrap, 2);
	assert(
		simRes.lines <= 2 && simRes.shown === 3 && simRes.hidden === 3 && simWrap.querySelector('.au-port-net-more')?.textContent === '+3',
		'fitPortNetPills trims trailing pills into +X until real bounding-box row count is <= 2'
	);
}

// 8k. 0ms header.ut dual prehydration (shortcuts XSS/ordering/visibility + poll-ghost) & aurora-enhance/menu lifecycle VM tests
{
	const headerUtRaw = fs.readFileSync(path.join(ROOT, 'ucode/template/themes/aurora/header.ut'), 'utf8');
	assert(
		headerUtRaw.includes("data-au-poll-label=\"{{ entityencode(_('Refreshing'), true) }}\"") &&
		headerUtRaw.includes('aurora.topbar.shortcuts.v1') &&
		headerUtRaw.includes('aurora.topbar.pollpages.v1') &&
		headerUtRaw.includes('data-au-poll-ghost') &&
		headerUtRaw.includes('createElementNS'),
		'header.ut declares translated poll label, dual prehydration storage keys, and safe SVG DOM construction'
	);

	const headerAfterTop = headerUtRaw.slice(headerUtRaw.indexOf('</header>'));
	const scriptStart = headerAfterTop.indexOf('<script>') + 8;
	const scriptEnd = headerAfterTop.indexOf('</script>');
	const prehydrateJs = headerAfterTop.slice(scriptStart, scriptEnd);
	let prehydrateSyntaxOk = true;
	try {
		new Function(prehydrateJs);
	} catch (err) {
		prehydrateSyntaxOk = false;
		console.error('  [ERR] header.ut inline prehydrate JS syntax:', err.message);
	}
	assert(prehydrateSyntaxOk, 'header.ut inline prehydration script compiles as valid JS without ucode leakage');

	function runHeaderPrehydrateVm(opts = {}) {
		const storageMap = new Map(Object.entries(opts.storage || {}));
		const idMap = new Map();
		const docListeners = {};
		const matchSel = (el, sel) => {
			if (!el || el.nodeType !== 1) return false;
			return sel.split(',').some(p => {
				p = p.trim();
				if (p === '.au-topbar-right') return el.classList.contains('au-topbar-right');
				if (p === '.au-nav-link.active') return el.classList.contains('au-nav-link') && el.classList.contains('active');
				if (p === '.au-crumb-parent') return el.classList.contains('au-crumb-parent');
				if (p === '.au-crumb-current') return el.classList.contains('au-crumb-current');
				return false;
			});
		};
		const mkPreEl = (tag, attrs = {}, ns = null) => {
			const attrMap = Object.assign({}, attrs);
			const clsSet = new Set(String(attrMap.class || '').split(/\s+/).filter(Boolean));
			let txt = '';
			const el = {
				tagName: ns ? tag : tag.toUpperCase(),
				namespaceURI: ns || null,
				nodeType: 1,
				children: [],
				childNodes: [],
				parentNode: null,
				style: {},
				scrollTop: 0,
				classList: {
					add: (...xs) => xs.forEach(x => x && clsSet.add(x)),
					remove: (...xs) => xs.forEach(x => clsSet.delete(x)),
					contains: x => clsSet.has(x),
					toggle: (x, f) => (f == null ? (clsSet.has(x) ? clsSet.delete(x) : clsSet.add(x)) : (f ? clsSet.add(x) : clsSet.delete(x)))
				},
				appendChild(c) {
					if (!c) return c;
					if (c.parentNode) c.parentNode.removeChild(c);
					c.parentNode = el;
					el.childNodes.push(c);
					if (c.nodeType === 1) el.children.push(c);
					return c;
				},
				insertBefore(c, ref) {
					if (!c) return c;
					if (c.parentNode) c.parentNode.removeChild(c);
					const ci = ref ? el.childNodes.indexOf(ref) : -1;
					if (ci >= 0) el.childNodes.splice(ci, 0, c); else el.childNodes.push(c);
					if (c.nodeType === 1) {
						const ei = ref && ref.nodeType === 1 ? el.children.indexOf(ref) : -1;
						if (ei >= 0) el.children.splice(ei, 0, c); else el.children.push(c);
					}
					c.parentNode = el;
					return c;
				},
				removeChild(c) {
					const ci = el.childNodes.indexOf(c); if (ci >= 0) el.childNodes.splice(ci, 1);
					const ei = el.children.indexOf(c); if (ei >= 0) el.children.splice(ei, 1);
					c.parentNode = null;
					return c;
				},
				setAttribute(k, v) { attrMap[k] = String(v); if (k === 'id') idMap.set(String(v), el); },
				getAttribute(k) { return k === 'class' ? Array.from(clsSet).join(' ') : (Object.prototype.hasOwnProperty.call(attrMap, k) ? attrMap[k] : null); },
				hasAttribute(k) { return Object.prototype.hasOwnProperty.call(attrMap, k); },
				removeAttribute(k) { delete attrMap[k]; },
				addEventListener() {},
				getBoundingClientRect: () => ({ top: 0, bottom: 0, height: 0 }),
				querySelectorAll(sel) {
					const out = [];
					const walkAll = cur => { for (const ch of cur.children) { if (matchSel(ch, sel)) out.push(ch); walkAll(ch); } };
					walkAll(el);
					return out;
				},
				querySelector: sel => el.querySelectorAll(sel)[0] || null
			};
			if (attrMap.id) idMap.set(attrMap.id, el);
			Object.defineProperties(el, {
				id: { get: () => attrMap.id || '', set: v => { attrMap.id = String(v); idMap.set(String(v), el); } },
				className: { get: () => Array.from(clsSet).join(' '), set: v => { clsSet.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(x => clsSet.add(x)); } },
				firstChild: { get: () => el.childNodes[0] || null },
				textContent: { get: () => (el.children.length ? el.children.map(c => c.textContent).join('') : txt), set: v => { txt = String(v ?? ''); el.children = []; el.childNodes = []; } },
				innerHTML: {
					get: () => el._rawHtml || '',
					set: v => { el._rawHtml = String(v ?? ''); el.children = []; el.childNodes = []; }
				}
			});
			return el;
		};
		const docEl = mkPreEl('html', { lang: opts.lang || 'zh-cn' });
		const body = mkPreEl('body', { class: opts.loggedIn === false ? '' : 'logged-in', 'data-page': opts.dataPage || '' });
		const tbRight = mkPreEl('div', { class: 'au-topbar-right' });
		const cmdBtn = mkPreEl('button', { id: 'au-cmd-trigger', type: 'button' });
		const indicators = mkPreEl('div', { id: 'indicators', 'data-au-poll-label': opts.pollLabel || '刷新' });
		const picker = mkPreEl('div', { id: 'au-theme-picker' });
		tbRight.appendChild(cmdBtn);
		tbRight.appendChild(indicators);
		tbRight.appendChild(picker);
		body.appendChild(tbRight);
		docEl.appendChild(body);
		const doc = {
			documentElement: docEl,
			body,
			createElement: t => mkPreEl(t),
			createElementNS: (ns, t) => mkPreEl(t, {}, ns),
			getElementById: id => idMap.get(id) || null,
			querySelector: sel => docEl.querySelector(sel),
			addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); },
			dispatchEvent: ev => { (docListeners[ev.type] || []).forEach(fn => fn(ev)); }
		};
		docEl.lang = opts.lang || 'zh-cn';
		const sessionStorage = {
			getItem: k => (storageMap.has(k) ? storageMap.get(k) : null),
			setItem: (k, v) => storageMap.set(k, String(v))
		};
		const ctx = vm.createContext({
			document: doc,
			sessionStorage,
			requestAnimationFrame: null,
			Event: function (t) { this.type = t; },
			CustomEvent: function (t) { this.type = t; },
			JSON, Array, Object, String, Number, Math, RegExp, isNaN, isFinite
		});
		vm.runInContext(prehydrateJs, ctx);
		return { doc, tbRight, indicators, cmdBtn, storageMap };
	}

	const validNavCache = JSON.stringify({
		l: 'zh-cn',
		g: [{ k: 'network', t: '网络', i: '<path d="M4 5h16"/>', d: 'admin-network', s: [{ k: 'wizard_b', t: '向导B', h: '/cgi-bin/luci/admin/network/wizard_b', i: '<path d="M4 5h16"/>', d: 'admin-network-wizard_b' }, { k: 'wizard_a', t: '向导A', h: '/cgi-bin/luci/admin/network/wizard_a', i: '<path d="M4 5h16"/>', d: 'admin-network-wizard_a' }] }],
		a: [],
		t: { 'admin-network-wizard_b': ['网络', '向导B'], 'admin-network-wizard_a': ['网络', '向导A'] }
	});
	const scRes = runHeaderPrehydrateVm({
		lang: 'zh-cn',
		dataPage: 'admin-network-wizard_a',
		storage: {
			'aurora.nav.cache.v1': validNavCache,
			'aurora.topbar.shortcuts.v1': JSON.stringify([
				{ id: 'sc-second', h: '/cgi-bin/luci/admin/network/wizard_b', t: '第二入口', i: '<path d="M4 20 14 10"/><circle cx="12" cy="12" r="3"/>', d: 'admin-network-wizard_b', l: 'zh-cn', o: 20 },
				{ id: 'sc-first', h: '/cgi-bin/luci/admin/network/wizard_a', t: '首选向导', i: '<svg width="14" height="14" viewBox="0 0 24 24"><path d="M4 20 14 10"/></svg>', d: 'admin-network-wizard_a', l: 'zh-cn', o: 10 },
				{ id: 'sc-xss-script', h: '/cgi-bin/luci/admin/network/wizard_a', t: 'XSS1', i: '<script>alert(1)</script>', d: 'admin-network-wizard_a', l: 'zh-cn', o: 5 },
				{ id: 'sc-xss-on', h: '/cgi-bin/luci/admin/network/wizard_a', t: 'XSS2', i: '<path d="M0 0" onclick="alert(1)"/>', d: 'admin-network-wizard_a', l: 'zh-cn', o: 6 },
				{ id: 'sc-xss-svgon', h: '/cgi-bin/luci/admin/network/wizard_a', t: 'XSS3', i: '<svg onload="alert(1)"><path d="M0 0"/></svg>', d: 'admin-network-wizard_a', l: 'zh-cn', o: 7 },
				{ id: 'sc-xss-img', h: '/cgi-bin/luci/admin/network/wizard_a', t: 'XSS4', i: '<img src=x onerror="alert(1)"/>', d: 'admin-network-wizard_a', l: 'zh-cn', o: 8 },
				{ id: 'sc-bad-href', h: 'javascript:alert(1)', t: 'BadHref', i: '<path d="M0 0"/>', d: 'admin-network-wizard_a', l: 'zh-cn', o: 9 },
				{ id: 'sc-bad-proto', h: '//evil.example/x', t: 'BadProto', i: '<path d="M0 0"/>', d: 'admin-network-wizard_a', l: 'zh-cn', o: 9 },
				{ id: 'bad id!', h: '/cgi-bin/luci/admin/network/wizard_a', t: 'BadId', i: '<path d="M0 0"/>', d: 'admin-network-wizard_a', l: 'zh-cn', o: 9 },
				{ id: 'sc-other-lang', h: '/cgi-bin/luci/admin/network/wizard_a', t: 'EnOnly', i: '<path d="M0 0"/>', d: 'admin-network-wizard_a', l: 'en', o: 9 },
				{ id: 'sc-hidden-menu', h: '/cgi-bin/luci/admin/network/removed_plugin', t: 'Hidden', i: '<path d="M0 0"/>', d: 'admin-network-removed_plugin', l: 'zh-cn', o: 9 }
			])
		}
	});
	assert(
		scRes.tbRight.children.map(c => c.id || c.className).join(',') === 'sc-first,sc-second,au-cmd-trigger,indicators,au-theme-picker' &&
		scRes.tbRight.children[0].classList.contains('is-current') &&
		scRes.tbRight.children[0].getAttribute('aria-current') === 'page' &&
		scRes.tbRight.children[0].getAttribute('data-au-prehydrated') === '1' &&
		!scRes.tbRight.children[1].classList.contains('is-current') &&
		scRes.tbRight.children[0].children[0].children[0].namespaceURI === 'http://www.w3.org/2000/svg' &&
		scRes.tbRight.children[0].children[0].children[0].children[0].tagName === 'path' &&
		!scRes.tbRight.children[0].children[0].children[0]._rawHtml,
		'header.ut 0ms prehydration sorts shortcuts by order, marks active page, uses createElementNS SVG, and blocks XSS/bad-href/lang/unlisted entries'
	);

	// Poll-page whitelist & dynamic session override + immediate poll-start drop
	const pollWhite = ['admin-status-overview', 'admin-status-realtime-bandwidth', 'admin-status-logs-syslog', 'admin-status-channel_analysis', 'admin-system-system', 'admin-network-network', 'admin-network-wireless', 'admin-network-dhcp'];
	const pollStatic = ['admin-system-aurora', 'admin-network-firewall', 'admin-status-processes', 'admin-status-routes', 'admin-network-diagnostics'];
	assert(
		pollWhite.every(p => runHeaderPrehydrateVm({ dataPage: p }).indicators.children[0]?.getAttribute('data-au-poll-ghost') === '1') &&
		pollStatic.every(p => runHeaderPrehydrateVm({ dataPage: p }).indicators.children.length === 0),
		'header.ut mounts [data-au-poll-ghost] strictly on verified OpenWrt 25.12 polling routes and omits static routes'
	);
	const earlyPoll = runHeaderPrehydrateVm({ dataPage: 'admin-status-overview' });
	assert(earlyPoll.indicators.children.length === 1, 'header.ut mounts ghost synchronously before poll-start');
	earlyPoll.doc.dispatchEvent({ type: 'poll-start' });
	assert(earlyPoll.indicators.children.length === 0, 'header.ut one-shot poll-start listener removes ghost atomically even before aurora-enhance loads');
	assert(
		runHeaderPrehydrateVm({ dataPage: 'admin-network-custom_cap', storage: { 'aurora.topbar.pollpages.v1': JSON.stringify({ 'admin-network-custom_cap': true }) } }).indicators.children.length === 1 &&
		runHeaderPrehydrateVm({ dataPage: 'admin-status-overview', storage: { 'aurora.topbar.pollpages.v1': JSON.stringify({ 'admin-status-overview': false }) } }).indicators.children.length === 0,
		'header.ut respects dynamic aurora.topbar.pollpages.v1 true/false session overrides'
	);

	// aurora-enhance.js bindTopbarPrehydrationLifecycle + menu-aurora.js clearNavSessionCache
	const enhFullSrc = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-enhance.js'), 'utf8').replace(/^'require[^']*';\s*$/gm, '');
	function runLifecycleVm(opts = {}) {
		const storage = new Map(Object.entries(opts.storage || {}));
		const docListeners = {};
		const timers = [];
		const idMap = new Map();
		const mkLNode = (tag, attrs = {}, txt = '') => {
			const attrMap = Object.assign({}, attrs);
			const clsSet = new Set(String(attrMap.class || '').split(/\s+/).filter(Boolean));
			let rawTxt = txt || '';
			const el = {
				tagName: tag.toUpperCase(),
				nodeType: 1,
				children: [],
				childNodes: [],
				parentNode: null,
				style: {},
				classList: {
					add: (...xs) => xs.forEach(x => x && clsSet.add(x)),
					remove: (...xs) => xs.forEach(x => clsSet.delete(x)),
					contains: x => clsSet.has(x),
					toggle: (x, f) => (f == null ? (clsSet.has(x) ? clsSet.delete(x) : clsSet.add(x)) : (f ? clsSet.add(x) : clsSet.delete(x)))
				},
				appendChild(c) {
					if (!c) return c;
					if (c.parentNode) c.parentNode.removeChild(c);
					c.parentNode = el; el.childNodes.push(c); if (c.nodeType === 1) el.children.push(c);
					return c;
				},
				removeChild(c) {
					const ci = el.childNodes.indexOf(c); if (ci >= 0) el.childNodes.splice(ci, 1);
					const ei = el.children.indexOf(c); if (ei >= 0) el.children.splice(ei, 1);
					c.parentNode = null; return c;
				},
				setAttribute(k, v) { attrMap[k] = String(v); if (k === 'id') idMap.set(String(v), el); },
				getAttribute(k) { return k === 'class' ? Array.from(clsSet).join(' ') : (Object.prototype.hasOwnProperty.call(attrMap, k) ? attrMap[k] : null); },
				hasAttribute(k) { return Object.prototype.hasOwnProperty.call(attrMap, k); },
				removeAttribute(k) { delete attrMap[k]; },
				closest: () => null,
				matches: () => false,
				querySelectorAll(sel) {
					const out = [];
					const match = n => sel.split(',').some(s => {
						s = s.trim();
						if (s === '[data-au-poll-ghost]') return n.hasAttribute('data-au-poll-ghost');
						if (s === 'span[data-indicator="poll-status"]') return n.tagName === 'SPAN' && n.getAttribute('data-indicator') === 'poll-status';
						if (s === '.au-topbar-shortcut[data-au-prehydrated="1"]') return n.classList.contains('au-topbar-shortcut') && n.getAttribute('data-au-prehydrated') === '1';
						return false;
					});
					const walkAll = cur => { for (const ch of cur.children) { if (match(ch)) out.push(ch); walkAll(ch); } };
					walkAll(el);
					return out;
				},
				querySelector: sel => el.querySelectorAll(sel)[0] || null
			};
			if (attrMap.id) idMap.set(attrMap.id, el);
			Object.defineProperties(el, {
				id: { get: () => attrMap.id || '' },
				className: { get: () => Array.from(clsSet).join(' '), set: v => { clsSet.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(x => clsSet.add(x)); } },
				textContent: { get: () => rawTxt, set: v => { rawTxt = String(v ?? ''); } }
			});
			return el;
		};
		const docEl = mkLNode('html');
		const body = mkLNode('body', { 'data-page': opts.dataPage || 'admin-network-custom' });
		const tbRight = mkLNode('div', { class: 'au-topbar-right' });
		const indicators = mkLNode('div', { id: 'indicators' });
		const ghost = mkLNode('span', { 'data-au-poll-ghost': '1' }, '刷新');
		indicators.appendChild(ghost);
		if (opts.staleShortcut) {
			tbRight.appendChild(mkLNode('a', { id: 'stale-sc-btn', class: 'au-topbar-shortcut', 'data-au-prehydrated': '1' }, 'Old'));
		}
		tbRight.appendChild(indicators);
		body.appendChild(tbRight);
		docEl.appendChild(body);
		const doc = {
			documentElement: docEl, body,
			getElementById: id => {
				const found = idMap.get(id);
				if (!found) return null;
				let cur = found;
				while (cur) {
					if (cur === docEl) return found;
					cur = cur.parentNode;
				}
				return null;
			},
			querySelector: sel => docEl.querySelector(sel),
			querySelectorAll: sel => docEl.querySelectorAll(sel),
			addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); },
			dispatchEvent: ev => { (docListeners[ev.type] || []).forEach(fn => fn(ev)); }
		};
		const sessionStorage = {
			getItem: k => (storage.has(k) ? storage.get(k) : null),
			setItem: (k, v) => storage.set(k, String(v))
		};
		const win = { document: doc, sessionStorage, matchMedia: () => ({ matches: false }), addEventListener() {}, L: { loaded: false } };
		const ctx = vm.createContext({
			window: win, document: doc, self: win, sessionStorage, L: win.L,
			MutationObserver: function () { return { observe() {}, disconnect() {} }; },
			rpc: { declare: () => () => Promise.resolve({}) },
			baseclass: { extend: proto => proto },
			_: t => t, E: mkLNode, Node: function () {},
			setTimeout: (fn, ms) => { const id = timers.length + 1; timers.push({ id, fn, ms, cleared: false }); return id; },
			clearTimeout: id => { const t = timers.find(x => x.id === id); if (t) t.cleared = true; },
			Object, Array, String, Number, Boolean, Math, Date, RegExp, Promise, Map, Set, JSON, console
		});
		const proto = vm.runInContext('(function(){\n' + enhFullSrc + '\n})()', ctx);
		proto.bindTopbarPrehydrationLifecycle.call(proto);
		return { doc, indicators, tbRight, storage, timers, mkLNode };
	}

	const lcStart = runLifecycleVm({ dataPage: 'admin-network-custom' });
	const realPill = lcStart.mkLNode('span', { 'data-indicator': 'poll-status', 'data-style': 'active' }, '刷新');
	lcStart.indicators.appendChild(realPill);
	lcStart.doc.dispatchEvent({ type: 'poll-start' });
	const pollMap1 = JSON.parse(lcStart.storage.get('aurora.topbar.pollpages.v1') || '{}');
	assert(
		lcStart.indicators.querySelectorAll('[data-au-poll-ghost]').length === 0 &&
		lcStart.indicators.querySelectorAll('span[data-indicator="poll-status"]').length === 1 &&
		pollMap1['admin-network-custom'] === true,
		'aurora-enhance.js poll-start removes ghost without disturbing real poll-status and persists page as true'
	);

	const lcHeal = runLifecycleVm({
		dataPage: 'admin-network-wizard_x',
		staleShortcut: true,
		storage: {
			'aurora.topbar.pollpages.v1': JSON.stringify({ 'admin-network-wizard_x': true }),
			'aurora.topbar.shortcuts.v1': JSON.stringify([{ id: 'stale-sc-btn', h: '/cgi-bin/luci/x', t: 'Old' }, { id: 'keep-sc-btn', h: '/cgi-bin/luci/y', t: 'Keep' }])
		}
	});
	lcHeal.doc.dispatchEvent({ type: 'luci-loaded' });
	lcHeal.timers.forEach(t => { if (!t.cleared) t.fn(); });
	const pollMapHealed = JSON.parse(lcHeal.storage.get('aurora.topbar.pollpages.v1') || '{}');
	const scHealed = JSON.parse(lcHeal.storage.get('aurora.topbar.shortcuts.v1') || '[]');
	assert(
		lcHeal.indicators.querySelectorAll('[data-au-poll-ghost]').length === 0 &&
		pollMapHealed['admin-network-wizard_x'] === false &&
		!lcHeal.doc.getElementById('stale-sc-btn') &&
		scHealed.length === 1 && scHealed[0].id === 'keep-sc-btn',
		'aurora-enhance.js auto-heals unclaimed poll ghost (marks page false) and prunes stale prehydrated shortcuts after luci-loaded'
	);

	const lcStop = runLifecycleVm({ dataPage: 'admin-status-overview', storage: { 'aurora.topbar.pollpages.v1': JSON.stringify({ 'admin-status-overview': true }) } });
	lcStop.doc.dispatchEvent({ type: 'poll-stop' });
	assert(
		lcStop.indicators.querySelectorAll('[data-au-poll-ghost]').length === 0 &&
		JSON.parse(lcStop.storage.get('aurora.topbar.pollpages.v1') || '{}')['admin-status-overview'] === true,
		'aurora-enhance.js poll-stop cleans leftover ghost without overwriting true poll-page memory'
	);

	const menuSrc = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/menu-aurora.js'), 'utf8');
	const clrMatch = menuSrc.match(/var NAV_SCROLL_KEY[\s\S]*?function clearNavSessionCache\(\)\s*\{[\s\S]*?\n\}/);
	assert(clrMatch, 'Located menu-aurora.js clearNavSessionCache');
	const removedKeys = [];
	const clrCtx = vm.createContext({ sessionStorage: { removeItem: k => removedKeys.push(k) } });
	vm.runInContext(clrMatch[0] + '; clearNavSessionCache();', clrCtx);
	assert(
		removedKeys.includes('aurora.topbar.shortcuts.v1') && removedKeys.includes('aurora.topbar.pollpages.v1'),
		'menu-aurora.js clearNavSessionCache clears topbar shortcut & pollpages caches on logout'
	);
}

// 9. Translation catalog completeness & device-neutrality check (zh_Hans covers every msgid in aurora.pot)
const potText = fs.readFileSync(path.join(ROOT, 'po/templates/aurora.pot'), 'utf8');
const potIds = [...potText.matchAll(/^msgid "(.+)"$/gm)].map(m => m[1]);
const poText = fs.readFileSync(path.join(ROOT, 'po/zh_Hans/aurora.po'), 'utf8');
const poEntries = new Map([...poText.matchAll(/^msgid "(.+)"\nmsgstr "(.*)"$/gm)].map(m => [m[1], m[2]]));
const missingZh = potIds.filter(id => !poEntries.get(id));
assert(potIds.length >= 40 && missingZh.length === 0, `zh_Hans translation covers 100% of ${potIds.length} msgids (missing=${missingZh.length})`);
{
	const menuRaw = fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/menu-aurora.js'), 'utf8');
	const headerUtRaw = fs.readFileSync(path.join(ROOT, 'ucode/template/themes/aurora/header.ut'), 'utf8');
	assert(menuRaw.includes("_('Navigation')") && !menuRaw.includes("_('Router')"), 'menu-aurora.js uses device-neutral Navigation fallback instead of Router');
	assert(!/^msgid "Router"$/m.test(potText) && !/^msgid "Router"$/m.test(poText) && !poText.includes('路由器'), 'aurora.pot & zh_Hans/aurora.po contain zero router-specific wording');
	assert(headerUtRaw.includes('There is no password set on this router. Please configure a root password to protect the web interface.'), 'header.ut preserves upstream luci-base empty-password translation key');
}

// 10. Real Headless Browser CDP E2E (sandbox-login.html & sandbox.html all scenes + modals + Ctrl+K)
function findBrowserExecutable() {
	const candidates = [];
	if (process.env.AURORA_BROWSER_BIN) candidates.push(process.env.AURORA_BROWSER_BIN);
	if (process.platform === 'win32') {
		for (const rootDir of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean)) {
			candidates.push(
				path.join(rootDir, 'Google', 'Chrome', 'Application', 'chrome.exe'),
				path.join(rootDir, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
				path.join(rootDir, 'Chromium', 'Application', 'chrome.exe')
			);
		}
	} else if (process.platform === 'darwin') {
		candidates.push(
			'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
			'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
		);
	} else {
		for (const cmd of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable', 'msedge']) {
			try {
				const found = execFileSync('which', [cmd], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split('\n')[0];
				if (found) candidates.push(found);
			} catch {}
		}
	}
	return candidates.find(p => p && fs.existsSync(p)) || '';
}

function connectCdpWebSocket(wsUrl) {
	return new Promise((resolve, reject) => {
		const u = new URL(wsUrl);
		const key = crypto.randomBytes(16).toString('base64');
		const req = http.request({
			hostname: u.hostname,
			port: u.port,
			path: u.pathname + u.search,
			headers: {
				Connection: 'Upgrade',
				Upgrade: 'websocket',
				'Sec-WebSocket-Key': key,
				'Sec-WebSocket-Version': '13'
			}
		});
		req.on('error', reject);
		req.on('upgrade', (res, socket, head) => {
			let buf = Buffer.from(head);
			let nextId = 1;
			const pending = new Map();
			const evListeners = [];
			const sendFrame = (text) => {
				const payload = Buffer.from(text, 'utf8');
				const len = payload.length;
				const header = len < 126 ? Buffer.alloc(2) : (len < 65536 ? Buffer.alloc(4) : Buffer.alloc(10));
				header[0] = 0x81;
				if (len < 126) header[1] = 0x80 | len;
				else if (len < 65536) { header[1] = 0x80 | 126; header.writeUInt16BE(len, 2); }
				else { header[1] = 0x80 | 127; header.writeBigUInt64BE(BigInt(len), 2); }
				const mask = crypto.randomBytes(4);
				const masked = Buffer.allocUnsafe(len);
				for (let i = 0; i < len; i++) masked[i] = payload[i] ^ mask[i & 3];
				socket.write(Buffer.concat([header, mask, masked]));
			};
			socket.on('data', chunk => {
				buf = Buffer.concat([buf, chunk]);
				while (buf.length >= 2) {
					const b1 = buf[1] & 0x7f;
					let off = 2;
					let plen = b1;
					if (b1 === 126) { if (buf.length < 4) return; plen = buf.readUInt16BE(2); off = 4; }
					else if (b1 === 127) { if (buf.length < 10) return; plen = Number(buf.readBigUInt64BE(2)); off = 10; }
					const hasMask = (buf[1] & 0x80) !== 0;
					const total = off + (hasMask ? 4 : 0) + plen;
					if (buf.length < total) return;
					const opcode = buf[0] & 0x0f;
					const body = buf.subarray(off + (hasMask ? 4 : 0), total);
					buf = buf.subarray(total);
					if (opcode === 0x8) { socket.end(); return; }
					if (opcode !== 0x1) continue;
					const msg = JSON.parse(body.toString('utf8'));
					if (msg.id && pending.has(msg.id)) {
						const { res: rFn, rej: jFn } = pending.get(msg.id);
						pending.delete(msg.id);
						if (msg.error) jFn(new Error(msg.error.message || JSON.stringify(msg.error)));
						else rFn(msg.result);
					} else if (msg.method) {
						evListeners.forEach(fn => fn(msg));
					}
				}
			});
			const call = (method, params = {}) => new Promise((rFn, jFn) => {
				const id = nextId++;
				pending.set(id, { res: rFn, rej: jFn });
				sendFrame(JSON.stringify({ id, method, params }));
			});
			const evalJs = async (expression) => {
				const out = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
				if (out?.exceptionDetails) {
					const desc = out.exceptionDetails.exception?.description || out.exceptionDetails.text || 'Evaluation error';
					throw new Error(desc);
				}
				return out?.result?.value;
			};
			resolve({
				call,
				evalJs,
				onEvent: fn => evListeners.push(fn),
				close: () => { try { socket.destroy(); } catch {} }
			});
		});
		req.end();
	});
}

async function runBrowserE2E() {
	if (process.env.AURORA_SKIP_BROWSER === '1') {
		console.log('  [SKIP] Headless browser E2E skipped by AURORA_SKIP_BROWSER=1');
		return;
	}
	const browserBin = findBrowserExecutable();
	if (!browserBin) {
		if (process.env.AURORA_REQUIRE_BROWSER === '1') {
			assert(false, 'Headless browser executable available when AURORA_REQUIRE_BROWSER=1');
		} else {
			console.log('  [SKIP] Headless browser E2E skipped (no Chrome/Edge/Chromium found)');
		}
		return;
	}

	const MIME = {
		'.html': 'text/html; charset=utf-8',
		'.js': 'application/javascript; charset=utf-8',
		'.css': 'text/css; charset=utf-8',
		'.svg': 'image/svg+xml',
		'.po': 'text/plain; charset=utf-8',
		'.json': 'application/json; charset=utf-8'
	};
	const server = http.createServer((req, res) => {
		const rawUrl = req.url || '/';
		const urlObj = new URL(rawUrl, 'http://127.0.0.1');
		const urlPath = decodeURIComponent(urlObj.pathname);
		if (urlPath === '/favicon.ico') { res.writeHead(204); res.end(); return; }
		if (urlPath === '/__prehydrate_test') {
			const pg = String(urlObj.searchParams.get('page') || 'admin-status-overview').replace(/[^A-Za-z0-9_.-]/g, '');
			const lg = String(urlObj.searchParams.get('lang') || 'zh-cn').replace(/[^A-Za-z0-9_-]/g, '');
			const headerRaw = fs.readFileSync(path.join(ROOT, 'ucode/template/themes/aurora/header.ut'), 'utf8');
			const afterHdr = headerRaw.slice(headerRaw.indexOf('</header>'));
			const inlineJs = afterHdr.slice(afterHdr.indexOf('<script>') + 8, afterHdr.indexOf('</script>'));
			const html = `<!DOCTYPE html><html lang="${lg}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">`
				+ `<link rel="stylesheet" href="/htdocs/luci-static/aurora/css/cascade.css">`
				+ `<link rel="stylesheet" href="/htdocs/luci-static/resources/aurora/ui-kit.css">`
				+ `</head><body class="logged-in modal-overlay-active" data-page="${pg}">`
				+ `<div class="au-shell main"><div class="au-main-wrap main-right">`
				+ `<header class="au-topbar"><div class="au-topbar-left"><div class="au-breadcrumb" id="au-breadcrumb"><span class="au-crumb-current">Test</span></div></div>`
				+ `<div class="au-topbar-right">`
				+ `<button type="button" class="au-cmd-trigger" id="au-cmd-trigger"><span class="au-cmd-trigger-label">快捷跳转...</span><kbd class="au-kbd">Ctrl K</kbd></button>`
				+ `<div class="au-indicators status" id="indicators" data-au-poll-label="刷新"></div>`
				+ `<div class="au-theme-picker" id="au-theme-picker"><button type="button" class="au-icon-btn" id="au-theme-toggle">T</button></div>`
				+ `</div></header>`
				+ `<script>${inlineJs}</script>`
				+ `<div id="maincontent"><div id="view"></div></div>`
				+ `</div></div>`
				+ `<div id="modal_overlay"><div class="modal"><h4>Preview</h4><div class="au-prev-wrap"><p>Detail</p></div>`
				+ `<div class="au-ui-kit au-action-bar align-end"><button type="button" class="btn cbi-button">Cancel</button><button type="button" class="btn cbi-button cbi-button-positive">Apply</button></div>`
				+ `</div></div>`
				+ `<script>window.L={loaded:false,env:{dispatchpath:['admin','status','overview']},require:function(){return Promise.resolve([]);},url:function(p){return '/cgi-bin/luci/'+p;}};window._=function(s){return s;};window.E=function(t,a,c){var e=document.createElement(t);if(a)Object.keys(a).forEach(function(k){if(a[k]!=null)e.setAttribute(k,String(a[k]));});if(Array.isArray(c))c.forEach(function(x){e.appendChild(typeof x==='string'?document.createTextNode(x):x);});else if(c!=null)e.appendChild(typeof c==='string'?document.createTextNode(c):c);return e;};window.baseclass={extend:function(p){return function(){Object.assign(this,p);if(this.__init__)this.__init__();};}};window.rpc={declare:function(){return function(){return Promise.resolve({});};}};`
				+ fs.readFileSync(path.join(ROOT, 'htdocs/luci-static/resources/aurora-enhance.js'), 'utf8').replace(/^'require[^']*';\s*$/gm, '').replace(/return baseclass\.extend/, 'window.__auEnhCls = baseclass.extend')
				+ `new window.__auEnhCls();</script></body></html>`;
			res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
			res.end(html);
			return;
		}
		const filePath = path.resolve(ROOT, '.' + urlPath);
		if (!filePath.startsWith(ROOT + path.sep) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
			res.writeHead(404); res.end('Not Found'); return;
		}
		res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
		fs.createReadStream(filePath).pipe(res);
	});
	await new Promise(r => server.listen(0, '127.0.0.1', r));
	const baseUrl = `http://127.0.0.1:${server.address().port}`;
	const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aurora-cdp-'));
	let proc = null;
	let cdp = null;

	try {
		const args = [
			'--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
			'--disable-background-networking', '--disable-extensions', '--window-size=1440,900',
			'--remote-debugging-port=0', `--user-data-dir=${userDataDir}`
		];
		if (process.platform === 'linux') args.push('--no-sandbox', '--disable-dev-shm-usage');
		args.push('about:blank');

		proc = spawn(browserBin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
		const wsEndpoint = await new Promise((resolve, reject) => {
			let errBuf = '';
			const timer = setTimeout(() => reject(new Error(`Timeout waiting for browser DevTools endpoint: ${errBuf}`)), 15000);
			proc.stderr.on('data', d => {
				errBuf += d.toString();
				const m = errBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
				if (m) { clearTimeout(timer); resolve(m[1]); }
			});
			proc.on('exit', code => { clearTimeout(timer); reject(new Error(`Browser exited early (${code}): ${errBuf}`)); });
		});

		const debugPort = new URL(wsEndpoint).port;
		const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
		const pageTarget = targets.find(t => t.type === 'page' && t.webSocketDebuggerUrl) || targets[0];
		cdp = await connectCdpWebSocket(pageTarget.webSocketDebuggerUrl);

		const pageErrors = [];
		const consoleErrors = [];
		cdp.onEvent(msg => {
			if (msg.method === 'Runtime.exceptionThrown') {
				const d = msg.params?.exceptionDetails;
				pageErrors.push(d?.exception?.description || d?.text || 'Uncaught exception');
			} else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
				const txt = (msg.params.args || []).map(a => a.value || a.description || '').join(' ');
				consoleErrors.push(txt || 'console.error');
			} else if (msg.method === 'Log.entryAdded' && msg.params?.entry?.level === 'error') {
				consoleErrors.push(msg.params.entry.text || 'Log error');
			}
		});
		await cdp.call('Runtime.enable');
		await cdp.call('Log.enable');
		await cdp.call('Page.enable');

		// Test sandbox-login.html
		await cdp.call('Page.navigate', { url: `${baseUrl}/tests/sandbox-login.html` });
		for (let i = 0; i < 60; i++) {
			if (await cdp.evalJs("!!document.querySelector('.au-login-card') && document.readyState === 'complete'")) break;
			await new Promise(r => setTimeout(r, 50));
		}
		// CSS Borders 4 / Chromium serializes keyword `round` as `superellipse(1)` (distinct from `superellipse(1.6)`/`squircle`)
		const isRoundCs = v => /^(?:round|superellipse\(1(?:\.0+)?\))(?:\s+(?:round|superellipse\(1(?:\.0+)?\)))*$/i.test(String(v || '').trim());
		const loginRes = await cdp.evalJs(`(() => {
			const card = document.querySelector('.au-login-card');
			const logo = document.querySelector('.au-login-logo');
			const eye = document.getElementById('au-pwd-eye');
			const toggle = document.getElementById('au-login-theme-toggle');
			if (eye) eye.click();
			if (toggle) toggle.click();
			const supportsCornerShape = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('corner-shape', 'superellipse(1.6)');
			const logoCs = logo ? getComputedStyle(logo) : null;
			return {
				hasCard: !!card,
				hasLogo: !!logo,
				darkActive: document.documentElement.classList.contains('au-dark'),
				supportsCornerShape: !!supportsCornerShape,
				logoRadius: logoCs ? logoCs.borderRadius : '',
				logoShape: logoCs ? logoCs.getPropertyValue('corner-shape') : ''
			};
		})()`);
		assert(
			loginRes && loginRes.hasCard && loginRes.darkActive && pageErrors.length === 0 && consoleErrors.length === 0,
			`Headless browser renders sandbox-login.html cleanly with zero errors (errors=${pageErrors.length + consoleErrors.length})`
		);
		assert(
			loginRes && loginRes.hasLogo && loginRes.logoRadius === '25%' && (!loginRes.supportsCornerShape || isRoundCs(loginRes.logoShape)),
			`Headless browser preserves 25% round corner-shape on .au-login-logo (supported=${loginRes?.supportsCornerShape}, radius=${loginRes?.logoRadius}, shape=${loginRes?.logoShape})`
		);

		// Test sandbox.html across all scenes, modals, and Ctrl+K palette
		await cdp.call('Page.navigate', { url: `${baseUrl}/tests/sandbox.html` });
		let booted = false;
		for (let i = 0; i < 160; i++) {
			if (pageErrors.length > 0) break;
			if (await cdp.evalJs('window.__sandboxBootDone === true')) { booted = true; break; }
			await new Promise(r => setTimeout(r, 50));
		}
		assert(booted && pageErrors.length === 0, `Headless browser boots sandbox.html without runtime exceptions (booted=${booted}, pageErrors=${pageErrors.join(' | ')})`);

		// Multi-viewport adaptive port grid E2E (1440px, 1280px, 240px narrow, 820px tablet, 390px mobile) + tooltip portal
		const portViewports = [
			{ label: 'desktop-1440-compact', width: 1440, height: 900, mobile: false, compactSidebar: true, expectCompactGain: true },
			{ label: 'desktop-1440', width: 1440, height: 900, mobile: false, compactSidebar: false },
			{ label: 'desktop-1280', width: 1280, height: 800, mobile: false, compactSidebar: false },
			{ label: 'narrow-240', width: 1280, height: 800, mobile: false, compactSidebar: false, gridWidthPx: 240 },
			{ label: 'tablet-820', width: 820, height: 1024, mobile: false, compactSidebar: false },
			{ label: 'mobile-390', width: 390, height: 844, mobile: true, compactSidebar: false, expectFull4: true }
		];
		await cdp.evalJs("(() => { const mw = document.querySelector('.au-main-wrap'); if (mw) mw.style.transition = 'none'; })()");
		for (const vp of portViewports) {
			await cdp.call('Emulation.setDeviceMetricsOverride', {
				width: vp.width,
				height: vp.height,
				deviceScaleFactor: 1,
				mobile: vp.mobile
			});
			await cdp.evalJs(`(() => {
				document.documentElement.classList.toggle('au-sidebar-compact', ${vp.compactSidebar ? 'true' : 'false'});
				const grid = document.querySelector('#scene-overview .au-port-grid');
				if (grid) grid.style.width = ${vp.gridWidthPx ? JSON.stringify(vp.gridWidthPx + 'px') : '""'};
				void document.body.offsetHeight;
				window.dispatchEvent(new Event('resize'));
			})()`);
			await new Promise(r => setTimeout(r, 200));
			const vpRes = await cdp.evalJs(`(async () => {
				await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
				await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
				const countLines = wrap => {
					const vis = Array.from(wrap.children).filter(el => !el.hidden && getComputedStyle(el).display !== 'none');
					const tops = [];
					for (const el of vis) {
						const top = el.getBoundingClientRect().top;
						if (!tops.some(t => Math.abs(t - top) <= 4)) tops.push(top);
					}
					return tops.length;
				};
				const cards = Array.from(document.querySelectorAll('#scene-overview .au-port-grid > .ifacebox'));
				const details = cards.map(card => {
					const nameEl = card.querySelector(':scope > .ifacebox-head:not(.cbi-tooltip-container)');
					const speedEl = card.querySelector(':scope > .au-port-body > .au-port-speed');
					const netsEl = card.querySelector(':scope > .au-port-nets');
					const visPills = netsEl ? Array.from(netsEl.querySelectorAll('.au-port-net-pill:not(.au-port-net-more)')).filter(p => !p.hidden && getComputedStyle(p).display !== 'none') : [];
					const moreEl = netsEl ? netsEl.querySelector('.au-port-net-more') : null;
					const moreVis = !!(moreEl && !moreEl.hidden && getComputedStyle(moreEl).display !== 'none');
					return {
						port: nameEl ? nameEl.textContent.trim() : '',
						tone: card.getAttribute('data-au-net-tone'),
						lines: netsEl ? countLines(netsEl) : 0,
						visLabels: visPills.map(p => p.textContent.trim()),
						moreText: moreVis ? moreEl.textContent.trim() : '',
						nameTrunc: nameEl ? nameEl.scrollWidth > nameEl.clientWidth + 1 : false,
						speedTrunc: speedEl ? speedEl.scrollWidth > speedEl.clientWidth + 1 : false
					};
				});
				return { details };
			})()`);
			const wanCard = vpRes.details.find(d => d.port === 'wan');
			const wan2Card = vpRes.details.find(d => d.port === 'wan2');
			const sfpCard = vpRes.details.find(d => d.port === 'sfp0');
			const allTwoLines = vpRes.details.every(d => d.lines <= 2 && !d.nameTrunc && !d.speedTrunc);
			const compactCheck = !vp.expectCompactGain || (
				wanCard && wanCard.visLabels.join(',') === 'WAN,WAN6,MODEM' && !wanCard.moreText &&
				wan2Card && (
					(wan2Card.visLabels.join(',') === 'WAN,WAN6,IPTV,MODEM' && !wan2Card.moreText) ||
					(wan2Card.visLabels.join(',') === 'WAN,WAN6,IPTV' && wan2Card.moreText === '+1')
				)
			);
			const fullCheck = !vp.expectFull4 || (
				wanCard && wanCard.visLabels.join(',') === 'WAN,WAN6,MODEM' && !wanCard.moreText &&
				wan2Card && wan2Card.visLabels.join(',') === 'WAN,WAN6,IPTV,MODEM' && !wan2Card.moreText
			);
			assert(
				allTwoLines &&
				wanCard && wanCard.tone === 'blue' && wanCard.visLabels[0] === 'WAN' &&
				wan2Card && wan2Card.tone === 'blue' && wan2Card.visLabels[0] === 'WAN' &&
				sfpCard && /^\+\d+$/.test(sfpCard.moreText) &&
				compactCheck && fullCheck,
				`Viewport ${vp.label} keeps <=2 port pill lines, zero port/speed truncation, wan blue lock, and adaptive +X (wan=${wanCard?.visLabels.join('+')}${wanCard?.moreText}, wan2=${wan2Card?.visLabels.join('+')}${wan2Card?.moreText}, sfp0=${sfpCard?.visLabels.join('+')}${sfpCard?.moreText})`
			);
		}
		await cdp.call('Emulation.clearDeviceMetricsOverride');
		await cdp.evalJs(`(() => {
			document.documentElement.classList.remove('au-sidebar-compact');
			const mw = document.querySelector('.au-main-wrap');
			if (mw) mw.style.transition = '';
			const grid = document.querySelector('#scene-overview .au-port-grid');
			if (grid) grid.style.width = '';
		})()`);
		await new Promise(r => setTimeout(r, 80));

		const tipPortalRes = await cdp.evalJs(`(async () => {
			const wan2 = Array.from(document.querySelectorAll('#scene-overview .au-port-grid > .ifacebox')).find(b => b.querySelector(':scope > .ifacebox-head:not(.cbi-tooltip-container)')?.textContent.trim() === 'wan2');
			const trig = wan2 ? wan2.querySelector(':scope > .ifacebox-head.cbi-tooltip-container') : null;
			if (!trig) return { ok: false };
			trig.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
			await new Promise(r => setTimeout(r, 20));
			const portal = document.getElementById('au-tip-portal');
			const devs = portal ? Array.from(portal.querySelectorAll('.au-port-tip-dev')).map(el => el.textContent.trim()) : [];
			const hasTipClass = !!(portal && portal.classList.contains('au-port-net-tip') && !portal.hasAttribute('hidden'));
			trig.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
			return { ok: hasTipClass && devs.join(',') === 'wan.1007,@wan,wan.99,wan.4090', devs, hasTipClass };
		})()`);
		assert(
			tipPortalRes && tipPortalRes.ok,
			`Headless browser renders enhanced port network tooltip portal with ordered sub-device badges (${tipPortalRes?.devs?.join(', ') || 'none'})`
		);

		// Dark mode overview sanity pass
		await cdp.evalJs(`document.documentElement.classList.add('au-dark')`);
		await new Promise(r => setTimeout(r, 30));
		await cdp.evalJs(`document.documentElement.classList.remove('au-dark')`);

		const e2eRes = await cdp.evalJs(`(async () => {
			const wait = ms => new Promise(r => setTimeout(r, ms));
			const navSvgs = Array.from(document.querySelectorAll('#au-nav-mount svg'));
			const badNavSvgs = navSvgs.filter(s => !s.children.length || s.outerHTML.includes('undefined')).length;
			const requiredNav = ['rtp2httpd', 'udpxy', 'pon', 'wan_iptv_wizard'].every(k => !!document.querySelector('#au-nav-mount [data-nav-key="' + k + '"]'));
			const bentoCount = document.querySelectorAll('#scene-overview .au-bento-card').length;
			const portGrids = document.querySelectorAll('#scene-overview .au-port-grid').length;
			const ovSections = document.querySelectorAll('#scene-overview .au-ov-section').length;

			const scenes = Array.from(document.querySelectorAll('.sandbox-bar [data-sb]'));
			for (const btn of scenes) { btn.click(); await wait(15); }

			const fwBtn = document.querySelector('.sandbox-bar [data-sb="firewall"]');
			if (fwBtn) { fwBtn.click(); await wait(20); }
			const zoneCount = document.querySelectorAll('.zonebadge[data-au-net-tone]').length;

			const ifBtn = document.querySelector('.sandbox-bar [data-sb="interfaces"]');
			if (ifBtn) { ifBtn.click(); await wait(20); }
			const ifacePills = document.querySelectorAll('#scene-interfaces .au-iface-dev-pill').length;

			const wBtn = document.querySelector('.sandbox-bar [data-sb="wireless"]');
			if (wBtn) { wBtn.click(); await wait(20); }
			const radioCards = document.querySelectorAll('#scene-wireless .au-radio-card').length;

			const ukBtn = document.querySelector('.sandbox-bar [data-sb="uikit"]');
			if (ukBtn) { ukBtn.click(); await wait(20); }
			const heroCount = document.querySelectorAll('#hero-mount .au-hero').length;
			const wfSteps = document.querySelectorAll('#wf-mount .au-wf-step').length;

			for (const mk of ['uci', 'cbi', 'wifi-2g', 'iface', 'custom']) {
				openModalDemo(mk);
				await wait(15);
			}
			document.body.classList.remove('modal-overlay-active');
			Array.from(document.querySelectorAll('#modal_overlay > .modal')).forEach(m => { m.style.display = 'none'; });

			const cmdBtn = document.getElementById('au-cmd-trigger');
			let cmdSvgsBad = -1, rtpCmdCount = 0;
			if (cmdBtn) {
				cmdBtn.click();
				await wait(20);
				const inp = document.querySelector('.au-cmd-input');
				if (inp) {
					inp.value = 'rtp2httpd';
					inp.dispatchEvent(new Event('input', { bubbles: true }));
					await wait(15);
				}
				const cmdSvgs = Array.from(document.querySelectorAll('.au-cmd-item svg'));
				rtpCmdCount = document.querySelectorAll('.au-cmd-item').length;
				cmdSvgsBad = cmdSvgs.filter(s => !s.children.length || s.outerHTML.includes('undefined')).length;
			}

			const ovBtn = document.querySelector('.sandbox-bar [data-sb="overview"]');
			if (ovBtn) { ovBtn.click(); await wait(15); }
			const csStyle = document.createElement('style');
			csStyle.textContent = '.ext-test-spinner{display:inline-block;width:26px;height:26px;border:3px solid currentColor;border-radius:50%}.ext-test-pill{display:inline-block;padding:2px 8px;border-radius:999px}';
			document.head.appendChild(csStyle);
			const testModal = document.querySelector('#modal_overlay > .modal');
			const host = testModal || document.body;
			const extSpin = document.createElement('span');
			extSpin.className = 'ext-test-spinner';
			const extPill = document.createElement('span');
			extPill.className = 'ext-test-pill';
			extPill.textContent = 'OK';
			const themeSpin = document.createElement('span');
			themeSpin.className = 'spinning';
			themeSpin.textContent = 'Wait';
			const themeBar = document.createElement('div');
			themeBar.className = 'cbi-progressbar';
			themeBar.appendChild(document.createElement('div'));
			host.appendChild(extSpin);
			host.appendChild(extPill);
			host.appendChild(themeSpin);
			host.appendChild(themeBar);
			const supportsCornerShape = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('corner-shape', 'superellipse(1.6)');
			const cbiSec = document.querySelector('.cbi-section');
			const brandLogo = document.querySelector('.au-brand-logo');
			const brandLogoCs = brandLogo ? getComputedStyle(brandLogo) : null;
			const cornerCheck = {
				supported: !!supportsCornerShape,
				extSpinRadius: getComputedStyle(extSpin).borderRadius,
				extSpinShape: getComputedStyle(extSpin).getPropertyValue('corner-shape'),
				extPillShape: getComputedStyle(extPill).getPropertyValue('corner-shape'),
				themeSpinBeforeShape: getComputedStyle(themeSpin, '::before').getPropertyValue('corner-shape'),
				themeBarFillShape: getComputedStyle(themeBar.firstChild).getPropertyValue('corner-shape'),
				cbiSecShape: cbiSec ? getComputedStyle(cbiSec).getPropertyValue('corner-shape') : '',
				brandLogoRadius: brandLogoCs ? brandLogoCs.borderRadius : '',
				brandLogoShape: brandLogoCs ? brandLogoCs.getPropertyValue('corner-shape') : ''
			};
			extSpin.remove(); extPill.remove(); themeSpin.remove(); themeBar.remove(); csStyle.remove();

			return {
				sceneCount: scenes.length, navSvgCount: navSvgs.length, badNavSvgs, requiredNav,
				bentoCount, portGrids, ovSections, zoneCount, ifacePills, radioCards,
				heroCount, wfSteps, rtpCmdCount, cmdSvgsBad, cornerCheck
			};
		})()`);
		const cc = e2eRes?.cornerCheck;
		const cornerOk = cc && (
			cc.supported
				? (isRoundCs(cc.extSpinShape) && isRoundCs(cc.extPillShape) && isRoundCs(cc.themeSpinBeforeShape) && isRoundCs(cc.themeBarFillShape) && /superellipse\(1\.6\)/i.test(cc.cbiSecShape))
				: (cc.extSpinRadius === '50%')
		);
		assert(
			cornerOk,
			`Headless browser preserves round corner-shape on external/plugin 50%/999px elements and theme spinners while applying superellipse to cards (supported=${cc?.supported}, extSpin=${cc?.extSpinShape || cc?.extSpinRadius}, extPill=${cc?.extPillShape}, themeSpin=${cc?.themeSpinBeforeShape}, bar=${cc?.themeBarFillShape}, section=${cc?.cbiSecShape})`
		);
		assert(
			cc && cc.brandLogoRadius === '25%' && (!cc.supported || isRoundCs(cc.brandLogoShape)),
			`Headless browser preserves 25% round corner-shape on sidebar .au-brand-logo (supported=${cc?.supported}, radius=${cc?.brandLogoRadius}, shape=${cc?.brandLogoShape})`
		);
		assert(
			e2eRes &&
			e2eRes.navSvgCount > 10 && e2eRes.badNavSvgs === 0 && e2eRes.requiredNav &&
			e2eRes.bentoCount >= 4 && e2eRes.portGrids >= 1 && e2eRes.ovSections >= 4 &&
			e2eRes.zoneCount >= 4 && e2eRes.ifacePills >= 1 && e2eRes.radioCards >= 1 &&
			e2eRes.heroCount === 1 && e2eRes.wfSteps >= 4 &&
			e2eRes.rtpCmdCount >= 1 && e2eRes.cmdSvgsBad === 0 &&
			pageErrors.length === 0 && consoleErrors.length === 0,
			`Headless browser sandbox.html full E2E passed across ${e2eRes?.sceneCount || 0} scenes, 5 modals, Ctrl+K, nav SVGs (${e2eRes?.navSvgCount}), UIKit, and zero errors (pageErrors=${pageErrors.join(' | ')}, consoleErrors=${consoleErrors.join(' | ')})`
		);

		// Real browser DDNS Plan A layout, CSS-order drag-handle, & 5s poll_status() idempotency across 1440px / 820px / 390px + dark mode
		await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
		const ddnsDeskRes = await cdp.evalJs(`(async () => {
			switchScene('ddns', 'admin-services-ddns', '服务', '动态 DNS', 'ddns');
			await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
			const tbl = document.querySelector('#cbi-ddns-service .table');
			const ths = tbl ? Array.from(tbl.querySelectorAll('.tr.cbi-section-table-titles > .th')) : [];
			const row1 = tbl ? tbl.querySelector('[data-sid="myddns_ipv4"]') : null;
			const row2 = tbl ? tbl.querySelector('[data-sid="myddns_ipv6"]') : null;
			const acts1 = row1 ? Array.from(row1.querySelectorAll('.td.cbi-section-actions > div > button')) : [];
			const dragBtn = row1 ? row1.querySelector('.td.cbi-section-actions .drag-handle') : null;
			const editBtn = row1 ? row1.querySelector('.td.cbi-section-actions .cbi-button-edit') : null;
			const remBtn = row1 ? row1.querySelector('.td.cbi-section-actions .cbi-button-remove') : null;
			const dragIdx = acts1.indexOf(dragBtn);
			const editIdx = acts1.indexOf(editBtn);
			const dragRect = dragBtn ? dragBtn.getBoundingClientRect() : null;
			const remRect = remBtn ? remBtn.getBoundingClientRect() : null;
			const schedKeys1 = row1 ? Array.from(row1.querySelectorAll('.au-ddns-sched-k')).map(x => x.textContent.trim()) : [];

			document.documentElement.classList.add('au-dark');
			await new Promise(r => requestAnimationFrame(r));
			const darkBg = row1 ? getComputedStyle(row1.querySelector('.au-ddns-ip')).backgroundColor : '';
			document.documentElement.classList.remove('au-dark');

			// Simulate upstream 5s poll_status() innerHTML overwrite
			if (row1) {
				row1.querySelector('[data-name="_cfg_status"]').innerHTML = '<b>Running</b> : 9001';
				row1.querySelector('[data-name="_cfg_detail_ip"]').innerHTML = 'edge.example.com<br />配置错误';
				row1.querySelector('[data-name="_cfg_update"]').innerHTML = '2026-12-04 11:25:00<br />2026-12-04 11:35:00<br />已停止';
			}
			await new Promise(r => setTimeout(r, 160));
			await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

			const pollOk = !!(row1 &&
				row1.querySelectorAll('.au-ddns-st').length === 1 &&
				row1.querySelector('.au-ddns-pid')?.textContent.trim() === 'PID 9001' &&
				row1.querySelectorAll('.au-ddns-host-wrap').length === 1 &&
				row1.querySelector('.au-ddns-ip.is-err') &&
				row1.querySelectorAll('.au-ddns-sched').length === 1 &&
				row1.querySelectorAll('.au-ddns-sched-v.is-muted').length === 1);

			return {
				hasTbl: !!(tbl && tbl.classList.contains('au-ddns-table')),
				headersClean: ths.length === 6 && ths[2].textContent.trim() === '域名 / 解析 IP' && ths[4].textContent.trim() === '更新调度' && ths[5].textContent.trim() === '操作' && !ths.some(h => h.querySelector('br') || h.textContent.includes('|')),
				row1Pid: row1?.querySelector('.au-ddns-pid')?.textContent.trim() || '',
				row2MutedCnt: row2 ? row2.querySelectorAll('.au-ddns-sched-v.is-muted').length : 0,
				row2EmptyIp: !!(row2 && row2.querySelector('.au-ddns-ip.is-empty')),
				schedKeysOk: schedKeys1.join(',') === '上次,验证,下次',
				dragOrderOk: dragIdx >= 0 && editIdx > dragIdx && dragRect && remRect && dragRect.left >= remRect.right - 1,
				hasDarkBg: !!darkBg && darkBg !== 'rgba(0, 0, 0, 0)',
				pollOk
			};
		})()`);
		assert(
			ddnsDeskRes && ddnsDeskRes.hasTbl && ddnsDeskRes.headersClean && ddnsDeskRes.schedKeysOk && ddnsDeskRes.dragOrderOk && ddnsDeskRes.row2EmptyIp && ddnsDeskRes.row2MutedCnt === 3 && ddnsDeskRes.hasDarkBg && ddnsDeskRes.pollOk,
			`Headless browser DDNS Plan A renders single-line headers, structured host/IP/schedule cells, rightmost CSS drag-handle, and idempotent 5s poll redraw (${JSON.stringify(ddnsDeskRes)})`
		);

		for (const ddnsVp of [
			{ label: 'narrow-desktop-1200', width: 1200, height: 900, mobile: false, expectScroll: true },
			{ label: 'tablet-820', width: 820, height: 1024, mobile: false, expectScroll: true },
			{ label: 'mobile-390', width: 390, height: 844, mobile: true, expectScroll: false }
		]) {
			await cdp.call('Emulation.setDeviceMetricsOverride', { width: ddnsVp.width, height: ddnsVp.height, deviceScaleFactor: 1, mobile: ddnsVp.mobile });
			await new Promise(r => setTimeout(r, 280));
			const vpDdns = await cdp.evalJs(`(async () => {
				await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
				const sec = document.getElementById('cbi-ddns-service');
				const tbl = sec ? sec.querySelector('.table') : null;
				const row1 = sec ? sec.querySelector('[data-sid="myddns_ipv4"]') : null;
				const dragBtn = row1 ? row1.querySelector('.drag-handle') : null;
				const remBtn = row1 ? row1.querySelector('.cbi-button-remove') : null;
				const ipTd = row1 ? row1.querySelector('[data-name="_cfg_detail_ip"]') : null;
				const updTd = row1 ? row1.querySelector('[data-name="_cfg_update"]') : null;
				const overflowX = tbl ? getComputedStyle(tbl).overflowX : '';
				let dragReachable = true;
				if (tbl && ${ddnsVp.expectScroll ? 'true' : 'false'}) {
					tbl.scrollLeft = tbl.scrollWidth;
					await new Promise(r => requestAnimationFrame(r));
					const tr = tbl.getBoundingClientRect();
					dragReachable = !!(dragBtn && dragBtn.getBoundingClientRect().right <= tr.right + 1.5);
					tbl.scrollLeft = 0;
				}
				return {
					noSecOverflow: !!sec && sec.scrollWidth <= sec.clientWidth + 1,
					scrollOk: ${ddnsVp.expectScroll ? "overflowX === 'auto' && dragReachable" : 'true'},
					dragRightmost: !!(dragBtn && remBtn && dragBtn.getBoundingClientRect().left >= remBtn.getBoundingClientRect().right - 1),
					titlesClean: ipTd?.getAttribute('data-title') === '域名 / 解析 IP' && updTd?.getAttribute('data-title') === '更新调度'
				};
			})()`);
			assert(
				vpDdns && vpDdns.noSecOverflow && vpDdns.scrollOk && vpDdns.dragRightmost && vpDdns.titlesClean,
				`Headless browser DDNS viewport ${ddnsVp.label} stays unclipped with clean data-title and rightmost drag-handle (${JSON.stringify(vpDdns)})`
			);
		}

		// Real browser N-20261204-02 geometric spacing assertions (desktop 1440px)
		await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
		await new Promise(r => setTimeout(r, 280));
		const spacingRes = await cdp.evalJs(`(async () => {
			switchScene('uikit', 'admin-services-uikit_demo', '服务', 'UI-Kit 组件库', 'uikit_demo');
			const shell = document.getElementById('uikit-page-shell');
			const UIKit = window.__sandboxUIKit;
			const probe = document.createElement('div');
			probe.id = 'au-n02-probe';
			shell.appendChild(probe);

			const hiddenTop = E('div', { hidden: '' }, ['HiddenTop']);
			const kv = UIKit.createKeyValueList([{ label: 'Addr', value: '198.51.100.1', mono: true }]);
			const note1 = E('p', { 'class': 'au-page-note' }, ['Note 1']);
			const note2 = E('p', { 'class': 'au-page-note' }, ['Note 2']);
			const hiddenMid = E('div', { 'class': 'hidden' }, ['HiddenMid']);
			const f1 = UIKit.createFormField({ label: 'Field 1', input: E('input', { type: 'text' }) });
			const f2 = UIKit.createFormField({ label: 'Field 2', input: E('input', { type: 'text' }) });
			const card = UIKit.createCard({ title: 'Spacing Probe', body: [hiddenTop, kv, note1, note2, hiddenMid, f1, f2] });

			const d1 = E('p', { 'class': 'au-page-note' }, ['Disc Note 1']);
			const hiddenD = E('div', { hidden: '' }, ['HiddenDisc']);
			const d2 = E('p', { 'class': 'au-page-note' }, ['Disc Note 2']);
			const disc = UIKit.createDisclosure({ open: true, summary: 'Disc Probe', content: [d1, hiddenD, d2] });

			const chipEl = E('span', { 'class': 'au-mono-chip' }, ['02:00:5E:10:00:01']);
			const chipAct = UIKit.createInlineAction({ prefix: chipEl, label: 'Use address' });
			const punctAct = UIKit.createInlineAction({ prefix: '(', label: 'Detail', suffix: ')' });
			const actWrap = UIKit.createInlineActions([chipAct, punctAct]);

			const kvGridSec = E('div', { 'class': 'cbi-section' }, [
				E('table', { 'class': 'table au-svc-kv-grid' }, [
					E('tbody', {}, [
						E('tr', { 'class': 'tr', 'data-au-svc': 'on' }, [
							E('td', { 'class': 'td' }, ['Engine']),
							E('td', { 'class': 'td', id: 'probe-kv-val' }, [
								E('span', { 'class': 'au-svc-pill', 'data-au-svc': 'on' }, ['Enabled']),
								E('em', {}, ['FastPath']),
								E('p', {}, ['Kernel offload active'])
							])
						]),
						E('tr', { 'class': 'tr', 'data-au-svc': 'off' }, [
							E('td', { 'class': 'td' }, ['Backup']),
							E('td', { 'class': 'td' }, [E('span', { 'class': 'au-svc-pill', 'data-au-svc': 'off' }, ['Disabled'])])
						])
					])
				])
			]);
			probe.appendChild(card);
			probe.appendChild(disc);
			probe.appendChild(actWrap);
			probe.appendChild(kvGridSec);
			await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

			const kvTopGap = parseFloat(getComputedStyle(kv).marginTop);
			const kvToNote1 = note1.getBoundingClientRect().top - kv.getBoundingClientRect().bottom;
			const note1To2 = note2.getBoundingClientRect().top - note1.getBoundingClientRect().bottom;
			const f1ToF2 = f2.getBoundingClientRect().top - f1.getBoundingClientRect().bottom;
			const discGap = d2.getBoundingClientRect().top - d1.getBoundingClientRect().bottom;
			const chipGap = chipAct.querySelector('.au-inline-act-main').getBoundingClientRect().left - chipEl.getBoundingClientRect().right;
			const punctLeft = parseFloat(getComputedStyle(punctAct.querySelector('.au-inline-act-main')).marginLeft);
			const valTd = document.getElementById('probe-kv-val');
			const pill = valTd.querySelector('.au-svc-pill');
			const emEl = valTd.querySelector('em');
			const pEl = valTd.querySelector('p');
			const kvCellGap = emEl.getBoundingClientRect().left - pill.getBoundingClientRect().right;
			const kvCellWrap = getComputedStyle(valTd).flexWrap === 'wrap' && pEl.getBoundingClientRect().top >= pill.getBoundingClientRect().bottom - 1;
			probe.remove();
			return { kvTopGap, kvToNote1, note1To2, f1ToF2, discGap, chipGap, punctLeft, kvCellGap, kvCellWrap };
		})()`);
		assert(
			spacingRes &&
			spacingRes.kvTopGap === 0 &&
			spacingRes.kvToNote1 > 6 &&
			spacingRes.note1To2 > 6 &&
			spacingRes.f1ToF2 > 8 && spacingRes.f1ToF2 < 24 &&
			spacingRes.discGap > 6 &&
			spacingRes.chipGap > 3 &&
			spacingRes.punctLeft === 0 &&
			spacingRes.kvCellGap > 3 &&
			spacingRes.kvCellWrap,
			`Headless browser preserves global spacing across card-body, disc-body, inline-act chip prefix, and svc-kv-grid (${JSON.stringify(spacingRes)})`
		);

		// Real browser N-20261204-03 390px mobile UIKit Hero KPI single-column, non-clipped CJK titles, & left-aligned actions
		await cdp.call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
		await new Promise(r => setTimeout(r, 280));
		const mobileHeroRes = await cdp.evalJs(`(async () => {
			const shell = document.getElementById('uikit-page-shell');
			const UIKit = window.__sandboxUIKit;
			const wrap = document.createElement('div');
			wrap.id = 'au-n03-probe';
			const hero = UIKit.renderStatusHero({
				status: 'ok',
				statusLabel: '运行中',
				title: '双线负载调度状态概览',
				subtitle: '390px 手机视口单列指标卡片与左对齐操作栏校验',
				actions: [
					{ label: '刷新状态', onClick: function () {} },
					{ label: '应用策略', primary: true, onClick: function () {} }
				],
				kpis: [
					{ label: '本周期累计分配', meta: '目标 10 : 1', value: '82.4 GiB' },
					{ label: '今日实时流量配额', meta: '日上限 100 GiB', value: '14.2 GiB' },
					{ label: '待同步规则条目数', meta: '自动 5m', value: 12 },
					{ label: '实际活跃出口网关', meta: '双线均衡', value: '2 / 2' }
				]
			});
			wrap.appendChild(hero);
			shell.appendChild(wrap);
			await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
			const boxes = Array.from(hero.querySelectorAll('.au-kpi-box'));
			const rects = boxes.map(b => b.getBoundingClientRect());
			const singleCol = rects.length === 4 && rects.every((rc, i) => rc.width > 260 && (i === 0 || rc.top >= rects[i - 1].bottom - 1));
			const labels = Array.from(hero.querySelectorAll('.au-kpi-label'));
			const labelsUnclipped = labels.length === 4 && labels.every(el => el.scrollWidth <= el.clientWidth + 1 && getComputedStyle(el).whiteSpace === 'normal');
			const bar = hero.querySelector('.au-hero-actions');
			const barBtns = bar ? Array.from(bar.querySelectorAll('button')) : [];
			const firstBtn = barBtns[0], lastBtn = barBtns[barBtns.length - 1];
			const jc = bar ? getComputedStyle(bar).justifyContent : '';
			const barLeftAligned = !!(bar && firstBtn && lastBtn && /^(?:flex-|flow-)?start$/i.test(jc) && Math.abs(firstBtn.getBoundingClientRect().left - bar.getBoundingClientRect().left) <= 2 && (bar.getBoundingClientRect().right - lastBtn.getBoundingClientRect().right) > 20);
			wrap.remove();
			return { singleCol, labelsUnclipped, barLeftAligned, jc, minBoxW: Math.min(...rects.map(r => r.width)) };
		})()`);
		assert(
			mobileHeroRes && mobileHeroRes.singleCol && mobileHeroRes.labelsUnclipped && mobileHeroRes.barLeftAligned,
			`Headless browser 390px mobile renders UIKit KPIs in single column without CJK truncation and left-aligns hero actions (${JSON.stringify(mobileHeroRes)})`
		);

		// Real browser N-20261205-01 390px mobile overhaul & flat primary button regressions
		const mobileOverhaulRes = await cdp.evalJs(`(async () => {
			const prevPage = document.body.getAttribute('data-page') || '';
			const host = document.createElement('div');
			host.id = 'au-n1205-probe';
			const container = document.querySelector('.au-container') || document.body;
			container.appendChild(host);
			const raf2 = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

			// 1. Symmetric 2-tab tray & 3-tab full-width last item
			const tabs2 = E('ul', { 'class': 'cbi-tabmenu' }, [
				E('li', { 'class': 'cbi-tab' }, [E('a', { href: '#' }, ['系统日志'])]),
				E('li', {}, [E('a', { href: '#' }, ['内核日志'])])
			]);
			const tabs3 = E('ul', { 'class': 'cbi-tabmenu' }, [
				E('li', { 'class': 'cbi-tab' }, [E('a', { href: '#' }, ['接口'])]),
				E('li', {}, [E('a', { href: '#' }, ['设备'])]),
				E('li', {}, [E('a', { href: '#' }, ['全局网络选项'])])
			]);
			host.appendChild(tabs2);
			host.appendChild(tabs3);
			await raf2();
			const t2r = tabs2.getBoundingClientRect();
			const t2a1 = tabs2.children[0].querySelector('a').getBoundingClientRect();
			const t2a2 = tabs2.children[1].querySelector('a').getBoundingClientRect();
			const t2Top = t2a1.top - t2r.top, t2Bot = t2r.bottom - t2a1.bottom;
			const t2Left = t2a1.left - t2r.left, t2Right = t2r.right - t2a2.right;
			const tabs2Symmetric = Math.abs(t2Top - t2Bot) <= 1.5 && Math.abs(t2Left - t2Right) <= 1.5 && t2Top >= 3.5 && t2Top <= 6.5;
			const t3r = tabs3.getBoundingClientRect();
			const t3l1 = tabs3.children[0].getBoundingClientRect();
			const t3l3 = tabs3.children[2].getBoundingClientRect();
			const tabs3LastFull = t3l3.width >= t3r.width - 14 && t3l3.top >= t3l1.bottom - 1;

			// 2 & 3. System log toolbar & 3-row deterministic CSS Grid + no-timestamp fallback
			document.body.setAttribute('data-page', 'admin-status-logs-syslog');
			const logHead = E('div', { 'class': 'au-log-head' }, [
				E('div', { 'class': 'au-log-filters-bar' }, [
					E('button', { type: 'button', 'class': 'au-log-chip is-active' }, ['全部 128']),
					E('button', { type: 'button', 'class': 'au-log-chip', 'data-lvl': 'err' }, ['错误 3']),
					E('button', { type: 'button', 'class': 'au-log-chip', 'data-lvl': 'warn' }, ['警告 9'])
				]),
				E('div', { 'class': 'au-log-head-actions' }, [
					E('div', { 'class': 'au-log-mode-seg' }, [
						E('button', { type: 'button', 'class': 'au-log-mode-btn is-active' }, ['彩色视图']),
						E('button', { type: 'button', 'class': 'au-log-mode-btn' }, ['原始文本'])
					]),
					E('button', { type: 'button', 'class': 'cbi-button au-log-copy' }, ['复制'])
				])
			]);
			const logViewer = E('div', { 'class': 'au-log-viewer' }, [
				E('div', { 'class': 'au-log-row', 'data-lvl': 'info' }, [
					E('span', { 'class': 'au-log-ln' }, ['42']),
					E('span', { 'class': 'au-log-ts' }, ['2026-12-05 14:22:08']),
					E('span', { 'class': 'au-log-lvl', 'data-lvl': 'info' }, ['INFO']),
					E('span', { 'class': 'au-log-src' }, ['daemon.info dnsmasq[1024]']),
					E('span', { 'class': 'au-log-msg' }, ['DHCPACK(br-lan) 192.168.31.147 aa:bb:cc:dd:ee:ff phone'])
				]),
				E('div', { 'class': 'au-log-row', 'data-lvl': 'warn' }, [
					E('span', { 'class': 'au-log-ln' }, ['43']),
					E('span', { 'class': 'au-log-lvl', 'data-lvl': 'warn' }, ['WARN']),
					E('span', { 'class': 'au-log-src' }, ['kernel']),
					E('span', { 'class': 'au-log-msg' }, ['link speed renegotiated without timestamp'])
				]),
				E('div', { 'class': 'au-log-row', 'data-lvl': 'info' }, [
					E('span', { 'class': 'au-log-ln' }, ['976']),
					E('span', { 'class': 'au-log-ts' }, ['[2026年12月5日 GMT+8 14:02:20] [12448.369738]']),
					E('span', { 'class': 'au-log-lvl', 'data-lvl': 'info' }, ['INFO']),
					E('span', { 'class': 'au-log-src' }, ['kern.info kernel']),
					E('span', { 'class': 'au-log-msg' }, ['long uptime kernel timestamp must wrap cleanly without colliding with 3-digit line number'])
				])
			]);
			const logBox = E('div', { id: 'content_syslog' }, [logHead, logViewer]);
			host.appendChild(logBox);
			await raf2();
			const chips = Array.from(logHead.querySelectorAll('.au-log-chip')).map(el => el.getBoundingClientRect());
			const filterBarRect = logHead.querySelector('.au-log-filters-bar').getBoundingClientRect();
			const logChipsEqual = chips.length === 3 &&
				(Math.max(...chips.map(c => c.width)) - Math.min(...chips.map(c => c.width)) <= 2) &&
				Math.abs(chips[2].right - filterBarRect.right) <= 2;
			const segRect = logHead.querySelector('.au-log-mode-seg').getBoundingClientRect();
			const copyRect = logHead.querySelector('.au-log-copy').getBoundingClientRect();
			const logBtnsEqualH = Math.abs(segRect.height - copyRect.height) <= 1.5 && segRect.height >= 31;
			const row1 = logViewer.children[0], row2 = logViewer.children[1], row3 = logViewer.children[2];
			const r1r = row1.getBoundingClientRect();
			const r1ts = row1.querySelector('.au-log-ts').getBoundingClientRect();
			const r1ln = row1.querySelector('.au-log-ln').getBoundingClientRect();
			const r1lvl = row1.querySelector('.au-log-lvl').getBoundingClientRect();
			const r1msg = row1.querySelector('.au-log-msg').getBoundingClientRect();
			const logRowGridOk = getComputedStyle(row1).display === 'grid' &&
				Math.abs(r1ts.left - r1lvl.left) <= 1.5 &&
				Math.abs(r1lvl.left - r1msg.left) <= 1.5 &&
				r1msg.top >= r1lvl.bottom - 1 &&
				r1msg.width >= r1r.width - 30 &&
				r1ln.left >= r1ts.right - 1;
			const r2lvl = row2.querySelector('.au-log-lvl').getBoundingClientRect();
			const r2src = row2.querySelector('.au-log-src').getBoundingClientRect();
			const r2ln = row2.querySelector('.au-log-ln').getBoundingClientRect();
			const r2msg = row2.querySelector('.au-log-msg').getBoundingClientRect();
			const logNoTsOk = Math.abs(r2lvl.left - r2msg.left) <= 1.5 && r2msg.top >= r2lvl.bottom - 1 && r2ln.left >= r2src.right - 1;
			const r3tsEl = row3.querySelector('.au-log-ts');
			const r3lnEl = row3.querySelector('.au-log-ln');
			const logLongTsNoOverlap = getComputedStyle(r3tsEl).whiteSpace === 'normal' &&
				(r3lnEl.getBoundingClientRect().left - r3tsEl.getBoundingClientRect().right >= 4);

			// 4. Processes 2-column symmetric card + flush actions + search bar 16px full-width
			document.body.setAttribute('data-page', 'admin-status-processes');
			const procSearch = E('div', { 'class': 'au-tbl-search' }, [
				E('input', { type: 'search', 'class': 'au-tbl-search-inp', placeholder: '按 PID、用户或命令筛选进程…' }),
				E('span', { 'class': 'au-tbl-search-cnt' }, ['48']),
				E('button', { type: 'button', 'class': 'cbi-button' }, ['刷新'])
			]);
			const procTbl = E('div', { 'class': 'table' }, [
				E('div', { 'class': 'tr table-titles' }, [
					E('div', { 'class': 'th' }, ['PID']),
					E('div', { 'class': 'th' }, ['用户名']),
					E('div', { 'class': 'th' }, ['命令']),
					E('div', { 'class': 'th' }, ['CPU 使用率 (%)']),
					E('div', { 'class': 'th' }, ['内存使用率 (%)']),
					E('div', { 'class': 'th cbi-section-actions' }, ['操作'])
				]),
				E('div', { 'class': 'tr' }, [
					E('div', { 'class': 'td', 'data-title': 'PID' }, ['1']),
					E('div', { 'class': 'td', 'data-title': '用户名' }, ['root']),
					E('div', { 'class': 'td', 'data-title': '命令' }, ['/sbin/procd']),
					E('div', { 'class': 'td', 'data-title': 'CPU 使用率 (%)' }, ['0%']),
					E('div', { 'class': 'td', 'data-title': '内存使用率 (%)' }, ['1%']),
					E('div', { 'class': 'td cbi-section-actions' }, [
						E('div', {}, [
							E('button', { type: 'button', 'class': 'cbi-button', 'data-au-sig': 'hup' }, ['挂起']),
							E('button', { type: 'button', 'class': 'cbi-button', 'data-au-sig': 'term' }, ['关闭']),
							E('button', { type: 'button', 'class': 'cbi-button', 'data-au-sig': 'kill' }, ['强制关闭'])
						])
					])
				])
			]);
			host.appendChild(procSearch);
			host.appendChild(procTbl);
			await raf2();
			const sInp = procSearch.querySelector('.au-tbl-search-inp');
			const sBarRect = procSearch.getBoundingClientRect();
			const sInpRect = sInp.getBoundingClientRect();
			const sBtnRect = procSearch.querySelector('button').getBoundingClientRect();
			const tblSearchOk = parseFloat(getComputedStyle(sInp).fontSize) >= 16 &&
				sInpRect.width >= sBarRect.width - 2 &&
				Math.abs(sBtnRect.right - sBarRect.right) <= 2;
			const pRow = procTbl.children[1];
			const pRowRect = pRow.getBoundingClientRect();
			const pPid = pRow.children[0].getBoundingClientRect();
			const pUsr = pRow.children[1].getBoundingClientRect();
			const pCmd = pRow.children[2];
			const pCpu = pRow.children[3].getBoundingClientRect();
			const pMem = pRow.children[4].getBoundingClientRect();
			const pActsDiv = pRow.children[5].querySelector('div').getBoundingClientRect();
			const pKillBtn = pRow.querySelector('[data-au-sig="kill"]').getBoundingClientRect();
			const pTopPad = pPid.top - pRowRect.top;
			const pBotPad = pRowRect.bottom - pActsDiv.bottom;
			const procCardOk = getComputedStyle(pRow).display === 'grid' &&
				Math.abs(pPid.top - pUsr.top) <= 4 && pUsr.left >= pPid.right &&
				getComputedStyle(pCmd).flexDirection === 'column' && getComputedStyle(pCmd).textAlign === 'left' &&
				Math.abs(pCpu.top - pMem.top) <= 2 && pMem.left > pCpu.right &&
				pCpu.height <= 36 && pMem.height <= 36 &&
				Math.abs(pTopPad - pBotPad) <= 2 && pTopPad >= 10 && pTopPad <= 14 &&
				Math.abs(pKillBtn.right - pMem.right) <= 1.5;

			// 5. CBI stacked table horizontal cbi-value-field, flush switch/select, zone-forwards, actions padding
			document.body.setAttribute('data-page', 'admin-network-firewall-zones');
			const fwTbl = E('div', { 'class': 'table cbi-section-table' }, [
				E('div', { 'class': 'tr cbi-section-table-titles' }, [
					E('div', { 'class': 'th' }, ['区域 ⇒ 转发']),
					E('div', { 'class': 'th' }, ['输入']),
					E('div', { 'class': 'th' }, ['禁用']),
					E('div', { 'class': 'th' }, ['操作'])
				]),
				E('div', { 'class': 'tr cbi-section-table-row' }, [
					E('div', { 'class': 'td cbi-value-field', 'data-title': '区域 ⇒ 转发' }, [
						E('div', { 'class': 'zone-forwards' }, [
							E('span', { 'class': 'zonebadge' }, ['lan']),
							E('span', {}, ['⇒']),
							E('span', { 'class': 'zonebadge' }, ['wan'])
						])
					]),
					E('div', { 'class': 'td cbi-value-field', 'data-title': '输入' }, [
						E('div', {}, [E('select', {}, [E('option', {}, ['接受']), E('option', {}, ['拒绝'])])])
					]),
					E('div', { 'class': 'td cbi-value-field', 'data-title': '禁用' }, [
						E('div', {}, [E('div', { 'class': 'cbi-checkbox' }, [E('input', { type: 'checkbox' }), E('label', {}, [])])])
					]),
					E('div', { 'class': 'td cbi-section-actions' }, [
						E('div', {}, [E('button', { type: 'button', 'class': 'cbi-button cbi-button-edit' }, ['编辑'])])
					])
				])
			]);
			host.appendChild(fwTbl);
			await raf2();
			const fwRow = fwTbl.children[1];
			const zTd = fwRow.children[0], selTd = fwRow.children[1], swTd = fwRow.children[2], actTd = fwRow.children[3];
			const selEl = selTd.querySelector('select'), swEl = swTd.querySelector('.cbi-checkbox');
			const cbiTblOk = getComputedStyle(zTd).flexDirection === 'column' &&
				getComputedStyle(zTd).textAlign === 'left' &&
				getComputedStyle(selTd).flexDirection === 'row' &&
				getComputedStyle(swTd).flexDirection === 'row' &&
				Math.abs(selEl.getBoundingClientRect().right - selTd.getBoundingClientRect().right) <= 2 &&
				Math.abs(swEl.getBoundingClientRect().right - swTd.getBoundingClientRect().right) <= 2 &&
				getComputedStyle(actTd).paddingBottom === '0px' &&
				getComputedStyle(actTd).paddingRight === '0px' &&
				getComputedStyle(actTd.querySelector('div')).display === 'flex';

			// 6 & 7. ComboButton nested <li> guard + full-site flat primary buttons
			const combo = E('div', { 'class': 'cbi-dropdown btn cbi-button-apply' }, [
				E('ul', {}, [E('li', { 'class': 'btn cbi-button-apply', display: '0' }, ['保存并应用'])]),
				E('span', { 'class': 'open' }, ['▾'])
			]);
			const priApply = E('button', { type: 'button', 'class': 'cbi-button cbi-button-apply' }, ['保存并应用']);
			const priBtn = E('button', { type: 'button', 'class': 'btn primary' }, ['确定']);
			const sselect = E('div', { 'class': 'au-sselect', 'data-au-flip': 'up' }, [
				E('div', { 'class': 'au-sselect-menu' }, ['Menu'])
			]);
			host.appendChild(combo);
			host.appendChild(priApply);
			host.appendChild(priBtn);
			host.appendChild(sselect);
			await raf2();
			const liCs = getComputedStyle(combo.querySelector('ul > li'));
			const comboClean = liCs.borderTopWidth === '0px' && liCs.boxShadow === 'none' && liCs.borderRadius === '0px' && liCs.backgroundColor === 'rgba(0, 0, 0, 0)';
			const flatPrimaryOk = [priApply, priBtn].every(b => {
				const cs = getComputedStyle(b);
				return cs.boxShadow === 'none' && cs.fontWeight === '600';
			});
			const sselectRelOk = getComputedStyle(sselect.querySelector('.au-sselect-menu')).position === 'relative';

			// 8. Multi-level nested Wireless Edit Modal (header wrap, close X inside bounds, nested tabmenus inside bounds)
			let overlay = document.getElementById('modal_overlay');
			let createdOverlay = false;
			if (!overlay) {
				overlay = E('div', { id: 'modal_overlay' }, []);
				document.body.appendChild(overlay);
				createdOverlay = true;
			}
			const prevOverlayDisp = overlay.style.display;
			const prevOverlayVis = overlay.style.visibility;
			const prevBodyModal = document.body.classList.contains('modal-overlay-active');
			const modal = E('div', { 'class': 'modal cbi-modal', id: 'au-n1205-modal' }, [
				E('h4', {}, [
					E('span', { 'class': 'au-mh-prefix' }, ['无线网络']),
					E('span', { 'class': 'au-mh-sep' }, ['/']),
					E('span', { 'class': 'au-mh-chip' }, ['Aurora-5G-Studio']),
					E('span', { 'class': 'au-mh-band' }, ['5 GHz']),
					E('span', { 'class': 'au-mh-meta' }, ['接入点 (AP)']),
					E('button', { type: 'button', 'class': 'au-modal-x' }, ['×'])
				]),
				E('div', { 'class': 'cbi-map' }, [
					E('div', { 'class': 'cbi-section' }, [
						E('div', { 'class': 'cbi-section' }, [
							E('h3', {}, ['设备配置']),
							E('div', { 'class': 'cbi-section-node cbi-section-node-tabbed' }, [
								E('ul', { 'class': 'cbi-tabmenu' }, [
									E('li', { 'class': 'cbi-tab' }, [E('a', { href: '#' }, ['常规设置'])]),
									E('li', {}, [E('a', { href: '#' }, ['高级设置'])])
								])
							])
						]),
						E('div', { 'class': 'cbi-section' }, [
							E('h3', {}, ['接口配置']),
							E('div', { 'class': 'cbi-section-node cbi-section-node-tabbed' }, [
								E('ul', { 'class': 'cbi-tabmenu' }, [
									E('li', { 'class': 'cbi-tab' }, [E('a', { href: '#' }, ['常规设置'])]),
									E('li', {}, [E('a', { href: '#' }, ['无线安全'])]),
									E('li', {}, [E('a', { href: '#' }, ['MAC 过滤'])]),
									E('li', {}, [E('a', { href: '#' }, ['高级设置'])])
								])
							])
						])
					])
				]),
				E('div', { 'class': 'right' }, [
					E('button', { type: 'button', 'class': 'cbi-button cbi-button-positive important' }, ['保存'])
				])
			]);
			overlay.appendChild(modal);
			document.body.classList.add('modal-overlay-active');
			overlay.style.display = 'flex';
			overlay.style.visibility = 'visible';
			await raf2();
			const mRect = modal.getBoundingClientRect();
			const xRect = modal.querySelector('.au-modal-x').getBoundingClientRect();
			const prefRect = modal.querySelector('.au-mh-prefix').getBoundingClientRect();
			const nestedTabs = Array.from(modal.querySelectorAll('ul.cbi-tabmenu'));
			const modalCloseInBounds = xRect.right <= mRect.right - 10 && xRect.left >= mRect.left && prefRect.height <= 30;
			const nestedTabsInBounds = nestedTabs.length === 2 && nestedTabs.every(ul => {
				const r = ul.getBoundingClientRect();
				return getComputedStyle(ul).display === 'inline-flex' && r.left >= mRect.left + 12 && r.right <= mRect.right - 12;
			});
			const modalPriCs = getComputedStyle(modal.querySelector('.cbi-button-positive.important'));
			const modalPriFlat = modalPriCs.boxShadow === 'none' && modalPriCs.fontWeight === '600';

			modal.remove();
			if (createdOverlay) overlay.remove();
			else { overlay.style.display = prevOverlayDisp; overlay.style.visibility = prevOverlayVis; }
			if (!prevBodyModal) document.body.classList.remove('modal-overlay-active');
			host.remove();
			if (prevPage) document.body.setAttribute('data-page', prevPage);
			else document.body.removeAttribute('data-page');

			return {
				tabs2Symmetric, tabs3LastFull, logChipsEqual, logBtnsEqualH, logRowGridOk, logNoTsOk, logLongTsNoOverlap,
				tblSearchOk, procCardOk, cbiTblOk, comboClean, flatPrimaryOk, sselectRelOk,
				modalCloseInBounds, nestedTabsInBounds, modalPriFlat
			};
		})()`);
		assert(
			mobileOverhaulRes && Object.values(mobileOverhaulRes).every(Boolean),
			`Headless browser 390px mobile N-20261205-01 regressions pass across tabs, logs, processes, CBI tables, ComboButton, flat primary buttons, sselect flip, and nested wireless modal (${JSON.stringify(mobileOverhaulRes)})`
		);

		// Real browser N-20261206-01 multi-viewport (375/390/620/768/1024) table, width-cliff, UIKit, & NTP geometry gate
		await cdp.evalJs(`(() => {
			document.querySelectorAll('.au-main-wrap, .au-sidebar').forEach(el => { el.dataset.auPrevTr = el.style.transition; el.style.transition = 'none'; });
		})()`);

		for (const mobVp of [
			{ label: 'mobile-375', width: 375, height: 812 },
			{ label: 'mobile-390', width: 390, height: 844 }
		]) {
			await cdp.call('Emulation.setDeviceMetricsOverride', { width: mobVp.width, height: mobVp.height, deviceScaleFactor: 1, mobile: true });
			const mobTblRes = await cdp.evalJs(`(async () => {
				const prevPage = document.body.getAttribute('data-page') || '';
				const host = document.createElement('div');
				host.id = 'au-n1206-mob';
				const container = document.querySelector('.au-container') || document.body;
				container.appendChild(host);
				const raf2 = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

				// 1. Bare text IPv6/DUID wrap + direct-child select/input + headerless 3-col scroll
				document.body.setAttribute('data-page', 'admin-network-dhcp');
				const sec1 = E('div', { 'class': 'cbi-section' }, [
					E('div', { 'class': 'table' }, [
						E('div', { 'class': 'tr table-titles' }, [
							E('div', { 'class': 'th' }, ['IPv6']),
							E('div', { 'class': 'th' }, ['DUID']),
							E('div', { 'class': 'th' }, ['模式']),
							E('div', { 'class': 'th' }, ['主机名'])
						]),
						E('div', { 'class': 'tr' }, [
							E('div', { 'class': 'td', 'data-title': 'IPv6' }, ['2408:8207:1912:abcd:1234:5678:9abc:def0/64']),
							E('div', { 'class': 'td', 'data-title': 'DUID' }, ['000100012c9a4f7e88c397aa112233445566778899aabbcc']),
							E('div', { 'class': 'td', 'data-title': '模式' }, [
								E('select', {}, [E('option', {}, ['自动']), E('option', {}, ['手动'])])
							]),
							E('div', { 'class': 'td', 'data-title': '主机名' }, [
								E('input', { type: 'text', value: 'workstation-alpha.lan' })
							])
						])
					])
				]);
				const hdrlessSec = E('div', { 'class': 'cbi-section' }, [
					E('div', { 'class': 'table' }, [
						E('div', { 'class': 'tr' }, [
							E('div', { 'class': 'td' }, ['192.168.1.100']),
							E('div', { 'class': 'td' }, ['aa:bb:cc:dd:ee:ff']),
							E('div', { 'class': 'td' }, ['12h34m56s']),
							E('div', { 'class': 'td' }, ['lan-client-01.example.local'])
						])
					])
				]);
				// 2. UIKit .au-data-table center/right reset + :empty hidden
				const ukWrap = E('div', { 'class': 'au-table-wrap' }, [
					E('div', { 'class': 'au-data-table' }, [
						E('div', { 'class': 'tr table-titles' }, [
							E('div', { 'class': 'th left' }, ['名称']),
							E('div', { 'class': 'th center' }, ['状态']),
							E('div', { 'class': 'th right' }, ['流量']),
							E('div', { 'class': 'th' }, ['备注'])
						]),
						E('div', { 'class': 'tr' }, [
							E('div', { 'class': 'td left', 'data-title': '名称' }, ['WAN-1']),
							E('div', { 'class': 'td center', 'data-title': '状态' }, ['在线']),
							E('div', { 'class': 'td right', 'data-title': '流量' }, ['12.4 GiB']),
							E('div', { 'class': 'td', 'data-title': '备注' }, [])
						])
					])
				]);
				// 3. .au-dhcp-card empty placeholder zero 38.571rem ghost scroll
				const dhcpEmpty = E('div', { 'class': 'cbi-section au-dhcp-card' }, [
					E('div', { 'class': 'cbi-section-node' }, [
						E('div', { 'class': 'table' }, [
							E('div', { 'class': 'tr table-titles' }, [
								E('div', { 'class': 'th' }, ['主机名']),
								E('div', { 'class': 'th' }, ['IP']),
								E('div', { 'class': 'th' }, ['MAC'])
							]),
							E('div', { 'class': 'tr placeholder' }, [
								E('div', { 'class': 'td' }, ['暂无活动租约'])
							])
						])
					])
				]);
				host.append(sec1, hdrlessSec, ukWrap, dhcpEmpty);
				await raf2();

				const row1 = sec1.querySelectorAll('.tr')[1];
				const ipv6Td = row1.children[0], duidTd = row1.children[1], dirSelTd = row1.children[2], dirInpTd = row1.children[3];
				const dirSel = dirSelTd.querySelector('select'), dirInp = dirInpTd.querySelector('input');
				const bareTextNoOverflow =
					ipv6Td.scrollWidth <= ipv6Td.clientWidth + 1 &&
					duidTd.scrollWidth <= duidTd.clientWidth + 1 &&
					row1.scrollWidth <= row1.clientWidth + 1 &&
					sec1.scrollWidth <= sec1.clientWidth + 1;
				const directControlsOk =
					Math.abs(dirSel.getBoundingClientRect().right - dirSelTd.getBoundingClientRect().right) <= 2 &&
					dirSel.getBoundingClientRect().width <= dirSelTd.getBoundingClientRect().width * 0.66 + 1 &&
					Math.abs(dirInp.getBoundingClientRect().right - dirInpTd.getBoundingClientRect().right) <= 2 &&
					dirInp.getBoundingClientRect().width <= dirInpTd.getBoundingClientRect().width * 0.66 + 1;
				const hdrlessTbl = hdrlessSec.querySelector('.table');
				const headerless3ColScroll =
					getComputedStyle(hdrlessTbl).overflowX === 'auto' &&
					hdrlessSec.scrollWidth <= hdrlessSec.clientWidth + 1;
				const ukRow = ukWrap.querySelectorAll('.tr')[1];
				const ukCenterAlign = getComputedStyle(ukRow.children[1]).textAlign;
				const ukRightAlign = getComputedStyle(ukRow.children[2]).textAlign;
				const ukEmptyCs = getComputedStyle(ukRow.children[3]);
				const uikitCardAlignAndEmpty =
					/^(?:start|left)$/i.test(ukCenterAlign) &&
					/^(?:start|left)$/i.test(ukRightAlign) &&
					ukEmptyCs.display === 'none' &&
					ukRow.children[3].getBoundingClientRect().height === 0 &&
					ukWrap.scrollWidth <= ukWrap.clientWidth + 1;
				const dhcpEmptyTbl = dhcpEmpty.querySelector('.table');
				const dhcpPlaceholderNoGhostScroll =
					dhcpEmptyTbl.scrollWidth <= dhcpEmpty.clientWidth + 1 &&
					dhcpEmpty.scrollWidth <= dhcpEmpty.clientWidth + 1;

				// 4. system.css NTP mobile width NOT overridden by trailing desktop rules + pkg/mnt wrap
				host.innerHTML = '';
				document.body.setAttribute('data-page', 'admin-system-ntpc');
				const ntpSec = E('div', { id: 'cbi-ntpclient-ntpserver', 'class': 'cbi-section' }, [
					E('div', { 'class': 'table' }, [
						E('div', { 'class': 'tr table-titles' }, [
							E('div', { 'class': 'th' }, ['主机名']),
							E('div', { 'class': 'th' }, ['端口']),
							E('div', { 'class': 'th' }, ['操作'])
						]),
						E('div', { 'class': 'tr' }, [
							E('div', { 'class': 'td', 'data-title': '主机名' }, [E('input', { type: 'text', value: 'ntp.example.org' })]),
							E('div', { 'class': 'td', 'data-title': '端口' }, [E('input', { type: 'text', value: '123' })]),
							E('div', { 'class': 'td cbi-section-actions', 'data-title': '操作' }, [E('div', {}, [E('button', { type: 'button', 'class': 'cbi-button' }, ['删除'])])])
						])
					])
				]);
				host.appendChild(ntpSec);
				await raf2();
				const ntpRow = ntpSec.querySelectorAll('.tr')[1];
				const ntpRowCs = getComputedStyle(ntpRow);
				const ntpInnerW = ntpRow.getBoundingClientRect().width - parseFloat(ntpRowCs.paddingLeft) - parseFloat(ntpRowCs.paddingRight) - parseFloat(ntpRowCs.borderLeftWidth) - parseFloat(ntpRowCs.borderRightWidth);
				const ntpTd2W = ntpRow.children[1].getBoundingClientRect().width;
				const ntpTd3W = ntpRow.children[2].getBoundingClientRect().width;
				const ntpMobileWidthOk = ntpTd2W >= ntpInnerW - 4 && ntpTd3W >= ntpInnerW - 4 && ntpTd2W > 200;

				// 5. package-manager #packages .td:nth-child(2), .au-mnt-usage-txt, nlbw first-child wrap
				host.innerHTML = '';
				document.body.setAttribute('data-page', 'admin-system-package-manager');
				const pkgTbl = E('div', { id: 'packages', 'class': 'table' }, [
					E('div', { 'class': 'tr table-titles' }, [
						E('div', { 'class': 'th' }, ['名称']),
						E('div', { 'class': 'th' }, ['版本']),
						E('div', { 'class': 'th' }, ['大小']),
						E('div', { 'class': 'th' }, ['描述'])
					]),
					E('div', { 'class': 'tr' }, [
						E('div', { 'class': 'td', 'data-title': '名称' }, ['example-pkg']),
						E('div', { 'class': 'td', 'data-title': '版本' }, ['2026.12.06-r1-abcdef1234567890-longversion']),
						E('div', { 'class': 'td', 'data-title': '大小' }, ['128 KiB']),
						E('div', { 'class': 'td', 'data-title': '描述' }, ['Long description wrapping cleanly'])
					])
				]);
				const mntWrap = E('div', { 'class': 'au-mnt-usage' }, [
					E('span', { 'class': 'au-mnt-usage-txt' }, ['124.8 MiB / 512.0 MiB (24%)'])
				]);
				host.append(pkgTbl, mntWrap);
				await raf2();
				const pkgVerTd = pkgTbl.querySelectorAll('.tr')[1].children[1];
				const pkgMntWrapOk =
					getComputedStyle(pkgVerTd).whiteSpace === 'normal' &&
					pkgVerTd.scrollWidth <= pkgVerTd.clientWidth + 1 &&
					getComputedStyle(mntWrap.querySelector('.au-mnt-usage-txt')).whiteSpace === 'normal';

				document.body.setAttribute('data-page', 'admin-services-nlbw-display');
				host.innerHTML = '';
				const nlbwTbl = E('div', { 'class': 'table' }, [
					E('div', { 'class': 'tr table-titles' }, [
						E('div', { 'class': 'th' }, ['主机']),
						E('div', { 'class': 'th' }, ['连接'])
					]),
					E('div', { 'class': 'tr' }, [
						E('div', { 'class': 'td', 'data-title': '主机' }, ['very-long-client-hostname-alpha-beta.example.local']),
						E('div', { 'class': 'td', 'data-title': '连接' }, ['42'])
					])
				]);
				host.appendChild(nlbwTbl);
				await raf2();
				const nlbwTd1 = nlbwTbl.querySelectorAll('.tr')[1].children[0];
				const nlbwFirstWrapOk = getComputedStyle(nlbwTd1).whiteSpace === 'normal' && nlbwTd1.scrollWidth <= nlbwTd1.clientWidth + 1;

				// 6. processes ::before shrink + actions wrap + channel_analysis guard
				document.body.setAttribute('data-page', 'admin-status-processes');
				host.innerHTML = '';
				const pTbl = E('div', { 'class': 'table' }, [
					E('div', { 'class': 'tr table-titles' }, [
						E('div', { 'class': 'th' }, ['PID']),
						E('div', { 'class': 'th' }, ['用户']),
						E('div', { 'class': 'th' }, ['命令']),
						E('div', { 'class': 'th' }, ['CPU']),
						E('div', { 'class': 'th' }, ['内存']),
						E('div', { 'class': 'th' }, ['操作'])
					]),
					E('div', { 'class': 'tr' }, [
						E('div', { 'class': 'td', 'data-title': 'PID' }, ['12']),
						E('div', { 'class': 'td', 'data-title': '用户' }, ['root']),
						E('div', { 'class': 'td', 'data-title': '命令' }, ['/usr/sbin/uhttpd']),
						E('div', { 'class': 'td', 'data-title': 'CPU 使用率 (%)' }, ['2%']),
						E('div', { 'class': 'td', 'data-title': '内存使用率 (%)' }, ['4%']),
						E('div', { 'class': 'td cbi-section-actions' }, [E('div', {}, [
							E('button', { type: 'button', 'class': 'cbi-button', 'data-au-sig': 'hup' }, ['挂起']),
							E('button', { type: 'button', 'class': 'cbi-button', 'data-au-sig': 'term' }, ['关闭']),
							E('button', { type: 'button', 'class': 'cbi-button', 'data-au-sig': 'kill' }, ['强制关闭'])
						])])
					])
				]);
				host.appendChild(pTbl);
				await raf2();
				const pRow = pTbl.querySelectorAll('.tr')[1];
				const procMobFixesOk =
					getComputedStyle(pRow.children[3], '::before').flexShrink !== '0' &&
					getComputedStyle(pRow.children[5].querySelector('div')).flexWrap === 'wrap' &&
					pRow.scrollWidth <= pRow.clientWidth + 1;

				document.body.setAttribute('data-page', 'admin-status-channel_analysis');
				host.innerHTML = '';
				const chNoTitle = E('div', { 'data-tab-title': '5GHz' }, [
					E('div', { 'class': 'table' }, [
						E('div', { 'class': 'tr' }, [
							E('div', { 'class': 'td' }, ['CH36']),
							E('div', { 'class': 'td' }, ['StudioNet'])
						])
					])
				]);
				host.appendChild(chNoTitle);
				await raf2();
				const chGuardOk = getComputedStyle(chNoTitle.querySelector('.tr')).display !== 'grid';

				const docNoOverflow = document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1;
				host.remove();
				if (prevPage) document.body.setAttribute('data-page', prevPage);
				else document.body.removeAttribute('data-page');

				return {
					bareTextNoOverflow, directControlsOk, headerless3ColScroll,
					uikitCardAlignAndEmpty, dhcpPlaceholderNoGhostScroll, ntpMobileWidthOk,
					pkgMntWrapOk, nlbwFirstWrapOk, procMobFixesOk, chGuardOk, docNoOverflow
				};
			})()`);
			assert(
				mobTblRes && Object.values(mobTblRes).every(Boolean),
				`Headless browser ${mobVp.label} N-20261206-01 mobile table geometry gate passes (${JSON.stringify(mobTblRes)})`
			);
		}

		// Breakpoint-gap 620px check (601-640px aligned between cascade.css, ui-kit.css, & status.css)
		await cdp.call('Emulation.setDeviceMetricsOverride', { width: 620, height: 844, deviceScaleFactor: 1, mobile: true });
		const gap620Res = await cdp.evalJs(`(async () => {
			const prevPage = document.body.getAttribute('data-page') || '';
			document.body.setAttribute('data-page', 'admin-status-logs-syslog');
			const host = document.createElement('div');
			(document.querySelector('.au-container') || document.body).appendChild(host);
			const kpis = E('div', { 'class': 'au-hero-kpis' }, [
				E('div', { 'class': 'au-kpi-box' }, ['A']),
				E('div', { 'class': 'au-kpi-box' }, ['B'])
			]);
			const logBox = E('div', { id: 'content_syslog' }, [
				E('div', {}, [
					E('div', {}, [E('button', { type: 'button', 'class': 'cbi-button' }, ['刷新'])])
				])
			]);
			host.append(kpis, logBox);
			await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
			const kpiTracks = getComputedStyle(kpis).gridTemplateColumns.trim().split(/\\s+/).length;
			const logBarAlign = getComputedStyle(logBox.firstElementChild).alignItems;
			host.remove();
			if (prevPage) document.body.setAttribute('data-page', prevPage);
			else document.body.removeAttribute('data-page');
			return { kpiSingleCol620: kpiTracks === 1, logBarAligned620: logBarAlign === 'stretch' };
		})()`);
		assert(
			gap620Res && gap620Res.kpiSingleCol620 && gap620Res.logBarAligned620,
			`Headless browser 620px confirms zero 601-640px breakpoint gap in ui-kit.css & status.css (${JSON.stringify(gap620Res)})`
		);

		// Tablet portrait (768px) & sidebar-expanded tablet landscape (1024px) geometry gate
		for (const tabVp of [
			{ label: 'tablet-768', width: 768, height: 1024, sidebarExpanded: false },
			{ label: 'tablet-1024-sidebar', width: 1024, height: 768, sidebarExpanded: true }
		]) {
			await cdp.call('Emulation.setDeviceMetricsOverride', { width: tabVp.width, height: tabVp.height, deviceScaleFactor: 1, mobile: false });
			const tabRes = await cdp.evalJs(`(async () => {
				const prevPage = document.body.getAttribute('data-page') || '';
				const container = document.querySelector('.au-container') || document.body;
				const host = document.createElement('div');
				host.id = 'au-n1206-tab';
				container.appendChild(host);
				const raf2 = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
				const colsCount = el => getComputedStyle(el).gridTemplateColumns.trim().split(/\\s+/).filter(Boolean).length;

				// 0. Width-cliff relief at 1024px sidebar-expanded
				const sidebar = document.querySelector('.au-sidebar');
				const sbW = sidebar ? sidebar.getBoundingClientRect().width : 0;
				const cCs = getComputedStyle(container);
				const cInnerW = container.getBoundingClientRect().width - parseFloat(cCs.paddingLeft) - parseFloat(cCs.paddingRight);
				const widthCliffOk = ${tabVp.sidebarExpanded ? 'sbW >= 200 && sbW <= 230 && cInnerW >= 750' : 'cInnerW >= 690'};

				// 1. UIKit .au-split-grid + .au-kv-list.cols-2, .au-md, and wide 6-col .au-table-wrap + .au-data-table
				const split = E('div', { 'class': 'au-split-grid' }, [
					E('div', { 'class': 'au-card' }, [
						E('div', { 'class': 'au-card-body' }, [
							E('div', { 'class': 'au-kv-list cols-2' }, [
								E('div', { 'class': 'au-kv-item' }, ['A']),
								E('div', { 'class': 'au-kv-item' }, ['B'])
							])
						])
					]),
					E('div', { 'class': 'au-card' }, [E('div', { 'class': 'au-card-body' }, ['C'])])
				]);
				const md = E('div', { 'class': 'au-md' }, [
					E('div', { 'class': 'au-md-list' }, ['List']),
					E('div', { 'class': 'au-md-detail' }, ['Detail'])
				]);
				const ukCard = E('div', { 'class': 'au-card' }, [
					E('div', { 'class': 'au-card-body' }, [
						E('div', { 'class': 'au-table-wrap' }, [
							E('div', { 'class': 'au-data-table' }, [
								E('div', { 'class': 'tr table-titles' }, [
									E('div', { 'class': 'th' }, ['节点名称']),
									E('div', { 'class': 'th' }, ['目标地址与端口']),
									E('div', { 'class': 'th' }, ['协议类型']),
									E('div', { 'class': 'th' }, ['延迟监测']),
									E('div', { 'class': 'th center' }, ['运行状态']),
									E('div', { 'class': 'th right' }, ['操作控制'])
								]),
								E('div', { 'class': 'tr' }, [
									E('div', { 'class': 'td', 'data-title': '节点名称' }, ['primary-resolver-edge-01']),
									E('div', { 'class': 'td', 'data-title': '目标地址与端口' }, ['https://dns.example.org:443/dns-query']),
									E('div', { 'class': 'td', 'data-title': '协议类型' }, ['DoH / HTTP2']),
									E('div', { 'class': 'td', 'data-title': '延迟监测' }, ['18.4 ms']),
									E('div', { 'class': 'td center', 'data-title': '运行状态' }, [
										E('span', { 'class': 'au-badge ok', style: 'white-space:nowrap' }, ['健康运行中'])
									]),
									E('div', { 'class': 'td right', 'data-title': '操作控制' }, [
										E('button', { type: 'button', 'class': 'cbi-button', style: 'white-space:nowrap' }, ['立即探测'])
									])
								])
							])
						])
					])
				]);
				host.append(split, md, ukCard);
				await raf2();
				const ukWrap = ukCard.querySelector('.au-table-wrap');
				const ukTbl = ukCard.querySelector('.au-data-table');
				const ukPill = ukCard.querySelector('.au-badge');
				const ukBtn = ukCard.querySelector('button');
				const ukPillTd = ukPill.closest('.td');
				const ukBtnTd = ukBtn.closest('.td');
				const uikitTabletOk =
					colsCount(split) === 1 &&
					colsCount(md) === 1 &&
					ukCard.scrollWidth <= ukCard.clientWidth + 1 &&
					ukPill.getBoundingClientRect().right <= ukPillTd.getBoundingClientRect().right + 1.5 &&
					ukBtn.getBoundingClientRect().right <= ukBtnTd.getBoundingClientRect().right + 1.5 &&
					(${tabVp.sidebarExpanded ? "getComputedStyle(ukWrap).overflowX === 'auto' && getComputedStyle(ukTbl).tableLayout === 'auto'" : 'true'});

				// 2. Overview: .au-ov-pair 1-col, [data-au-sec="system"] 1-col at 1024px, [data-au-sec="dhcp"] scroll
				host.innerHTML = '';
				document.body.setAttribute('data-page', 'admin-status-overview');
				const ovPair = E('div', { 'class': 'au-ov-pair' }, [
					E('div', { 'class': 'cbi-section' }, ['Left']),
					E('div', { 'class': 'cbi-section' }, ['Right'])
				]);
				const ovSys = E('div', { 'class': 'cbi-section', 'data-au-sec': 'system' }, [
					E('div', { 'class': 'table' }, [
						E('div', { 'class': 'tr' }, [
							E('div', { 'class': 'td' }, ['内核版本']),
							E('div', { 'class': 'td' }, ['6.12.28-generic-aarch64-example-build'])
						])
					])
				]);
				const ovDhcp = E('div', { 'class': 'cbi-section', 'data-au-sec': 'dhcp' }, [
					E('div', { 'class': 'table' }, [
						E('div', { 'class': 'tr table-titles' }, [
							E('div', { 'class': 'th' }, ['主机名']),
							E('div', { 'class': 'th' }, ['IPv4 地址']),
							E('div', { 'class': 'th' }, ['MAC 地址']),
							E('div', { 'class': 'th' }, ['剩余租期']),
							E('div', { 'class': 'th' }, ['静态分配'])
						]),
						E('div', { 'class': 'tr' }, [
							E('div', { 'class': 'td' }, ['workstation-alpha-studio.example.local']),
							E('div', { 'class': 'td' }, ['192.168.1.120']),
							E('div', { 'class': 'td' }, ['aa:bb:cc:dd:ee:01']),
							E('div', { 'class': 'td' }, ['11h 58m 22s']),
							E('div', { 'class': 'td' }, [E('button', { type: 'button', 'class': 'cbi-button' }, ['设为静态'])])
						])
					])
				]);
				host.append(ovPair, ovSys, ovDhcp);
				await raf2();
				const ovDhcpTbl = ovDhcp.querySelector('.table');
				const overviewTabletOk =
					colsCount(ovPair) === 1 &&
					getComputedStyle(ovSys.querySelector('.table')).display === 'block' &&
					getComputedStyle(ovSys.querySelector('.tr')).display === 'flex' &&
					getComputedStyle(ovDhcpTbl).overflowX === 'auto' &&
					ovDhcp.scrollWidth <= ovDhcp.clientWidth + 1;

				// 3. Graphs: .table.au-rt-stats Peak column reachable + channel_analysis & collectd scroll
				host.innerHTML = '';
				document.body.setAttribute('data-page', 'admin-status-realtime-bandwidth');
				const rtSec = E('div', { 'class': 'cbi-section' }, [
					E('div', { 'class': 'table au-rt-stats' }, [
						E('div', { 'class': 'tr' }, [
							E('div', { 'class': 'td' }, [E('strong', { style: 'border-bottom:2px solid #2563eb' }, ['入站流量:'])]),
							E('div', { 'class': 'td' }, ['942.84 Mbit/s (117.85 MB/s)']),
							E('div', { 'class': 'td' }, ['平均:']),
							E('div', { 'class': 'td' }, ['612.30 Mbit/s (76.54 MB/s)']),
							E('div', { 'class': 'td' }, ['峰值:']),
							E('div', { 'class': 'td' }, ['988.12 Mbit/s (123.51 MB/s)'])
						])
					])
				]);
				host.appendChild(rtSec);
				await raf2();
				const rtTbl = rtSec.querySelector('.table.au-rt-stats');
				const peakCell = rtTbl.querySelectorAll('.td')[5];
				rtTbl.scrollLeft = rtTbl.scrollWidth;
				await new Promise(r => requestAnimationFrame(r));
				const rtPeakReachable = peakCell.getBoundingClientRect().right <= rtTbl.getBoundingClientRect().right + 1.5;
				rtTbl.scrollLeft = 0;
				const graphsRtOk = getComputedStyle(rtTbl).overflowX === 'auto' && rtSec.scrollWidth <= rtSec.clientWidth + 1 && rtPeakReachable;

				// 4. Network: #cbi-network-interface 1-col + 4 action buttons unclipped + switch parent wrapper scroll
				host.innerHTML = '';
				document.body.setAttribute('data-page', 'admin-network-network');
				const ifaceSec = E('div', { id: 'cbi-network-interface', 'class': 'cbi-section' }, [
					E('div', { 'class': 'table' }, [
						E('div', { 'class': 'tr cbi-section-table-row' }, [
							E('div', { 'class': 'td' }, ['WAN']),
							E('div', { 'class': 'td cbi-section-actions' }, [
								E('div', {}, [
									E('button', { type: 'button', 'class': 'cbi-button' }, ['重启']),
									E('button', { type: 'button', 'class': 'cbi-button' }, ['停止']),
									E('button', { type: 'button', 'class': 'cbi-button cbi-button-edit' }, ['编辑']),
									E('button', { type: 'button', 'class': 'cbi-button cbi-button-negative' }, ['删除'])
								])
							])
						]),
						E('div', { 'class': 'tr cbi-section-table-row' }, [
							E('div', { 'class': 'td' }, ['LAN']),
							E('div', { 'class': 'td cbi-section-actions' }, [E('div', {}, [E('button', { type: 'button', 'class': 'cbi-button' }, ['编辑'])])])
						])
					])
				]);
				host.appendChild(ifaceSec);
				await raf2();
				const ifaceTbl = ifaceSec.querySelector('.table');
				const ifaceCard1 = ifaceTbl.children[0];
				const ifaceBtns = Array.from(ifaceCard1.querySelectorAll('button'));
				const ifaceCardR = ifaceCard1.getBoundingClientRect().right;
				const ifaceTabletOk =
					colsCount(ifaceTbl) === 1 &&
					ifaceBtns.every(b => b.getBoundingClientRect().right <= ifaceCardR + 1) &&
					ifaceCard1.scrollWidth <= ifaceCard1.clientWidth + 1;

				host.innerHTML = '';
				document.body.setAttribute('data-page', 'admin-network-switch');
				const swSec = E('div', { 'class': 'cbi-section' }, [
					E('div', { 'class': 'cbi-section-node' }, [
						E('div', { 'class': 'table' }, [
							E('div', { 'class': 'tr' }, Array.from({ length: 10 }, (_, idx) =>
								E('div', { 'class': 'td' }, [E('select', {}, [E('option', {}, ['Port ' + idx + ' untagged'])])])
							))
						])
					])
				]);
				host.appendChild(swSec);
				await raf2();
				const swNode = swSec.querySelector('.cbi-section-node');
				const switchScrollOk = getComputedStyle(swNode).overflowX === 'auto' && swSec.scrollWidth <= swSec.clientWidth + 1;

				// 5. Status/System/Services tablet scroll (processes, routes, packages, upnp) + cascade wrapper & modal table scroll
				const checkScroll = async (page, htmlFn) => {
					host.innerHTML = '';
					document.body.setAttribute('data-page', page);
					const sec = htmlFn();
					host.appendChild(sec);
					await raf2();
					const t = sec.querySelector('.table');
					return getComputedStyle(t).overflowX === 'auto' && sec.scrollWidth <= sec.clientWidth + 1;
				};
				const makeWideTbl = (id, cols) => E('div', { 'class': 'cbi-section' }, [
					E('div', id ? { id, 'class': 'table' } : { 'class': 'table' }, [
						E('div', { 'class': 'tr table-titles' }, cols.map(c => E('div', { 'class': 'th' }, [c]))),
						E('div', { 'class': 'tr' }, cols.map(c => E('div', { 'class': 'td' }, [c + '-value-segment-00123456'])))
					])
				]);
				const procScrollOk = await checkScroll('admin-status-processes', () => makeWideTbl('', ['PID', 'User', 'Command', 'CPU', 'Mem', 'Actions']));
				const routesScrollOk = await checkScroll('admin-status-routes', () => makeWideTbl('', ['Interface', 'Target', 'Gateway', 'Metric', 'Table', 'Source']));
				const pkgScrollOk = await checkScroll('admin-system-package-manager', () => makeWideTbl('packages', ['Package', 'Version', 'Size', 'Description', 'Action']));
				const upnpScrollOk = await checkScroll('admin-services-upnp', () => makeWideTbl('', ['Protocol', 'External Port', 'Client IP', 'Client Port', 'Description', 'Action']));

				// Generic LuCI <div class="table"> wrapper scroll + modal table scroll
				host.innerHTML = '';
				document.body.setAttribute('data-page', 'admin-network-diagnostics');
				const genSec = E('div', { 'class': 'cbi-section' }, [
					E('div', { 'class': 'cbi-section-node' }, [
						E('div', { 'class': 'table' }, [
							E('div', { 'class': 'tr' }, Array.from({ length: 8 }, (_, idx) => E('div', { 'class': 'td', style: 'white-space:nowrap' }, ['generic-column-cell-' + idx])))
						])
					])
				]);
				host.appendChild(genSec);
				let overlay = document.getElementById('modal_overlay');
				let createdOverlay = false;
				if (!overlay) { overlay = E('div', { id: 'modal_overlay' }, []); document.body.appendChild(overlay); createdOverlay = true; }
				const prevOvDisp = overlay.style.display, prevOvVis = overlay.style.visibility;
				const prevBodyM = document.body.classList.contains('modal-overlay-active');
				const modal = E('div', { 'class': 'modal cbi-modal' }, [
					E('div', { 'class': 'table' }, [
						E('div', { 'class': 'tr' }, Array.from({ length: 8 }, (_, idx) => E('div', { 'class': 'td', style: 'white-space:nowrap' }, ['modal-column-cell-' + idx])))
					])
				]);
				overlay.appendChild(modal);
				document.body.classList.add('modal-overlay-active');
				overlay.style.display = 'flex';
				overlay.style.visibility = 'visible';
				await raf2();
				const genWrapperScrollOk = getComputedStyle(genSec.querySelector('.cbi-section-node')).overflowX === 'auto' && genSec.scrollWidth <= genSec.clientWidth + 1;
				const modalTblScrollOk = getComputedStyle(modal.querySelector('.table')).overflowX === 'auto' && modal.scrollWidth <= modal.clientWidth + 1;
				const docNoOverflow = document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1;

				modal.remove();
				if (createdOverlay) overlay.remove();
				else { overlay.style.display = prevOvDisp; overlay.style.visibility = prevOvVis; }
				if (!prevBodyM) document.body.classList.remove('modal-overlay-active');
				host.remove();
				if (prevPage) document.body.setAttribute('data-page', prevPage);
				else document.body.removeAttribute('data-page');

				return {
					widthCliffOk, uikitTabletOk, overviewTabletOk, graphsRtOk, ifaceTabletOk,
					switchScrollOk, procScrollOk, routesScrollOk, pkgScrollOk, upnpScrollOk,
					genWrapperScrollOk, modalTblScrollOk, docNoOverflow
				};
			})()`);
			assert(
				tabRes && Object.values(tabRes).every(Boolean),
				`Headless browser ${tabVp.label} N-20261206-01 tablet table & width-cliff geometry gate passes (${JSON.stringify(tabRes)})`
			);
		}

		await cdp.evalJs(`(() => {
			document.querySelectorAll('.au-main-wrap, .au-sidebar').forEach(el => { el.style.transition = el.dataset.auPrevTr || ''; delete el.dataset.auPrevTr; });
		})()`);
		await cdp.call('Emulation.clearDeviceMetricsOverride');

		// Real browser N-20261208-01 DHCP static lease empty/none -> neutral Default pill + zh/en & poll idempotency
		await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
		const dhcpDefLeaseRes = await cdp.evalJs(`(async () => {
			const prevLang = document.documentElement.getAttribute('lang');
			const prevDark = document.documentElement.classList.contains('au-dark');
			document.documentElement.setAttribute('lang', 'zh-cn');
			document.documentElement.classList.remove('au-dark');
			switchScene('dhcp', 'admin-network-dhcp', '网络', 'DHCP', 'dhcp');
			const waitTick = () => new Promise(r => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 140));
			await waitTick();

			const tbl = document.querySelector('#cbi-dhcp-host .table');
			const body = (tbl && tbl.tBodies && tbl.tBodies[0]) || tbl;
			const rows = Array.from(tbl ? tbl.querySelectorAll('.tr:not(.table-titles)') : []);
			const permPill = rows[0] ? rows[0].querySelector('.au-lease-ttl') : null;
			const defPill = rows[2] ? rows[2].querySelector('.au-lease-ttl') : null;
			const okPill = document.querySelector('#lease_status_table .au-lease-ttl[data-au-ttl="ok"]');

			const zhInitialOk = !!(
				permPill && permPill.getAttribute('data-au-ttl') === 'perm' && permPill.textContent === '∞ 永久' && !permPill.hasAttribute('title') &&
				defPill && defPill.getAttribute('data-au-ttl') === 'def' && defPill.textContent === '默认' && defPill.getAttribute('title') === '跟随接口默认租期' &&
				okPill
			);
			const defCsL = defPill ? getComputedStyle(defPill) : null;
			const okCsL = okPill ? getComputedStyle(okPill) : null;
			const permCsL = permPill ? getComputedStyle(permPill) : null;
			const lightDistinctOk = !!(defCsL && okCsL && permCsL && defCsL.color !== okCsL.color && defCsL.backgroundColor !== okCsL.backgroundColor && defCsL.color !== permCsL.color);

			document.documentElement.classList.add('au-dark');
			await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
			const defCsD = defPill ? getComputedStyle(defPill) : null;
			const okCsD = okPill ? getComputedStyle(okPill) : null;
			const darkDistinctOk = !!(defCsD && okCsD && defCsD.color !== okCsD.color && defCsD.backgroundColor !== okCsD.backgroundColor);
			document.documentElement.classList.remove('au-dark');

			// Pass 2 idempotency + Chinese placeholder (未指定) dynamic row
			const zhProbe = document.createElement('tr');
			zhProbe.className = 'tr';
			zhProbe.innerHTML = '<td class="td">Probe-ZH</td><td class="td">02:00:00:00:00:41</td><td class="td">192.168.1.41</td><td class="td"><em>未指定</em></td><td class="td cbi-section-actions"><div><button class="cbi-button">编辑</button></div></td>';
			body.appendChild(zhProbe);
			await waitTick();
			const zhProbePill = zhProbe.querySelector('.au-lease-ttl');
			const defPillsInRow2 = rows[2] ? rows[2].querySelectorAll('.au-lease-ttl').length : 0;
			const zhIdempotentOk = !!(
				defPillsInRow2 === 1 &&
				defPill && defPill.getAttribute('data-au-ttl') === 'def' && defPill.textContent === '默认' && defPill.getAttribute('title') === '跟随接口默认租期' &&
				zhProbePill && zhProbePill.getAttribute('data-au-ttl') === 'def' && zhProbePill.textContent === '默认' && zhProbePill.getAttribute('title') === '跟随接口默认租期'
			);

			// English locale render + pass 2 idempotency
			document.documentElement.setAttribute('lang', 'en');
			const enProbe = document.createElement('tr');
			enProbe.className = 'tr';
			enProbe.innerHTML = '<td class="td">Probe-EN</td><td class="td">02:00:00:00:00:42</td><td class="td">192.168.1.42</td><td class="td"><em>none</em></td><td class="td cbi-section-actions"><div><button class="cbi-button">Edit</button></div></td>';
			body.appendChild(enProbe);
			await waitTick();
			const enBump = document.createElement('span');
			enProbe.appendChild(enBump);
			enBump.remove();
			await waitTick();
			const enProbePill = enProbe.querySelector('.au-lease-ttl');
			const enIdempotentOk = !!(
				enProbe.querySelectorAll('.au-lease-ttl').length === 1 &&
				enProbePill && enProbePill.getAttribute('data-au-ttl') === 'def' &&
				enProbePill.textContent === 'Default' &&
				enProbePill.getAttribute('title') === 'Follow interface default lease time'
			);

			zhProbe.remove();
			enProbe.remove();
			if (prevLang !== null) document.documentElement.setAttribute('lang', prevLang);
			else document.documentElement.removeAttribute('lang');
			document.documentElement.classList.toggle('au-dark', prevDark);
			return { zhInitialOk, lightDistinctOk, darkDistinctOk, zhIdempotentOk, enIdempotentOk };
		})()`);
		assert(
			dhcpDefLeaseRes && Object.values(dhcpDefLeaseRes).every(Boolean),
			`Headless browser DHCP static lease empty/none renders neutral Default pill (def) with light/dark distinction and zh/en poll idempotency (${JSON.stringify(dhcpDefLeaseRes)})`
		);

		// Real browser N-20261209-01 package-manager .au-pin-ico vertical centering inside .label pill
		const pinIcoRes = await cdp.evalJs(`(async () => {
			switchScene('packages', 'admin-system-package-manager', '系统', '软件包', 'packages');
			await new Promise(r => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 140));
			const lbl = document.querySelector('#scene-packages #packages .td:nth-child(2) .label');
			const ico = lbl ? lbl.querySelector('.au-pin-ico') : null;
			const svg = ico ? ico.querySelector('svg') : null;
			if (!lbl || !ico || !svg) return { found: false };
			const lr = lbl.getBoundingClientRect();
			const ir = ico.getBoundingClientRect();
			const sr = svg.getBoundingClientRect();
			const deltaY = Math.abs((ir.top + ir.bottom) / 2 - (lr.top + lr.bottom) / 2);
			const svgDeltaY = Math.abs((sr.top + sr.bottom) / 2 - (lr.top + lr.bottom) / 2);
			const inBounds = ir.top >= lr.top - 0.5 && ir.bottom <= lr.bottom + 0.5 &&
				ir.left >= lr.left - 0.5 && ir.right <= lr.right + 0.5 &&
				sr.top >= lr.top - 0.5 && sr.bottom <= lr.bottom + 0.5;
			return {
				found: true,
				noTransform: getComputedStyle(ico).transform === 'none',
				centered: deltaY <= 1.5 && svgDeltaY <= 1.5,
				inBounds,
				deltaY: Math.round(deltaY * 100) / 100,
				svgDeltaY: Math.round(svgDeltaY * 100) / 100
			};
		})()`);
		assert(
			pinIcoRes && pinIcoRes.found && pinIcoRes.noTransform && pinIcoRes.centered && pinIcoRes.inBounds,
			`Headless browser package-manager .au-pin-ico vertically centers cleanly inside .label pill (${JSON.stringify(pinIcoRes)})`
		);
		await cdp.call('Emulation.clearDeviceMetricsOverride');

		// Real browser 0ms topbar dual prehydration zero-shift/zero-flicker, modal action-bar spacing, & self-healing CDP E2E
		await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
		await cdp.call('Page.navigate', { url: `${baseUrl}/__prehydrate_test?page=admin-status-overview&lang=zh-cn` });
		for (let i = 0; i < 60; i++) {
			if (await cdp.evalJs("document.readyState === 'complete' && !!document.getElementById('au-cmd-trigger')")) break;
			await new Promise(r => setTimeout(r, 40));
		}
		await cdp.evalJs(`(() => {
			sessionStorage.setItem('aurora.nav.cache.v1', JSON.stringify({
				l: 'zh-cn',
				g: [{ k: 'network', t: '网络', i: '<path d="M4 5h16"/>', d: 'admin-network', s: [{ k: 'wizard_demo', t: '配置向导', h: '/cgi-bin/luci/admin/network/wizard_demo', i: '<path d="M4 20 14 10"/>', d: 'admin-network-wizard_demo' }] }],
				a: [],
				t: { 'admin-network-wizard_demo': ['网络', '配置向导'] }
			}));
			sessionStorage.setItem('aurora.topbar.shortcuts.v1', JSON.stringify([{
				id: 'demo-topbar-wizard-btn',
				h: '/cgi-bin/luci/admin/network/wizard_demo',
				t: '配置向导',
				i: '<path d="M4 20 13.8 10.2"/><circle cx="12" cy="12" r="3"/>',
				d: 'admin-network-wizard_demo',
				l: 'zh-cn',
				o: 10
			}]));
			sessionStorage.removeItem('aurora.topbar.pollpages.v1');
		})()`);

		await cdp.call('Page.navigate', { url: `${baseUrl}/__prehydrate_test?page=admin-status-overview&lang=zh-cn` });
		for (let i = 0; i < 60; i++) {
			if (await cdp.evalJs("document.readyState === 'complete' && !!document.getElementById('demo-topbar-wizard-btn')")) break;
			await new Promise(r => setTimeout(r, 40));
		}
		const overviewPreRes = await cdp.evalJs(`(async () => {
			await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
			const box = el => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
			const sc = document.getElementById('demo-topbar-wizard-btn');
			const cmd = document.getElementById('au-cmd-trigger');
			const ind = document.getElementById('indicators');
			const ghost = ind.querySelector('span[data-au-poll-ghost]');
			const picker = document.getElementById('au-theme-picker');
			const bar = document.querySelector('#modal_overlay > .modal > .au-action-bar:last-child');
			const barCs = bar ? getComputedStyle(bar) : null;
			const ghostCs = ghost ? getComputedStyle(ghost) : null;
			const pre = {
				orderOk: !!(sc && cmd && ind && picker && sc.getBoundingClientRect().right <= cmd.getBoundingClientRect().left && cmd.getBoundingClientRect().right <= ind.getBoundingClientRect().left && ind.getBoundingClientRect().right <= picker.getBoundingClientRect().left),
				isCurrent: sc ? sc.classList.contains('is-current') : null,
				preAttr: sc ? sc.getAttribute('data-au-prehydrated') : null,
				ghostCount: ind.querySelectorAll('span[data-au-poll-ghost]').length,
				ghostPe: ghostCs ? ghostCs.pointerEvents : '',
				ghostBox: ghost ? box(ghost) : null,
				scBox: box(sc),
				cmdBox: box(cmd),
				indBox: box(ind),
				pickerBox: box(picker),
				barMarginTop: barCs ? parseFloat(barCs.marginTop) : 0,
				barPaddingTop: barCs ? parseFloat(barCs.paddingTop) : 0,
				barBorderTop: barCs ? barCs.borderTopWidth : ''
			};

			// Simulate preload in-place shortcut takeover & poll-start mounting real clickable poll-status
			sc.removeAttribute('data-au-prehydrated');
			sc.classList.toggle('is-current', false);
			let clicked = 0;
			const realPill = document.createElement('span');
			realPill.setAttribute('data-indicator', 'poll-status');
			realPill.setAttribute('data-style', 'active');
			realPill.textContent = '刷新';
			realPill.addEventListener('click', () => { clicked++; });
			ind.appendChild(realPill);
			document.dispatchEvent(new CustomEvent('poll-start'));
			window.L.loaded = true;
			document.dispatchEvent(new CustomEvent('luci-loaded'));
			await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
			realPill.click();

			const post = {
				ghostAfter: ind.querySelectorAll('span[data-au-poll-ghost]').length,
				realCount: ind.querySelectorAll('span[data-indicator="poll-status"]').length,
				realBox: box(realPill),
				scBox: box(sc),
				cmdBox: box(cmd),
				indBox: box(ind),
				pickerBox: box(picker),
				clicked,
				pollCache: JSON.parse(sessionStorage.getItem('aurora.topbar.pollpages.v1') || '{}')
			};
			const diff = (a, b) => Math.max(Math.abs(a.left - b.left), Math.abs(a.width - b.width), Math.abs(a.top - b.top), Math.abs(a.height - b.height));
			return {
				pre,
				post,
				maxShift: Math.max(diff(pre.scBox, post.scBox), diff(pre.cmdBox, post.cmdBox), diff(pre.indBox, post.indBox), diff(pre.pickerBox, post.pickerBox), diff(pre.ghostBox, post.realBox))
			};
		})()`);
		assert(
			overviewPreRes &&
			overviewPreRes.pre.orderOk &&
			overviewPreRes.pre.isCurrent === false &&
			overviewPreRes.pre.preAttr === '1' &&
			overviewPreRes.pre.ghostCount === 1 &&
			overviewPreRes.pre.ghostPe === 'none' &&
			overviewPreRes.pre.barMarginTop >= 14 &&
			overviewPreRes.pre.barPaddingTop >= 10 &&
			overviewPreRes.pre.barBorderTop === '1px' &&
			overviewPreRes.post.ghostAfter === 0 &&
			overviewPreRes.post.realCount === 1 &&
			overviewPreRes.post.clicked === 1 &&
			overviewPreRes.post.pollCache['admin-status-overview'] === true &&
			overviewPreRes.maxShift <= 0.5,
			`Headless browser 0ms topbar dual prehydration keeps exact visual order, zero layout shift (maxShift=${overviewPreRes?.maxShift?.toFixed(2)}px), clickable takeover, and modal .au-action-bar spacing`
		);

		// Non-polling wizard target page + <=900px mobile icon square fold
		await cdp.call('Page.navigate', { url: `${baseUrl}/__prehydrate_test?page=admin-network-wizard_demo&lang=zh-cn` });
		for (let i = 0; i < 60; i++) {
			if (await cdp.evalJs("document.readyState === 'complete' && !!document.getElementById('demo-topbar-wizard-btn')")) break;
			await new Promise(r => setTimeout(r, 40));
		}
		const wizardPreRes = await cdp.evalJs(`(async () => {
			await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
			const sc = document.getElementById('demo-topbar-wizard-btn');
			const ind = document.getElementById('indicators');
			const before = sc.getBoundingClientRect();
			sc.removeAttribute('data-au-prehydrated');
			await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
			const after = sc.getBoundingClientRect();
			return {
				isCurrent: sc.classList.contains('is-current'),
				ariaCurrent: sc.getAttribute('aria-current'),
				ghostCount: ind.querySelectorAll('span[data-au-poll-ghost]').length,
				shift: Math.max(Math.abs(before.left - after.left), Math.abs(before.width - after.width))
			};
		})()`);
		await cdp.call('Emulation.setDeviceMetricsOverride', { width: 820, height: 1024, deviceScaleFactor: 1, mobile: false });
		await new Promise(r => setTimeout(r, 80));
		const mobileShortcutRes = await cdp.evalJs(`(() => {
			const sc = document.getElementById('demo-topbar-wizard-btn');
			const lbl = sc.querySelector('.au-topbar-shortcut-label');
			const r = sc.getBoundingClientRect();
			return { w: r.width, h: r.height, lblDisplay: getComputedStyle(lbl).display };
		})()`);
		assert(
			wizardPreRes.isCurrent &&
			wizardPreRes.ariaCurrent === 'page' &&
			wizardPreRes.ghostCount === 0 &&
			wizardPreRes.shift <= 0.5 &&
			mobileShortcutRes.lblDisplay === 'none' &&
			Math.abs(mobileShortcutRes.w - mobileShortcutRes.h) <= 1,
			`Headless browser prehydrates active shortcut with zero poll-ghost on static page (shift=${wizardPreRes.shift}px) and collapses to square icon at 820px`
		);

		// Self-healing test: temporarily remembered polling page becomes static -> ghost auto-removed & marked false after 1200ms
		await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
		await cdp.evalJs(`sessionStorage.setItem('aurora.topbar.pollpages.v1', JSON.stringify({ 'admin-network-wizard_demo': true }))`);
		await cdp.call('Page.navigate', { url: `${baseUrl}/__prehydrate_test?page=admin-network-wizard_demo&lang=zh-cn` });
		for (let i = 0; i < 60; i++) {
			if (await cdp.evalJs("document.readyState === 'complete' && !!document.getElementById('indicators')")) break;
			await new Promise(r => setTimeout(r, 40));
		}
		const healBefore = await cdp.evalJs(`(() => {
			const c = document.querySelectorAll('#indicators [data-au-poll-ghost]').length;
			window.L.loaded = true;
			document.dispatchEvent(new CustomEvent('luci-loaded'));
			return c;
		})()`);
		await new Promise(r => setTimeout(r, 1300));
		let healAfter = null;
		for (let i = 0; i < 20; i++) {
			healAfter = await cdp.evalJs(`(() => ({
				ghosts: document.querySelectorAll('#indicators [data-au-poll-ghost]').length,
				pollCache: JSON.parse(sessionStorage.getItem('aurora.topbar.pollpages.v1') || '{}')
			}))()`);
			if (healAfter && healAfter.ghosts === 0) break;
			await new Promise(r => setTimeout(r, 100));
		}
		assert(
			healBefore === 1 &&
			healAfter.ghosts === 0 &&
			healAfter.pollCache['admin-network-wizard_demo'] === false &&
			pageErrors.length === 0 && consoleErrors.length === 0,
			`Headless browser auto-heals stale poll ghost on static page after luci-loaded fallback (before=${healBefore}, after=${healAfter.ghosts})`
		);
		await cdp.call('Emulation.clearDeviceMetricsOverride');
	} finally {
		if (cdp) cdp.close();
		if (proc) {
			try { proc.kill(); } catch {}
			await new Promise(r => { proc.once('exit', r); setTimeout(r, 1500); });
		}
		server.close();
		try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
	}
}

await runBrowserE2E();

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
