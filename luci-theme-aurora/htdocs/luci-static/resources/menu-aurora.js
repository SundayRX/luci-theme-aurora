'use strict';
'require baseclass';
'require ui';
/* Aurora Sidebar — Copyright (C) 2026 SundayRX — Apache-2.0 */
var ICON_PATHS = {
	status: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
	realtime: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
	logs: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8m8 4H8"/>',
	processes: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="5" cy="6" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="5" cy="18" r="1"/>',
	routes: '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h5a4 4 0 0 1 4 4v5M6 9v6a4 4 0 0 0 4 4h5"/>',
	channel_analysis: '<path d="M2 20h20M5 20v-6m4 6V9m4 11v-8m4 8V6m4 14v-4"/>',
	firewall: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
	iface: '<path d="M4 5h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-3l-1 2H8l-1-2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 9v3m4-3v3m4-3v3"/>',
	wireless: '<path d="M5 12.6a11 11 0 0 1 14.1 0M1.4 9a16 16 0 0 1 21.2 0M8.5 16.1a6 6 0 0 1 7 0"/><circle cx="12" cy="20" r="1"/>',
	dhcp: '<rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M12 8v4"/>',
	bind: '<path d="M9 17H7a5 5 0 0 1 0-10h2m6 0h2a5 5 0 1 1 0 10h-2M8 12h8"/>',
	dns: '<circle cx="12" cy="12" r="9"/><path d="M2 12h20M12 3a15.3 15.3 0 0 1 4 9 15.3 15.3 0 0 1-4 9 15.3 15.3 0 0 1-4-9 15.3 15.3 0 0 1 4-9z"/>',
	ddns: '<circle cx="9.5" cy="14.5" r="6.5"/><path d="M3 14.5h13M9.5 8a10 10 0 0 1 2.6 6.5A10 10 0 0 1 9.5 21a10 10 0 0 1-2.6-6.5A10 10 0 0 1 9.5 8zm6-2.5a5 5 0 0 1 3 3m-1.8-6a8.5 8.5 0 0 1 4.8 4.8"/>',
	diagnostics: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6.4-6.4"/>',
	system: '<g fill="currentColor" stroke="none"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></g>',
	settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
	admin: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
	'package-manager': '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.3 7 12 12l8.7-5M12 22V12"/>',
	startup: '<circle cx="12" cy="12" r="9"/><path d="M10 8l6 4-6 4z"/>',
	crontab: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4"/>',
	ntp: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
	autoreboot: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l3 2"/>',
	mounts: '<rect x="2" y="13" width="20" height="8" rx="2"/><path d="M5.4 5.1 2 13h20l-3.4-7.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.8 1.1zM6 17h.01M10 17h.01"/>',
	leds: '<path d="M9 18h6m-5 4h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
	flash: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m14-7-5-5-5 5m5-5v12"/>',
	files: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9l-2-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2zm8-10v6m-3-3 3-3 3 3"/>',
	reboot: '<path d="M18.4 6.6a9 9 0 1 1-12.8 0M12 2v10"/>',
	ttyd: '<path d="M4 17l6-6-6-6m8 14h8"/>',
	aurora: '<path d="M12 2a10 10 0 0 0 0 20c1.4 0 2.5-1.1 2.5-2.5 0-.6-.2-1.2-.6-1.6-.4-.5-.6-1-.6-1.6a2.5 2.5 0 0 1 2.5-2.5H18a4 4 0 0 0 4-4c0-4.4-4.5-7.8-10-7.8z"/><circle cx="7.5" cy="11.5" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15.5" cy="8.5" r="1"/>',
	services: '<path d="M4 7h3a1 1 0 0 0 1-1V5a2 2 0 0 1 4 0v1a1 1 0 0 0 1 1h3a1 1 0 0 1 1 1v3a1 1 0 0 0 1 1h1a2 2 0 0 1 0 4h-1a1 1 0 0 0-1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-1a2 2 0 0 0-4 0v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a2 2 0 0 0 0-4H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/>',
	clash: '<path d="M5 4.2l4.2 3.3a8.6 8.6 0 0 1 5.6 0L19 4.2c.8 2.3 1.2 4.8 1.2 7.3 0 5-3.6 8.3-8.2 8.3S3.8 16.5 3.8 11.5c0-2.5.4-5 1.2-7.3z"/><g fill="currentColor" stroke="none"><ellipse cx="8.6" cy="13.2" rx="1.6" ry="1.05" transform="rotate(18 8.6 13.2)"/><ellipse cx="15.4" cy="13.2" rx="1.6" ry="1.05" transform="rotate(-18 15.4 13.2)"/><path d="M10.9 15.8h2.2l-1.1 1.3z"/></g>',
	proxy: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/>',
	media: '<rect x="3" y="4.5" width="18" height="12.5" rx="2"/><path d="M8 20h8M12 17v3M10.5 8.8l4 2-4 2z"/>',
	media_sync: '<path d="M10 14.5H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4M5.5 18h4M7.5 14.5V18M9.3 7l3.8 2-3.8 2z"/><path d="M21 19.5a4.3 4.3 0 1 1 .2-4.6M21.8 11.8v3.4h-3.4"/>',
	stream: '<rect x="3" y="4.5" width="18" height="12.5" rx="2"/><path d="M8 20h8M12 17v3M10.5 8.8l4 2-4 2z"/>',
	bandwidth: '<path d="M7 20V4M3 8l4-4 4 4m6-4v16m-4-4 4 4 4-4"/>',
	game: '<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4M8 10v4"/><circle cx="15.5" cy="11" r=".8"/><circle cx="17.5" cy="13" r=".8"/>',
	timer: '<path d="M5 2h14M5 22h14M7 2v4a5 5 0 0 0 10 0V2M7 22v-4a5 5 0 0 1 10 0v4"/>',
	key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9m-3 3 3 3m-5.5-.5 2 2"/>',
	docker: '<path d="M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>',
	statistics: '<path d="M3 3v18h18M18 17V9m-5 8V5m-5 12v-3"/>',
	upnp: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4m0-11-6.8 4"/>',
	gauge: '<path d="M12 14l4-4M3.3 19a10 10 0 1 1 17.4 0"/>',
	qos: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
	control: '<path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M2 14h4m4-6h4m4 8h4"/>',
	logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 12 5-5-5-5m5 5H9"/>',
	item: '<path d="M4 7h3a1 1 0 0 0 1-1V5a2 2 0 0 1 4 0v1a1 1 0 0 0 1 1h3a1 1 0 0 1 1 1v3a1 1 0 0 0 1 1h1a2 2 0 0 1 0 4h-1a1 1 0 0 0-1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-1a2 2 0 0 0-4 0v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a2 2 0 0 0 0-4H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/>'
};
var ICON_ALIAS = { overview: 'status', routesj: 'routes', nftables: 'firewall', opkg: 'package-manager', graphs: 'statistics', theme: 'aurora' };
var ICON_RULES = [
	['autoreboot', /autoreboot|sched.*reboot/], ['reboot', /reboot/], ['ntp', /ntp|time.?sync/],
	['crontab', /cron|sched.*task/], ['timer', /\bmia\b|access.?sched|parent|time.?control/],
	['logs', /log|syslog|dmesg/], ['wireless', /wifi|wireless|radio/],
	['clash', /clash|mihomo|nikki/],
	['proxy', /passwall|ssr|v2ray|sing.?box|vpn|wireguard|tailscale|zerotier|proxy/],
	['firewall', /fire|nft|iptab|fw/], ['ttyd', /term|tty|ssh/], ['package-manager', /pkg|opkg|apk|software/],
	['bandwidth', /nlbw|bandwidth|vnstat|traffic/], ['statistics', /stat|graph/], ['control', /collectd|setup/],
	['game', /game|boost/], ['gauge', /eqos|qos|sqm|speed/], ['qos', /turbo|accel|offload/],
	['files', /transfer|file|folder|upload|samba|smb|webdav/], ['mounts', /mount|disk|storage|nas/],
	['ddns', /ddns|dynamic.?dns/], ['dns', /dns/], ['bind', /arp|mac|bind/], ['dhcp', /dhcp|host/],
	['media_sync', /(?:iptv|epg|playlist|\btv\b).*(?:sync|同步)|(?:sync|同步).*(?:iptv|epg|playlist|\btv\b)/],
	['media', /iptv|\btv\b/], ['stream', /rtp|udpxy|stream|media|cast|broadcast/],
	['key', /kms|vlmcsd|cert|acme|key/], ['upnp', /upnp|pcp/], ['aurora', /theme|aurora|argon|config/]
];
function resolveIcon(name, fallbackKey, title, isSub) {
	var k = String(name || '').toLowerCase();
	if (k === 'network') return isSub ? ICON_PATHS.iface : ICON_PATHS.dns;
	if (k === 'system' && isSub) return ICON_PATHS.settings;
	if (ICON_PATHS[k]) return ICON_PATHS[k];
	if (ICON_ALIAS[k]) return ICON_PATHS[ICON_ALIAS[k]];
	var s = k + ' ' + String(title || '').toLowerCase();
	for (var i = 0; i < ICON_RULES.length; i++)
		if (ICON_RULES[i][1].test(s)) return ICON_PATHS[ICON_RULES[i][0]];
	return isSub ? ICON_PATHS.item : (ICON_PATHS[ICON_ALIAS[fallbackKey] || fallbackKey] || ICON_PATHS.item);
}
function makeSvg(innerHtml, size) {
	var span = document.createElement('span');
	span.className = 'au-nav-icon';
	span.setAttribute('aria-hidden', 'true');
	var s = size || 15;
	span.innerHTML = '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' + innerHtml + '</svg>';
	return span;
}
function makeChevron() {
	var span = document.createElement('span');
	span.className = 'au-nav-chevron';
	span.setAttribute('aria-hidden', 'true');
	span.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';
	return span;
}
var NAV_SCROLL_KEY = 'aurora.nav.scroll';
var NAV_CACHE_KEY = 'aurora.nav.cache.v1';
function loadGroupState() {
	try { return JSON.parse(sessionStorage.getItem('aurora.nav.groups') || '{}') || {}; } catch (e) { return {}; }
}
function saveGroupState(map) {
	try { sessionStorage.setItem('aurora.nav.groups', JSON.stringify(map)); } catch (e) {}
}
function loadNavScroll() {
	try {
		var v = parseInt(sessionStorage.getItem(NAV_SCROLL_KEY) || '', 10);
		return (!isNaN(v) && v >= 0) ? v : NaN;
	} catch (e) { return NaN; }
}
function saveNavScrollVal(v) {
	try {
		if (typeof v === 'number' && !isNaN(v) && v >= 0)
			sessionStorage.setItem(NAV_SCROLL_KEY, String(Math.round(v)));
	} catch (e) {}
}
function clearNavSessionCache() {
	try {
		sessionStorage.removeItem(NAV_CACHE_KEY);
		sessionStorage.removeItem(NAV_SCROLL_KEY);
	} catch (e) {}
}
return baseclass.extend({
	__init__: function () {
		this._cmdEntries = [];
		this._cmdFiltered = [];
		this._cmdSelected = 0;
		this._cmdOverlay = null;
		this._cmdInput = null;
		this._cmdList = null;
		this._restoringScroll = false;
		this._scrollRaf = 0;
		this._pendingNavCache = null;
		this.bindControls();
		this.restoreSystemChip();
		this.patchDynamicListFocus();
		this.patchDropdownViewportFlip();
		ui.menu.load().then(L.bind(this.render, this));
	},
	restoreSystemChip: function () {
		var sync = function (box, items, opts) {
			var chip = box.closest('.au-sys-chip'), o = opts || {}, has = {};
			if (chip && typeof o.bands === 'string') chip.setAttribute('data-au-wifi-bands', o.bands);
			var b = chip && chip.hasAttribute('data-au-wifi-bands') ? chip.getAttribute('data-au-wifi-bands') : null;
			var ok = function (s) { return s === 'cpu' || b === null || b.indexOf(s) >= 0; };
			(items || []).forEach(function (it) { if (it && it.v && ok(it.s)) has[it.s] = 1; });
			['2g', '5g'].forEach(function (id) {
				var e = (!ok(id) || (o.replaceWifi && !has[id])) && box.querySelector('[data-au-sensor="' + id + '"]');
				if (e) e.remove();
			});
			(items || []).forEach(function (it) {
				if (!it || !it.v || !ok(it.s)) return;
				var el = box.querySelector('[data-au-sensor="' + it.s + '"]') || box.appendChild(Object.assign(document.createElement('span'), { className: 'au-sys-temp' }));
				el.setAttribute('data-au-sensor', it.s);
				el.setAttribute('data-au-temp-level', it.l || 'ok');
				if (it.t) el.title = it.t;
				el.innerHTML = '<span class="au-sys-temp-k"></span>';
				el.firstChild.textContent = it.k;
				el.appendChild(document.createTextNode(it.v));
			});
			return ['cpu', '2g', '5g'].map(function (id) {
				var el = box.querySelector('[data-au-sensor="' + id + '"]');
				if (!el) return null;
				box.appendChild(el);
				var k = el.firstChild ? el.firstChild.textContent : '';
				return { s: id, k: k, v: (el.textContent || '').slice(k.length), l: el.getAttribute('data-au-temp-level') || 'ok', t: el.title || '' };
			}).filter(Boolean);
		};
		window.__auroraSysTemp = sync;
		try {
			var box = document.getElementById('au-sys-temps'), raw = sessionStorage.getItem('aurora.sys.temps');
			if (box && !box.children.length && raw) sync(box, JSON.parse(raw));
			var ver = sessionStorage.getItem('aurora.sys.ver'), verEl = document.querySelector('.au-sys-ver');
			if (verEl && ver && !verEl.getAttribute('data-au-orig')) { verEl.setAttribute('data-au-orig', verEl.textContent || ''); verEl.textContent = verEl.title = ver; }
		} catch (e) {}
	},
	patchDropdownViewportFlip: function () {
		var proto = ui.Dropdown && ui.Dropdown.prototype;
		var openDropdown = proto && proto.openDropdown;
		if (typeof openDropdown !== 'function' || openDropdown._auroraFlipGuard)
			return;
		var applyViewportDirection = function (sb, isPrePaint) {
			if (!sb || !sb.hasAttribute || !sb.hasAttribute('open')) return;
			var ul = sb.querySelector(':scope > ul.dropdown');
			if (!ul) return;
			var sbRect = sb.getBoundingClientRect();
			var vh = window.innerHeight || document.documentElement.clientHeight || 0;
			var spaceBelow = Math.max(0, vh - sbRect.bottom);
			var spaceAbove = Math.max(0, sbRect.top - 60);
			var itemCount = ul.children ? ul.children.length : 0;
			var estH = Math.max(ul.scrollHeight || 0, itemCount > 0 ? (itemCount * 30 + 12) : 64);
			var uiMax = isPrePaint ? 320 : (parseFloat(ul.style.maxHeight) || 320);
			var neededH = Math.min(estH, uiMax);
			if (spaceBelow >= neededH + 10) {
				sb.removeAttribute('data-au-flip');
				ul.style.bottom = '';
				if (!ul.style.top)
					ul.style.top = Math.round(sbRect.height) + 'px';
				if (!isPrePaint && uiMax > spaceBelow - 10 && spaceBelow > 80)
					ul.style.maxHeight = Math.floor(spaceBelow - 10) + 'px';
			} else if (spaceAbove > spaceBelow) {
				sb.setAttribute('data-au-flip', 'up');
				ul.style.top = '';
				ul.style.bottom = Math.round(sbRect.height + 6) + 'px';
				if (!isPrePaint) {
					var maxUp = Math.max(80, Math.floor(spaceAbove - 8));
					if (uiMax > maxUp)
						ul.style.maxHeight = maxUp + 'px';
				}
			} else {
				sb.removeAttribute('data-au-flip');
				ul.style.bottom = '';
				if (!isPrePaint && spaceBelow > 60)
					ul.style.maxHeight = Math.floor(spaceBelow - 10) + 'px';
			}
			var vw = window.innerWidth || document.documentElement.clientWidth || 0;
			if (vw > 0) {
				sb.removeAttribute('data-au-align');
				var ur = ul.getBoundingClientRect();
				if (ur.width > 0) {
					if (ur.left < 8 && (vw - sbRect.left >= sbRect.right || sbRect.left + ur.width <= vw - 4))
						sb.setAttribute('data-au-align', 'left');
					else if (ur.right > vw - 8 && (sbRect.right > vw - sbRect.left || sbRect.right - ur.width >= 4))
						sb.setAttribute('data-au-align', 'right');
				}
			}
		};
		var guarded = function (sb) {
			var res = openDropdown.apply(this, arguments);
			if (sb && sb.hasAttribute && sb.hasAttribute('open')) {
				applyViewportDirection(sb, true);
				requestAnimationFrame(function () {
					applyViewportDirection(sb, false);
				});
			}
			return res;
		};
		guarded._auroraFlipGuard = true;
		proto.openDropdown = guarded;
		var closeDropdown = proto.closeDropdown;
		if (typeof closeDropdown === 'function' && !closeDropdown._auroraFlipGuard) {
			var guardedClose = function (sb) {
				if (sb && sb.removeAttribute) {
					sb.removeAttribute('data-au-flip');
					sb.removeAttribute('data-au-align');
				}
				return closeDropdown.apply(this, arguments);
			};
			guardedClose._auroraFlipGuard = true;
			proto.closeDropdown = guardedClose;
		}
	},
	patchDynamicListFocus: function () {
		var proto = ui.Dropdown && ui.Dropdown.prototype;
		var setFocus = proto && proto.setFocus;
		if (typeof setFocus !== 'function' || setFocus._auroraGuard)
			return;
		var guarded = function (node, item) {
			if (item && !item.parentNode && node && node.closest('.cbi-dynlist'))
				return;
			return setFocus.apply(this, arguments);
		};
		guarded._auroraGuard = true;
		proto.setFocus = guarded;
	},
	bindControls: function () {
		var self = this;
		var menuBtn = document.querySelector('.au-menu-toggle');
		var mask = document.querySelector('.au-drawer-mask');
		var collapseBtn = document.getElementById('au-sidebar-collapse');
		var cmdTrigger = document.getElementById('au-cmd-trigger');
		var navMount = document.getElementById('au-nav-mount');
		if (navMount) {
			navMount.addEventListener('scroll', function () {
				if (self._restoringScroll || self._scrollRaf)
					return;
				self._scrollRaf = requestAnimationFrame(function () {
					self._scrollRaf = 0;
					self.saveNavScroll();
				});
			}, { passive: true });
		}
		window.addEventListener('pagehide', function () { self.saveNavScroll(); });
		if (menuBtn)
			menuBtn.addEventListener('click', function () { self.toggleMobileDrawer(); });
		if (mask)
			mask.addEventListener('click', function () { self.closeMobileDrawer(); });
		if (collapseBtn) {
			collapseBtn.addEventListener('click', function () {
				var compact = document.documentElement.classList.toggle('au-sidebar-compact');
				try { localStorage.setItem('aurora.sidebar.compact', compact ? '1' : '0'); } catch (e) {}
			});
		}
		if (cmdTrigger)
			cmdTrigger.addEventListener('click', function () { self.openCommandPalette(); });
		document.addEventListener('keydown', function (ev) {
			if (ev.key === 'Escape') {
				if (self._cmdOverlay && self._cmdOverlay.classList.contains('open')) {
					self.closeCommandPalette();
					return;
				}
				self.closeMobileDrawer();
				return;
			}
			if ((ev.ctrlKey || ev.metaKey) && ev.key && ev.key.toLowerCase() === 'k') {
				if (document.documentElement.getAttribute('data-aurora-cmd') === '0')
					return;
				ev.preventDefault();
				if (self._cmdOverlay && self._cmdOverlay.classList.contains('open'))
					self.closeCommandPalette();
				else
					self.openCommandPalette();
			}
		});
	},
	saveNavScroll: function () {
		var mount = document.getElementById('au-nav-mount');
		if (!this._restoringScroll && mount && mount.childElementCount > 0)
			saveNavScrollVal(mount.scrollTop);
	},
	ensureActiveNavVisible: function (mount) {
		mount = mount || document.getElementById('au-nav-mount');
		if (!mount)
			return;
		var active = mount.querySelector('.au-nav-link.active');
		if (!active)
			return;
		var mr = mount.getBoundingClientRect();
		var ar = active.getBoundingClientRect();
		if (mr.height > 0 && ar.height > 0 && (ar.top < mr.top + 12 || ar.bottom > mr.bottom - 12)) {
			mount.scrollTop = Math.max(0, mount.scrollTop + (ar.top + ar.height / 2) - (mr.top + mr.height / 2));
			saveNavScrollVal(mount.scrollTop);
		}
	},
	toggleMobileDrawer: function () {
		var self = this;
		var sidebar = document.getElementById('mainmenu');
		var mask = document.querySelector('.au-drawer-mask');
		var btn = document.querySelector('.au-menu-toggle');
		if (!sidebar || !mask)
			return;
		var opening = !sidebar.classList.contains('active');
		sidebar.classList.toggle('active', opening);
		mask.classList.toggle('active', opening);
		if (btn)
			btn.setAttribute('aria-expanded', opening ? 'true' : 'false');
		if (opening)
			requestAnimationFrame(function () { self.ensureActiveNavVisible(); });
	},
	closeMobileDrawer: function () {
		var sidebar = document.getElementById('mainmenu');
		var mask = document.querySelector('.au-drawer-mask');
		var btn = document.querySelector('.au-menu-toggle');
		if (sidebar) sidebar.classList.remove('active');
		if (mask) mask.classList.remove('active');
		if (btn) btn.setAttribute('aria-expanded', 'false');
	},
	render: function (tree) {
		var node = tree;
		var url = '';
		this._cmdEntries = [];
		this._navTrails = {};
		this._pendingNavCache = null;
		this.renderModeMenu(tree);
		this.indexCommandTree(tree, '', [], null);
		if (this._pendingNavCache) {
			this._pendingNavCache.t = this._navTrails;
			try { sessionStorage.setItem(NAV_CACHE_KEY, JSON.stringify(this._pendingNavCache)); } catch (e) {}
		}
		this.updateBreadcrumb(tree);
		if (L.env.dispatchpath.length >= 3) {
			for (var i = 0; i < 3 && node; i++) {
				node = node.children ? node.children[L.env.dispatchpath[i]] : null;
				url = url + (url ? '/' : '') + L.env.dispatchpath[i];
			}
			if (node)
				this.renderTabMenu(node, url);
		}
	},
	renderModeMenu: function (tree) {
		var menu = document.getElementById('modemenu');
		var children = ui.menu.getChildren(tree);
		for (var i = 0; i < children.length; i++) {
			var isActive = L.env.requestpath.length
				? (children[i].name === L.env.requestpath[0])
				: (i === 0);
			if (menu) {
				menu.appendChild(E('li', {}, [
					E('a', {
						'href': L.url(children[i].name),
						'class': isActive ? 'active' : null
					}, [ _(children[i].title) ])
				]));
			}
			if (isActive)
				this.renderMainMenu(children[i], children[i].name);
		}
		if (menu && menu.children.length > 1)
			menu.style.display = '';
	},
	renderMainMenu: function (tree, url) {
		var groups = ui.menu.getChildren(tree);
		if (!groups.length)
			return;
		var self = this;
		var activeGrpIdx = -1;
		for (var gi = 0; gi < groups.length; gi++) {
			if (ui.menu.getChildren(groups[gi]).length > 0 && L.env.dispatchpath[1] === groups[gi].name) {
				activeGrpIdx = gi;
				break;
			}
		}
		if (activeGrpIdx < 0) {
			for (var gf = 0; gf < groups.length; gf++) {
				if (ui.menu.getChildren(groups[gf]).length > 0) {
					activeGrpIdx = gf;
					break;
				}
			}
		}
		var navList = E('div', { 'class': 'au-nav-groups' });
		var standaloneItems = [];
		var cacheGroups = [];
		var cacheStandalone = [];
		for (var i = 0; i < groups.length; i++) {
			var grp = groups[i];
			var grpUrl = url + '/' + grp.name;
			var subItems = ui.menu.getChildren(grp);
			var grpTitle = _(grp.title);
			var isGrpActive = (L.env.dispatchpath[1] === grp.name);
			if (subItems.length === 0) {
				standaloneItems.push(grp);
				continue;
			}
			var isOpen = (i === activeGrpIdx);
			var firstSubHref = L.url(grpUrl, subItems[0].name);
			var grpIcon = resolveIcon(grp.name, 'default');
			var headBtn = E('button', {
				'type': 'button',
				'class': 'au-nav-group-head' + (isGrpActive ? ' is-active' : ''),
				'title': grpTitle,
				'data-nav-key': grp.name,
				'aria-expanded': isOpen ? 'true' : 'false'
			}, [
				E('span', { 'class': 'au-nav-group-rail-ico', 'aria-hidden': 'true' }, [ makeSvg(grpIcon, 16) ]),
				E('span', { 'class': 'au-nav-group-title' }, [ grpTitle ]),
				E('span', { 'class': 'au-nav-group-count' }, [ String(subItems.length) ]),
				makeChevron()
			]);
			var subUl = E('ul', { 'class': 'au-nav-group-list' });
			var cacheSubs = [];
			for (var j = 0; j < subItems.length; j++) {
				var sub = subItems[j];
				var isSubActive = isGrpActive && (L.env.dispatchpath[2] === sub.name);
				var subTitle = _(sub.title);
				var subIcon = resolveIcon(sub.name, grp.name, sub.title, true);
				var subHref = L.url(grpUrl, sub.name);
				cacheSubs.push({
					k: sub.name,
					t: subTitle,
					h: subHref,
					i: subIcon,
					d: (grpUrl + '/' + sub.name).replace(/\//g, '-')
				});
				var link = E('a', {
					'href': subHref,
					'class': 'au-nav-link' + (isSubActive ? ' active' : ''),
					'title': subTitle,
					'data-nav-key': sub.name
				}, [
					makeSvg(subIcon, 15),
					E('span', { 'class': 'au-nav-label' }, [ subTitle ])
				]);
				link.addEventListener('click', function () {
					self.saveNavScroll();
					self.closeMobileDrawer();
				});
				subUl.appendChild(E('li', {}, [ link ]));
			}
			cacheGroups.push({
				k: grp.name,
				t: grpTitle,
				i: grpIcon,
				d: grpUrl.replace(/\//g, '-'),
				s: cacheSubs
			});
			var subWrap = E('div', { 'class': 'au-nav-sub-wrap' }, [ subUl ]);
			var section = E('section', {
				'class': 'au-nav-group' + (isOpen ? ' open' : '') + (isGrpActive ? ' is-active-group' : '')
			}, [ headBtn, subWrap ]);
			(function (secEl, btnEl, gName, firstHref) {
				btnEl.addEventListener('click', function () {
					if (document.documentElement.classList.contains('au-sidebar-compact') && window.innerWidth > 960) {
						window.location.href = firstHref;
						return;
					}
					var nextOpen = !secEl.classList.contains('open');
					if (nextOpen) {
						var openSecs = navList.querySelectorAll('.au-nav-group.open');
						for (var k = 0; k < openSecs.length; k++) {
							if (openSecs[k] !== secEl) {
								openSecs[k].classList.remove('open');
								var ob = openSecs[k].querySelector(':scope > .au-nav-group-head');
								if (ob) ob.setAttribute('aria-expanded', 'false');
							}
						}
					}
					secEl.classList.toggle('open', nextOpen);
					btnEl.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
					saveGroupState(nextOpen ? { _active: gName } : {});
				});
			})(section, headBtn, grp.name, firstSubHref);
			navList.appendChild(section);
		}
		if (standaloneItems.length) {
			var tailList = E('ul', { 'class': 'au-nav-standalone' });
			for (var s = 0; s < standaloneItems.length; s++) {
				var stItem = standaloneItems[s];
				var stTitle = _(stItem.title);
				var stActive = (L.env.dispatchpath[1] === stItem.name);
				var stIcon = resolveIcon(stItem.name, 'default');
				var stHref = L.url(url, stItem.name);
				cacheStandalone.push({
					k: stItem.name,
					t: stTitle,
					h: stHref,
					i: stIcon,
					d: (url + '/' + stItem.name).replace(/\//g, '-')
				});
				var stLink = E('a', {
					'href': stHref,
					'class': 'au-nav-link' + (stActive ? ' active' : '') + (stItem.name === 'logout' ? ' is-logout' : ''),
					'title': stTitle,
					'data-nav-key': stItem.name
				}, [
					makeSvg(stIcon, 15),
					E('span', { 'class': 'au-nav-label' }, [ stTitle ])
				]);
				(function (isOut) {
					stLink.addEventListener('click', function () {
						if (isOut) clearNavSessionCache();
						else self.saveNavScroll();
						self.closeMobileDrawer();
					});
				})(stItem.name === 'logout');
				tailList.appendChild(E('li', {}, [ stLink ]));
			}
			navList.appendChild(tailList);
		}
		this._pendingNavCache = {
			l: document.documentElement.lang || '',
			g: cacheGroups,
			a: cacheStandalone
		};
		var mount = document.getElementById('au-nav-mount');
		var sidebar = document.getElementById('mainmenu');
		var targetScroll = NaN;
		if (mount) {
			this._restoringScroll = true;
			targetScroll = (mount.hasAttribute('data-au-prehydrated') && mount.hasAttribute('data-au-user-scrolled'))
				? mount.scrollTop
				: loadNavScroll();
			mount.textContent = '';
			mount.appendChild(navList);
			mount.removeAttribute('data-au-prehydrated');
			mount.removeAttribute('data-au-user-scrolled');
			this.bindNavFilter(mount, navList);
		}
		if (sidebar)
			sidebar.style.display = '';
		if (mount) {
			if (!isNaN(targetScroll))
				mount.scrollTop = targetScroll;
			this.ensureActiveNavVisible(mount);
			requestAnimationFrame(function () {
				self.ensureActiveNavVisible(mount);
				saveNavScrollVal(mount.scrollTop);
				self._restoringScroll = false;
			});
		} else {
			this._restoringScroll = false;
		}
	},
	bindNavFilter: function (mount, navList) {
		if (!mount || !navList)
			return;
		var self = this;
		mount._auNavList = navList;
		var inp = document.getElementById('au-nav-filter');
		if (!inp && mount.parentNode) {
			var wrap = E('div', { 'class': 'au-nav-filter-wrap' });
			var ico = document.createElement('span');
			ico.innerHTML = '<svg class="au-nav-filter-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
			inp = E('input', {
				'type': 'search',
				'class': 'au-nav-filter-inp',
				'id': 'au-nav-filter',
				'placeholder': _('Filter menu...'),
				'aria-label': _('Filter menu...'),
				'autocomplete': 'off',
				'spellcheck': 'false'
			});
			wrap.appendChild(ico.firstChild);
			wrap.appendChild(inp);
			mount.parentNode.insertBefore(wrap, mount);
		}
		if (!inp)
			return;
		var applyFilter = function (rawQuery) {
			var list = mount._auNavList;
			if (!list)
				return;
			var q = String(rawQuery || '').trim().toLowerCase();
			var groups = list.querySelectorAll('.au-nav-group');
			var tail = list.querySelector('.au-nav-standalone');
			var oldEmpty = list.querySelector('.au-nav-filter-empty');
			if (oldEmpty)
				oldEmpty.remove();
			if (!q) {
				for (var i = 0; i < groups.length; i++) {
					var g = groups[i];
					g.hidden = false;
					var btn = g.querySelector(':scope > .au-nav-group-head');
					var key = btn ? (btn.getAttribute('data-nav-key') || '') : '';
					var items = g.querySelectorAll('.au-nav-group-list > li');
					for (var j = 0; j < items.length; j++)
						items[j].hidden = false;
					if (self._preFilterOpen && Object.prototype.hasOwnProperty.call(self._preFilterOpen, key)) {
						var wasOpen = !!self._preFilterOpen[key];
						g.classList.toggle('open', wasOpen);
						if (btn)
							btn.setAttribute('aria-expanded', wasOpen ? 'true' : 'false');
					}
				}
				self._preFilterOpen = null;
				if (tail) {
					tail.hidden = false;
					var sLis = tail.querySelectorAll(':scope > li');
					for (var k = 0; k < sLis.length; k++)
						sLis[k].hidden = false;
				}
				return;
			}
			if (!self._preFilterOpen) {
				var snap = {};
				for (var si = 0; si < groups.length; si++) {
					var sb = groups[si].querySelector(':scope > .au-nav-group-head');
					var sk = sb ? (sb.getAttribute('data-nav-key') || '') : '';
					if (sk)
						snap[sk] = groups[si].classList.contains('open');
				}
				self._preFilterOpen = snap;
			}
			var visibleCount = 0;
			for (var gi = 0; gi < groups.length; gi++) {
				var grp = groups[gi];
				var head = grp.querySelector(':scope > .au-nav-group-head');
				var gKey = (head && head.getAttribute('data-nav-key') || '').toLowerCase();
				var gText = (head && head.title ? head.title : (head ? head.textContent : '')).toLowerCase();
				var gMatch = gKey.indexOf(q) !== -1 || gText.indexOf(q) !== -1;
				var lis = grp.querySelectorAll('.au-nav-group-list > li');
				var grpHits = 0;
				for (var li = 0; li < lis.length; li++) {
					var a = lis[li].querySelector('.au-nav-link');
					var lText = a ? (a.textContent || '').toLowerCase() : '';
					var lKey = a ? (a.getAttribute('data-nav-key') || '').toLowerCase() : '';
					var hit = gMatch || lText.indexOf(q) !== -1 || lKey.indexOf(q) !== -1;
					lis[li].hidden = !hit;
					if (hit)
						grpHits++;
				}
				grp.hidden = grpHits === 0;
				if (grpHits > 0) {
					visibleCount += grpHits;
					grp.classList.add('open');
					if (head)
						head.setAttribute('aria-expanded', 'true');
				}
			}
			if (tail) {
				var tailLis = tail.querySelectorAll(':scope > li');
				var tailHits = 0;
				for (var ti = 0; ti < tailLis.length; ti++) {
					var ta = tailLis[ti].querySelector('.au-nav-link');
					var tText = ta ? (ta.textContent || '').toLowerCase() : '';
					var tKey = ta ? (ta.getAttribute('data-nav-key') || '').toLowerCase() : '';
					var tHit = tText.indexOf(q) !== -1 || tKey.indexOf(q) !== -1;
					tailLis[ti].hidden = !tHit;
					if (tHit)
						tailHits++;
				}
				tail.hidden = tailHits === 0;
				visibleCount += tailHits;
			}
			if (visibleCount === 0)
				list.appendChild(E('div', { 'class': 'au-nav-filter-empty' }, [ _('No matching items') ]));
		};
		mount._auApplyFilter = applyFilter;
		if (!inp._auFilterBound) {
			inp._auFilterBound = true;
			inp.addEventListener('input', function () {
				if (typeof mount._auApplyFilter === 'function')
					mount._auApplyFilter(inp.value);
			});
			inp.addEventListener('keydown', function (ev) {
				if (ev.key === 'Escape') {
					ev.preventDefault();
					ev.stopPropagation();
					inp.value = '';
					if (typeof mount._auApplyFilter === 'function')
						mount._auApplyFilter('');
					inp.blur();
				} else if (ev.key === 'Enter') {
					var q = String(inp.value || '').trim();
					var list = mount._auNavList;
					if (!q || !list)
						return;
					var links = list.querySelectorAll('.au-nav-link');
					for (var i = 0; i < links.length; i++) {
						var li = links[i].closest('li');
						var grp = links[i].closest('.au-nav-group');
						if ((!li || !li.hidden) && (!grp || !grp.hidden)) {
							ev.preventDefault();
							links[i].click();
							return;
						}
					}
				}
			});
		}
		if (inp.value && inp.value.trim())
			applyFilter(inp.value);
	},
	renderTabMenu: function (tree, url, level) {
		var container = document.getElementById('tabmenu');
		var currentLevel = (level || 0) + 1;
		var children = ui.menu.getChildren(tree);
		if (children.length === 0 || !container)
			return;
		var ul = E('ul', { 'class': 'tabs' });
		var activeNode = null;
		for (var i = 0; i < children.length; i++) {
			var child = children[i];
			var isActive = (L.env.dispatchpath[currentLevel + 2] === child.name);
			var li = E('li', {
				'class': 'tabmenu-item-' + child.name + (isActive ? ' active' : '')
			}, [
				E('a', { 'href': L.url(url, child.name) }, [ _(child.title) ])
			]);
			ul.appendChild(li);
			if (isActive)
				activeNode = child;
		}
		container.appendChild(ul);
		container.style.display = '';
		if (activeNode)
			this.renderTabMenu(activeNode, url + '/' + activeNode.name, currentLevel);
	},
	updateBreadcrumb: function (tree) {
		var crumb = document.getElementById('au-breadcrumb');
		if (!crumb || !L.env.dispatchpath || L.env.dispatchpath.length < 2)
			return;
		var parts = [];
		var cur = tree;
		for (var i = 0; i < L.env.dispatchpath.length && cur; i++) {
			cur = cur.children ? cur.children[L.env.dispatchpath[i]] : null;
			if (cur && cur.title && i >= 1)
				parts.push(_(cur.title));
		}
		if (!parts.length)
			return;
		var prev = crumb.querySelectorAll('.au-crumb-parent, .au-crumb-current');
		if (prev.length === parts.length) {
			var same = true;
			for (var k = 0; k < parts.length; k++) {
				if (prev[k].textContent !== parts[k]) {
					same = false;
					break;
				}
			}
			if (same)
				return;
		}
		crumb.textContent = '';
		for (var j = 0; j < parts.length; j++) {
			if (j > 0)
				crumb.appendChild(E('span', { 'class': 'au-crumb-sep', 'aria-hidden': 'true' }, [ '/' ]));
			crumb.appendChild(E('span', {
				'class': j === parts.length - 1 ? 'au-crumb-current' : 'au-crumb-parent'
			}, [ parts[j] ]));
		}
	},
	indexCommandTree: function (node, prefix, trail, rootKey) {
		var children = ui.menu.getChildren(node);
		for (var i = 0; i < children.length; i++) {
			var child = children[i];
			var path = prefix ? (prefix + '/' + child.name) : child.name;
			var title = _(child.title);
			var nextTrail = prefix ? trail.concat([ title ]) : trail;
			var nextRoot = rootKey || (prefix ? child.name : null);
			var sub = ui.menu.getChildren(child);
			if (prefix && nextTrail.length && this._navTrails)
				this._navTrails[path.replace(/\//g, '-')] = nextTrail;
			if (sub.length === 0 || child.action) {
				if (prefix) {
					this._cmdEntries.push({
						title: title,
						pathLabel: nextTrail.slice(0, -1).join(' / ') || _('Router'),
						icon: resolveIcon(child.name, nextRoot, child.title, !!rootKey),
						search: (title + ' ' + nextTrail.join(' ') + ' ' + path).toLowerCase(),
						href: L.url(path)
					});
				}
			}
			if (sub.length > 0)
				this.indexCommandTree(child, path, nextTrail, nextRoot);
		}
	},
	ensureCommandPalette: function () {
		if (this._cmdOverlay)
			return;
		var self = this;
		this._cmdInput = E('input', {
			'type': 'search',
			'class': 'au-cmd-input',
			'placeholder': _('Search pages, settings, or toggle theme...'),
			'aria-label': _('Quick jump search')
		});
		this._cmdList = E('div', { 'class': 'au-cmd-list', 'role': 'listbox' });
		var dialog = E('div', { 'class': 'au-cmd-dialog', 'role': 'dialog', 'aria-modal': 'true' }, [
			E('div', { 'class': 'au-cmd-head' }, [
				makeSvg('<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>', 15),
				this._cmdInput,
				E('kbd', { 'class': 'au-kbd' }, [ 'ESC' ])
			]),
			this._cmdList,
			E('div', { 'class': 'au-cmd-foot' }, [
				E('span', {}, [ E('kbd', { 'class': 'au-kbd' }, [ '↑↓' ]), ' ', _('Navigate') ]),
				E('span', {}, [ E('kbd', { 'class': 'au-kbd' }, [ '↵' ]), ' ', _('Open') ]),
				E('span', {}, [ E('kbd', { 'class': 'au-kbd' }, [ 'ESC' ]), ' ', _('Close') ])
			])
		]);
		this._cmdOverlay = E('div', { 'class': 'au-cmd-overlay' }, [ dialog ]);
		this._cmdOverlay.addEventListener('click', function (ev) {
			if (ev.target === self._cmdOverlay)
				self.closeCommandPalette();
		});
		this._cmdInput.addEventListener('input', function () {
			self._cmdSelected = 0;
			self.renderCommandResults(self._cmdInput.value);
		});
		this._cmdInput.addEventListener('keydown', function (ev) {
			if (ev.key === 'ArrowDown') {
				ev.preventDefault();
				if (self._cmdFiltered.length) {
					self._cmdSelected = (self._cmdSelected + 1) % self._cmdFiltered.length;
					self.highlightCommandItem();
				}
			} else if (ev.key === 'ArrowUp') {
				ev.preventDefault();
				if (self._cmdFiltered.length) {
					self._cmdSelected = (self._cmdSelected - 1 + self._cmdFiltered.length) % self._cmdFiltered.length;
					self.highlightCommandItem();
				}
			} else if (ev.key === 'Enter') {
				ev.preventDefault();
				var item = self._cmdFiltered[self._cmdSelected];
				if (item)
					self.executeCommandItem(item);
			}
		});
		document.body.appendChild(this._cmdOverlay);
	},
	openCommandPalette: function () {
		this.ensureCommandPalette();
		this._cmdOverlay.classList.add('open');
		this._cmdInput.value = '';
		this._cmdSelected = 0;
		this.renderCommandResults('');
		var input = this._cmdInput;
		setTimeout(function () { input.focus(); }, 15);
	},
	closeCommandPalette: function () {
		if (this._cmdOverlay)
			this._cmdOverlay.classList.remove('open');
	},
	renderCommandResults: function (query) {
		var self = this;
		var q = (query || '').trim().toLowerCase();
		var setThemeMode = function (mode) {
			var opt = document.querySelector('#au-theme-menu .au-theme-opt[data-mode="' + mode + '"]');
			if (opt) {
				opt.click();
				return;
			}
			var dark = mode === 'dark' || (mode === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
			document.documentElement.setAttribute('data-aurora-mode', mode);
			document.documentElement.classList.toggle('au-dark', !!dark);
			try { sessionStorage.setItem('aurora.mode', mode); } catch (e) {}
		};
		var quickActions = [
			{
				title: _('Light'),
				pathLabel: _('Aurora Appearance'),
				icon: '<circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M4.2 4.2l1.4 1.4m12.8 12.8 1.4 1.4M1 12h2m18 0h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
				search: 'light mode theme 浅色 亮色 日间 主题',
				action: function () { setThemeMode('light'); }
			},
			{
				title: _('Dark'),
				pathLabel: _('Aurora Appearance'),
				icon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
				search: 'dark mode theme 暗色 深色 夜间 主题',
				action: function () { setThemeMode('dark'); }
			},
			{
				title: _('Follow system'),
				pathLabel: _('Aurora Appearance'),
				icon: '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
				search: 'auto system theme 跟随系统 自动 主题',
				action: function () { setThemeMode('auto'); }
			},
			{
				title: _('Toggle compact sidebar'),
				pathLabel: _('Aurora Layout'),
				icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/>',
				search: 'sidebar compact collapse 侧栏 折叠 紧凑',
				action: function () {
					var btn = document.getElementById('au-sidebar-collapse');
					if (btn) btn.click();
				}
			},
			{
				title: _('Back to top'),
				pathLabel: _('Navigation'),
				icon: '<polyline points="18 15 12 9 6 15"/>',
				search: 'top scroll up 回到顶部 置顶',
				action: function () { window.scrollTo({ top: 0, behavior: 'smooth' }); }
			}
		];
		var pool = this._cmdEntries.concat(quickActions);
		this._cmdFiltered = pool.filter(function (entry) {
			return !q || entry.search.indexOf(q) !== -1;
		}).slice(0, 20);
		this._cmdList.textContent = '';
		if (!this._cmdFiltered.length) {
			this._cmdList.appendChild(E('div', { 'class': 'au-cmd-empty' }, [ _('No matching pages found') ]));
			return;
		}
		for (var i = 0; i < this._cmdFiltered.length; i++) {
			(function (idx, item) {
				var row = E('div', {
					'class': 'au-cmd-item' + (idx === self._cmdSelected ? ' selected' : ''),
					'role': 'option',
					'data-idx': String(idx)
				}, [
					E('div', { 'class': 'au-cmd-item-left' }, [
						makeSvg(item.icon || ICON_PATHS.item, 15),
						E('div', { 'class': 'au-cmd-item-meta' }, [
							E('div', { 'class': 'au-cmd-item-title' }, [ item.title ]),
							E('div', { 'class': 'au-cmd-item-path' }, [ item.pathLabel ])
						])
					]),
					E('span', { 'class': 'au-kbd' }, [ '↵' ])
				]);
				row.addEventListener('mouseenter', function () {
					self._cmdSelected = idx;
					self.highlightCommandItem();
				});
				row.addEventListener('click', function () { self.executeCommandItem(item); });
				self._cmdList.appendChild(row);
			})(i, this._cmdFiltered[i]);
		}
	},
	highlightCommandItem: function () {
		if (!this._cmdList)
			return;
		var nodes = this._cmdList.querySelectorAll('.au-cmd-item');
		for (var i = 0; i < nodes.length; i++) {
			var active = i === this._cmdSelected;
			nodes[i].classList.toggle('selected', active);
			if (active && typeof nodes[i].scrollIntoView === 'function')
				nodes[i].scrollIntoView({ block: 'nearest' });
		}
	},
	executeCommandItem: function (item) {
		this.closeCommandPalette();
		if (typeof item.action === 'function')
			item.action();
		else if (item.href)
			window.location.href = item.href;
	}
});
