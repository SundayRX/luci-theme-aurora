'use strict';
'require baseclass';
'require rpc';
/* Aurora Core Enhancer — Copyright (C) 2026 SundayRX — Apache-2.0 */
var callUciGet = (typeof rpc !== 'undefined' && typeof rpc.declare === 'function')
	? rpc.declare({ object: 'uci', method: 'get', params: [ 'config', 'type' ], expect: { values: {} } })
	: null;
var callUciSet = (typeof rpc !== 'undefined' && typeof rpc.declare === 'function')
	? rpc.declare({ object: 'uci', method: 'set', params: [ 'config', 'section', 'values' ] })
	: null;
var callUciCommit = (typeof rpc !== 'undefined' && typeof rpc.declare === 'function')
	? rpc.declare({ object: 'uci', method: 'commit', params: [ 'config' ] })
	: null;
var UNIT_RE = /(^|[^A-Za-z0-9_-])(\d+(?:\.\d+)?(?:\s|\u00a0)?)([KMGTPE])i(B(?:\/s)?|bit\/s|bps|b\/s)(?=$|[^A-Za-z0-9_-])/g;
var UNIT_ITEM_RE = /^(?:[▲▼↑↓~≈<>≤≥±+-]\s*)?\d+(?:\.\d+)?(?:\s|\u00a0)*(?:[KMGTPE]?i?(?:B|bit|b)(?:\/s)?|[KMGTPE]?bps|[KMGTPE]?P|%|dBm|[kMG]?Hz|Pkts?\.?|packets?|个数据包|数据包|报文|包)?$/i;
var UNIT_METRIC_KEY_RE = /^(?:rx|tx|in|out|inbound|outbound|recv|send|receive|transmit|received|transmitted|download|upload|bytes?|(?:installed\s+)?size|mem(?:ory)?|vsz|rss|ram|swap|disk|storage|space|used|avail(?:able)?|total\s+avail(?:able)?|free|cached?|buffered?|total|traffic|bandwidth|rate|speed|current|average|peak|rx\s*rate|tx\s*rate|disk\s*space|temp\s*space|接收|发送|入站|出站|下载|上传|下载量|上传量|字节|大小|已安装大小|文件大小|内存|内存占用|存储|磁盘|磁盘空间|临时空间|可用空间|空间|已使用|已用|可用|全部可用|总可用|空闲|已缓存|缓存|已缓冲|缓冲|总计|流量|带宽|速率|当前|平均|峰值|接收速率|发送速率)$/i;
function pageId() { return document.body ? (document.body.getAttribute('data-page') || '') : ''; }
var TOPBAR_POLL_PAGES_KEY = 'aurora.topbar.pollpages.v1';
var TOPBAR_SHORTCUTS_KEY = 'aurora.topbar.shortcuts.v1';
function readPollPagesMap() {
	try {
		if (typeof sessionStorage === 'undefined') return {};
		var raw = sessionStorage.getItem(TOPBAR_POLL_PAGES_KEY);
		var map = raw ? JSON.parse(raw) : null;
		return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
	} catch (e) { return {}; }
}
function writePollPageState(page, active) {
	if (typeof page !== 'string') return;
	try {
		if (typeof sessionStorage === 'undefined') return;
		var map = readPollPagesMap();
		map[page] = !!active;
		var keys = Object.keys(map);
		while (keys.length > 64) {
			var drop = keys.shift();
			if (drop !== page) delete map[drop];
		}
		sessionStorage.setItem(TOPBAR_POLL_PAGES_KEY, JSON.stringify(map));
	} catch (e) {}
}
function removePollGhosts() {
	var ghosts = document.querySelectorAll('[data-au-poll-ghost]');
	var removed = 0;
	for (var i = 0; i < ghosts.length; i++) {
		var g = ghosts[i];
		if (g && g.parentNode) {
			g.parentNode.removeChild(g);
			removed++;
		}
	}
	return removed;
}
function hasRealPollIndicator() {
	var ind = document.getElementById('indicators');
	return ind ? ind.querySelector('span[data-indicator="poll-status"]') : document.querySelector('span[data-indicator="poll-status"]');
}
function pruneStalePrehydratedShortcuts() {
	var stale = document.querySelectorAll('.au-topbar-shortcut[data-au-prehydrated="1"]');
	if (!stale.length) return 0;
	var dropped = {};
	var count = 0;
	for (var i = 0; i < stale.length; i++) {
		var el = stale[i];
		if (el.id) dropped[el.id] = 1;
		if (el.parentNode) {
			el.parentNode.removeChild(el);
			count++;
		}
	}
	try {
		if (typeof sessionStorage !== 'undefined') {
			var raw = sessionStorage.getItem(TOPBAR_SHORTCUTS_KEY);
			var arr = raw ? JSON.parse(raw) : null;
			if (Array.isArray(arr)) {
				var next = arr.filter(function (it) { return it && it.id && !dropped[it.id]; });
				sessionStorage.setItem(TOPBAR_SHORTCUTS_KEY, JSON.stringify(next));
			}
		}
	} catch (e) {}
	return count;
}
function isPureUnitText(s) {
	var t = String(s == null ? '' : s).trim();
	if (!t || t.length > 160 || !/\d/.test(t)) return false;
	var parts = t.split(/(?:\s+\/\s+|[·•,|()])+/);
	for (var i = 0, seen = 0; i < parts.length; i++) {
		var p = parts[i].trim();
		if (!p) continue;
		if (!UNIT_ITEM_RE.test(p)) return false;
		seen = 1;
	}
	return !!seen;
}
function cleanByteUnits(s) {
	return typeof s === 'string' && /i[Bb]/.test(s) && isPureUnitText(s) ? s.replace(UNIT_RE, '$1$2$3$4') : s;
}
function isMetricKey(raw) {
	var s = String(raw || '').replace(/[:：]\s*$/, '').replace(/\s*(?:\([^)]*\)|（[^）]*）)/g, '').trim();
	if (!s || s.length > 48) return false;
	var parts = s.split(/\s*\/\s*/);
	for (var i = 0; i < parts.length; i++) {
		var p = parts[i].trim();
		if (!p || !UNIT_METRIC_KEY_RE.test(p)) return false;
	}
	return true;
}
function cleanUnitNodes(el, skipEl) {
	if (!el || !/i[Bb]/.test(el.textContent || '')) return;
	for (var n = el.firstChild; n; n = n.nextSibling) {
		if (n === skipEl) continue;
		if (n.nodeType === 3) {
			var nt = cleanByteUnits(n.nodeValue);
			if (nt !== n.nodeValue) n.nodeValue = nt;
		} else if (n.nodeType === 1 && !n.matches('script,style,textarea,input,select,option,code,pre,a,button,.au-log-viewer')) {
			cleanUnitNodes(n, skipEl);
		}
	}
}
function normalizeByteUnits(scope) {
	if (!scope) return;
	var pbs = scope.querySelectorAll('.cbi-progressbar[title*="iB"],.cbi-progressbar[title*="ib"]'), t, nt;
	for (var i = 0; i < pbs.length; i++) {
		if ((nt = cleanByteUnits(t = pbs[i].getAttribute('title'))) !== t) pbs[i].setAttribute('title', nt);
	}
	if (!/i[Bb]/.test(scope.textContent || '')) return;
	var kvs = scope.querySelectorAll('span.nowrap, .au-stat-kv');
	for (var j = 0; j < kvs.length; j++) {
		var row = kvs[j], lbl = row.querySelector(':scope > strong, :scope > .au-stat-k');
		if (!lbl || !isMetricKey(lbl.textContent)) continue;
		if (row.classList.contains('au-stat-kv')) cleanUnitNodes(row.querySelector(':scope > .au-stat-v'));
		else cleanUnitNodes(row, lbl);
	}
	var ovEls = scope.querySelectorAll('[data-au-sec="memory"] .td:nth-child(2), [data-au-sec="storage"] .td:nth-child(2), [data-au-sec="ports"] .au-port-stats .cbi-tooltip, [data-au-sec="ports"] .au-port-traffic dd');
	for (var o = 0; o < ovEls.length; o++) cleanUnitNodes(ovEls[o]);
	var tbls = scope.querySelectorAll('.table, table');
	for (var ti = 0; ti < tbls.length; ti++) {
		var tbl = tbls[ti];
		var hdr = tbl.querySelector(':scope > .tr.table-titles, :scope > .tr.cbi-section-table-titles, :scope > thead > tr, :scope > tbody > tr.table-titles, :scope > tbody > tr.cbi-section-table-titles, :scope > tr.table-titles');
		var ths = hdr ? hdr.children : null, cols = [];
		if (ths && ths.length) {
			for (var c = 0; c < ths.length; c++) { if (isMetricKey(ths[c].textContent)) cols.push(c); }
			if (!cols.length) continue;
			var rows = tbl.querySelectorAll(':scope > .tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder), :scope > tbody > tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder), :scope > tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder)');
			for (var r = 0; r < rows.length; r++) {
				var tds = rows[r].children;
				for (var ci = 0; ci < cols.length; ci++) { if (tds[cols[ci]]) cleanUnitNodes(tds[cols[ci]]); }
			}
		} else {
			var kvRows = tbl.querySelectorAll(':scope > .tr:not(.placeholder), :scope > tbody > tr:not(.placeholder), :scope > tr:not(.placeholder)');
			for (var kr = 0; kr < kvRows.length; kr++) {
				var ktds = kvRows[kr].children;
				if (ktds.length === 2 && isMetricKey(ktds[0].textContent)) cleanUnitNodes(ktds[1]);
			}
		}
	}
	var dtds = scope.querySelectorAll('.td[data-title]');
	for (var di = 0; di < dtds.length; di++) {
		if (isMetricKey(dtds[di].getAttribute('data-title'))) cleanUnitNodes(dtds[di]);
	}
	var page = pageId();
	if (page.indexOf('admin-status-realtime') === 0) {
		var rtEls = scope.querySelectorAll('svg text, .au-rt-stats .td');
		for (var ri = 0; ri < rtEls.length; ri++) cleanUnitNodes(rtEls[ri]);
	} else if (page.indexOf('admin-services-nlbw') === 0) {
		var nkEls = scope.querySelectorAll('.kpi > ul > li > big, .kpi > ul > li > strong');
		for (var ni = 0; ni < nkEls.length; ni++) cleanUnitNodes(nkEls[ni]);
	}
}
function isValidMode(mode) {
	return mode === 'light' || mode === 'dark' || mode === 'auto';
}
function resolveDark(mode) {
	return mode === 'dark' ||
		(mode === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}
var tipPortalEl = null, activeTipWrap = null, tipPinned = false, lastPointerTouch = false;
function placeFloating(pop, rect, anchor, maxW, estH, center) {
	var tb = (!anchor || !anchor.closest || !anchor.closest('#modal_overlay')) && document.querySelector && document.querySelector('.au-topbar');
	var tr = tb && tb.getBoundingClientRect && tb.getBoundingClientRect(), pt = (tr && tr.bottom > 0 && tr.top <= 4) ? Math.max(12, Math.ceil(tr.bottom) + 8) : 12;
	var d = document.documentElement, vw = window.innerWidth || d.clientWidth || 1024, vh = window.innerHeight || d.clientHeight || 768;
	if (pop.removeAttribute) pop.removeAttribute('hidden');
	var w = pop.offsetWidth || maxW, h = pop.offsetHeight || estH;
	var up = rect.bottom + 8 + h > vh - 12 && (rect.top - 8 - h >= pt || rect.top > vh - rect.bottom);
	pop.style.left = Math.round(Math.max(12, Math.min(vw - w - 12, center ? (rect.left + rect.width / 2 - w / 2) : rect.left))) + 'px';
	pop.style.top = Math.round(Math.max(pt, Math.min(vh - h - 12, up ? rect.top - 8 - h : rect.bottom + 8))) + 'px';
	return up;
}
function setHelpOpen(wrap, open) {
	if (!wrap) return;
	if (wrap._auTimer) wrap._auTimer = clearTimeout(wrap._auTimer) || 0;
	var pop = wrap._auPop || (wrap.querySelector && (wrap._auPop = wrap.querySelector('.au-help-pop')));
	if (!open) {
		wrap.classList.remove('au-open');
		var btn = wrap.querySelector && wrap.querySelector('.au-help-dot');
		if (btn) btn.setAttribute('aria-expanded', 'false');
		if (pop) {
			pop.classList.remove('au-pop-active', 'au-pop-fixed', 'au-pop-up');
			pop.style.left = pop.style.top = '';
			if (wrap.isConnected !== false) { if (pop.parentNode !== wrap) wrap.appendChild(pop); }
			else if (pop.parentNode) pop.parentNode.removeChild(pop);
		}
		return;
	}
	if (!pop) return;
	pop._auOwner = wrap;
	if (!pop._auB) {
		pop._auB = 1;
		pop.addEventListener('click', function (ev) { ev.stopPropagation(); });
		pop.addEventListener('mouseenter', function () { if (wrap._auTimer) wrap._auTimer = clearTimeout(wrap._auTimer) || 0; });
		pop.addEventListener('mouseleave', function () { if (!wrap.classList.contains('au-open')) wrap._auTimer = setTimeout(function () { setHelpOpen(wrap, false); }, 90); });
	}
	if (document.body && pop.parentNode !== document.body) document.body.appendChild(pop);
	pop.classList.remove('au-pop-up');
	pop.classList.add('au-pop-fixed', 'au-pop-active');
	var trig = (wrap.querySelector && wrap.querySelector('.au-help-dot')) || wrap;
	if (placeFloating(pop, trig.getBoundingClientRect(), wrap, 300, 160)) pop.classList.add('au-pop-up');
}
function syncAllHelpPositions() {
	var vh = window.innerHeight || document.documentElement.clientHeight || 768, pops = document.querySelectorAll('.au-help-pop.au-pop-active');
	for (var i = 0; i < pops.length; i++) {
		var w = pops[i]._auOwner;
		if (w && w.isConnected && !w.classList.contains('au-ui-kit')) {
			var r = w.getBoundingClientRect();
			setHelpOpen(w, !(r.bottom < 0 || r.top > vh));
		}
	}
}
function closeAllHelp(except) {
	var pops = document.querySelectorAll('.au-help-pop.au-pop-active, .au-help.au-auto-help.au-open');
	for (var i = 0; i < pops.length; i++) {
		var w = pops[i]._auOwner || pops[i];
		if (w && !w.classList.contains('au-ui-kit') && w !== except) setHelpOpen(w, false);
	}
}
function showTipPortal(wrap, pinned) {
	var src = wrap ? wrap.querySelector(':scope > .cbi-tooltip') : null;
	if (!src || !(src.textContent || '').trim()) return hideTipPortal();
	if (!tipPortalEl || !tipPortalEl.parentNode) {
		if (!document.body) return;
		tipPortalEl = mk('div', 'cbi-tooltip');
		tipPortalEl.id = 'au-tip-portal';
		tipPortalEl.setAttribute('role', 'tooltip');
		document.body.appendChild(tipPortalEl);
	}
	activeTipWrap = wrap;
	tipPinned = !!pinned;
	tipPortalEl.classList.toggle('error', src.classList.contains('error'));
	tipPortalEl.classList.toggle('au-port-net-tip', src.classList.contains('au-port-net-tip'));
	var h = src.innerHTML;
	if (/<br\s*\/?>/i.test(h) && /<strong/i.test(h) && !/<(?:span|div|table|ul|ol|p)/i.test(h)) {
		h = h.split(/<br\s*\/?>/i).map(function (ln) {
			var m = ln.match(/^\s*<strong[^>]*>([\s\S]*?)<\/strong>\s*([\s\S]*?)\s*$/i);
			return m ? '<div class="au-tip-kv"><span class="au-tip-k">' + m[1].replace(/[:：]\s*$/, '') + '</span><span>' + m[2] + '</span></div>' : (ln.trim() ? '<div>' + ln + '</div>' : '');
		}).join('');
	}
	tipPortalEl.innerHTML = h;
	placeFloating(tipPortalEl, (wrap.querySelector(':scope > .au-stat-tip-btn') || wrap).getBoundingClientRect(), wrap, 280, 120, true);
}
function hideTipPortal() {
	activeTipWrap = null;
	tipPinned = false;
	if (tipPortalEl) tipPortalEl.setAttribute('hidden', '');
}
function syncActiveTipPortal() {
	if (activeTipWrap) activeTipWrap.isConnected ? showTipPortal(activeTipWrap, tipPinned) : hideTipPortal();
}
var positionPopover = function (w) { setHelpOpen(w, true); };
function isSafeForAutoBubble(desc) {
	if (!desc || desc.getAttribute('data-au-help-done') === '1')
		return false;
	if (desc.closest('.au-ui-kit, .au-no-auto-help, .au-help'))
		return false;
	if (desc.querySelector('a, button, input, select, textarea, table, ul, ol, pre, .alert-message, .error, .cbi-button'))
		return false;
	var blocks = desc.querySelectorAll('p, div');
	if (blocks.length > 1)
		return false;
	var text = (desc.textContent || '').trim();
	if (text.length < 6)
		return false;
	return true;
}
function isSafeForBlockBubble(desc) {
	if (!desc || desc.getAttribute('data-au-help-done') === '1')
		return false;
	if (desc.classList.contains('au-desc-collapsed') || desc.classList.contains('au-dhcp-descr-hidden'))
		return false;
	if (desc.closest('.au-ui-kit, .au-no-auto-help, .au-help, .au-flash-card, .au-fw4-banner, .au-svc-card, .au-svc-cfg-deck, #cbi-upload, #cbi-download, .modal'))
		return false;
	if (desc.querySelector('a, button, input, select, textarea, table, form, script, style, .alert-message, .error, .cbi-button, .au-svc-pill'))
		return false;
	return (desc.textContent || '').trim().length >= 8;
}
function cloneHelpBody(src) {
	var frag = document.createDocumentFragment();
	if (typeof src === 'string') {
		frag.appendChild(document.createTextNode(src));
		return frag;
	}
	if (!src || !src.childNodes) return frag;
	for (var i = 0; i < src.childNodes.length; i++) {
		var ch = src.childNodes[i];
		if (ch.nodeType === 3) {
			if (ch.nodeValue) frag.appendChild(document.createTextNode(ch.nodeValue));
		} else if (ch.nodeType === 1 && ch.tagName !== 'SCRIPT' && ch.tagName !== 'STYLE') {
			frag.appendChild(ch.cloneNode(true));
		}
	}
	return frag;
}
function buildHelpBubble(titleText, bodySource, opts) {
	var btn = E('button', {
		'type': 'button',
		'class': 'au-help-dot',
		'aria-label': _('Show help'),
		'aria-expanded': 'false'
	}, [ '?' ]);
	var popNodes = [];
	if (titleText)
		popNodes.push(E('span', { 'class': 'au-help-pop-title', 'style': 'display:block' }, [ titleText ]));
	var bodyFrag = cloneHelpBody(bodySource);
	if (bodyFrag) popNodes.push(bodyFrag);
	var pop = E('span', {
		'class': 'au-help-pop' + (opts && opts.wide ? ' au-help-pop-wide' : ''),
		'role': 'tooltip'
	}, popNodes);
	var wrap = E('span', { 'class': 'au-help au-auto-help' }, [ btn, pop ]);
	wrap._auPop = pop;
	pop._auOwner = wrap;
	wrap.addEventListener('mouseenter', function () { closeAllHelp(wrap); setHelpOpen(wrap, true); });
	wrap.addEventListener('mouseleave', function () {
		if (!wrap.classList.contains('au-open')) wrap._auTimer = setTimeout(function () { setHelpOpen(wrap, false); }, 90);
	});
	btn.addEventListener('click', function (ev) {
		ev.preventDefault();
		ev.stopPropagation();
		var willOpen = !wrap.classList.contains('au-open');
		closeAllHelp(willOpen ? wrap : null);
		if (willOpen) { wrap.classList.add('au-open'); btn.setAttribute('aria-expanded', 'true'); }
		setHelpOpen(wrap, willOpen);
	});
	return wrap;
}
window.__auroraHelp = { create: buildHelpBubble, position: positionPopover, closeAll: closeAllHelp };
function attachHelp(desc, host, title, src, wide) {
	if (!host || host.querySelector('.au-help')) return;
	host.appendChild(buildHelpBubble(title, src, wide ? { wide: true } : null));
	desc.setAttribute('data-au-help-done', '1');
	desc.classList.add('au-desc-collapsed');
}
function upgradeDescriptions(root) {
	if (document.documentElement.getAttribute('data-aurora-auto-help') !== '1') return;
	var scope = root || document;
	var descriptions = scope.querySelectorAll('.cbi-value > .cbi-value-field > .cbi-value-description');
	for (var i = 0; i < descriptions.length; i++) {
		var desc = descriptions[i], row = isSafeForAutoBubble(desc) && desc.closest('.cbi-value');
		var titleEl = row && row.querySelector(':scope > .cbi-value-title');
		if (titleEl) attachHelp(desc, titleEl, (titleEl.textContent || '').trim(), (desc.textContent || '').trim());
	}
	var mapDescrs = scope.querySelectorAll('.cbi-map-descr');
	for (var m = 0; m < mapDescrs.length; m++) {
		var md = mapDescrs[m];
		if (!isSafeForBlockBubble(md)) continue;
		var prev = md.previousElementSibling, h2 = null, hops = 0;
		while (prev && hops < 4) {
			if (prev.tagName === 'H2') { h2 = prev; break; }
			if (prev.tagName === 'H3' || prev.classList.contains('cbi-section')) break;
			prev = prev.previousElementSibling;
			hops++;
		}
		if (h2) attachHelp(md, h2, (h2.textContent || '').trim(), md, true);
	}
	var page = pageId();
	if (page !== 'admin-system-flash') {
		var secDescrs = scope.querySelectorAll('.cbi-section > .cbi-section-descr');
		for (var s = 0; s < secDescrs.length; s++) {
			var sd = secDescrs[s], sec = isSafeForBlockBubble(sd) && sd.parentElement;
			var secHead = sec && sec.querySelector(':scope > h3, :scope > legend, :scope > .cbi-title > h3');
			if (secHead) attachHelp(sd, secHead, (secHead.textContent || '').trim(), sd, true);
		}
	}
}
var NET_HASH_TONES = [ 'teal', 'violet', 'amber', 'cyan', 'indigo', 'emerald', 'blue', 'orange' ];
var OPTICAL_RE = /(?:^|[^a-z0-9])(?:x?g?s?-?pon|epon|bosa|q?sfp|fiber|optical)\d*\b|光口|光纤|光模块/i;
var MODEM_RE = /(?:^|[^a-z0-9])(?:modem|ont|mgmt)\d*(?:$|[^a-z0-9])|光猫/i;
function resolveNetIdentity(rawText) {
	var s = String(rawText || '').trim();
	var low = s.replace(/^\(([^()]+)\)$/, '$1').trim().toLowerCase().replace(/([a-z][a-z0-9_-]*)\.\d+\b/g, '$1');
	if (!low) return { tone: 'emerald', tag: 'LAN', icon: 'lan' };
	if (/^(lo|loopback|-)$/.test(low)) return { tone: 'muted', tag: 'LO', icon: 'other' };
	if (/6(?:\.\d+)?\s*ghz|6g\b/i.test(low)) return { tone: 'violet', tag: '6G', icon: 'wifi' };
	if (/5(?:\.\d+)?\s*ghz|5g\b/i.test(low)) return { tone: 'indigo', tag: '5G', icon: 'wifi' };
	if (/2\.4\d*\s*ghz|2\.4g|2g\b/i.test(low)) return { tone: 'amber', tag: '2.4G', icon: 'wifi' };
	if (/radio\s*2\b|phy2/i.test(low)) return { tone: 'violet', tag: '6G', icon: 'wifi' };
	if (/radio\s*1\b|phy1|rax/i.test(low)) return { tone: 'indigo', tag: '5G', icon: 'wifi' };
	if (/radio\s*0\b|phy0|\bra0\b/i.test(low)) return { tone: 'amber', tag: '2.4G', icon: 'wifi' };
	if (/wan[_-]?6|ipv6/i.test(low)) return { tone: 'coral', tag: 'WAN6', icon: 'wan' };
	if (/\bwan\d*\b|pppoe|ipv4/i.test(low)) return { tone: 'coral', tag: 'WAN', icon: 'wan' };
	if (/\blan\d*\b|br-lan/i.test(low)) return { tone: 'emerald', tag: 'LAN', icon: 'lan' };
	if (OPTICAL_RE.test(low)) return { tone: 'cyan', tag: /^q?sfp/i.test(low) ? 'SFP' : 'PON', icon: 'optical' };
	if (/^eth\d+$/.test(low)) return { tone: 'muted', tag: low.toUpperCase(), icon: 'lan' };
	if (/iptv/i.test(low)) return { tone: 'teal', tag: 'IPTV', icon: 'other' };
	if (MODEM_RE.test(low)) return { tone: 'amber', tag: /^mgmt\d*$/i.test(low) ? 'MGMT' : (/^ont\d*$/i.test(low) ? 'ONT' : 'MODEM'), icon: 'modem' };
	if (/guest|访客/i.test(low)) return { tone: 'orange', tag: 'Guest', icon: 'other' };
	if (/iot|smart/i.test(low)) return { tone: 'violet', tag: 'IoT', icon: 'other' };
	if (/vpn|wg|wireguard|tailscale|\btun\d*|\btap\d*/i.test(low)) return { tone: 'cyan', tag: 'VPN', icon: 'tunnel' };
	var h = 0;
	for (var i = 0; i < low.length; i++) h = ((h << 5) - h + low.charCodeAt(i)) | 0;
	return { tone: NET_HASH_TONES[Math.abs(h) % NET_HASH_TONES.length], tag: s.slice(0, 10), icon: 'other' };
}
function mk(tag, cls, txt) {
	var el = document.createElement(tag);
	if (cls) el.className = cls;
	if (txt != null) el.textContent = txt;
	return el;
}
function sa(el, k, v) { if (el && el.getAttribute(k) !== v) el.setAttribute(k, v); }
function makeNetChip(identity) {
	var chip = mk('span', 'au-net-chip');
	chip.setAttribute('data-au-net-tone', identity.tone);
	chip.appendChild(document.createTextNode(identity.tag));
	return chip;
}
function fallbackCopyText(str) {
	try {
		var ta = document.createElement('textarea');
		ta.value = str;
		ta.setAttribute('readonly', '');
		ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
		document.body.appendChild(ta);
		ta.focus();
		ta.select();
		var ok = !!(document.execCommand && document.execCommand('copy'));
		document.body.removeChild(ta);
		return ok;
	} catch (e) {
		return false;
	}
}
function copyTextSafe(text) {
	var str = String(text == null ? '' : text);
	if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
		return navigator.clipboard.writeText(str).then(function () {
			return true;
		}, function () {
			return fallbackCopyText(str);
		});
	}
	return Promise.resolve(fallbackCopyText(str));
}
var VALID_NET_TONES = /^(emerald|indigo|amber|violet|rose|cyan|teal|orange|muted|coral|blue)$/;
var MAC_NET_TTL = 300000;
function macNetStore(updates, opts) {
	var out = {};
	var now = Date.now();
	var isWifi = function (v) { return v && (v.src === 'wifi' || /^(2\.4G|5G|6G|60G)$/.test(String(v.tag || ''))); };
	var add = function (src, fresh) {
		if (!src || typeof src !== 'object') return;
		Object.keys(src).forEach(function (k0) {
			var k = String(k0).toLowerCase(), v = src[k0];
			if (!/^[0-9a-f]{2}(?::[0-9a-f]{2}){5}$/.test(k) || !v || !VALID_NET_TONES.test(String(v.tone || '')) || !v.tag) return;
			if (!fresh) {
				var ts = Number(v.ts);
				if (!ts || !isFinite(ts) || (now - ts) > MAC_NET_TTL) return;
			}
			var e = { tone: String(v.tone), tag: String(v.tag).slice(0, 14), ts: fresh ? now : Number(v.ts) };
			if (v.src) e.src = String(v.src);
			out[k] = e;
		});
	};
	try {
		add(JSON.parse(sessionStorage.getItem('aurora.mac_net') || '{}'), false);
		var rep = !!(opts && opts.replaceWifi);
		if (rep) Object.keys(out).forEach(function (k) { if (isWifi(out[k])) delete out[k]; });
		if (updates && (Object.keys(updates).length || rep)) {
			add(updates, true);
			var ks = Object.keys(out);
			if (ks.length > 256) ks.slice(0, ks.length - 256).forEach(function (k) { delete out[k]; });
			sessionStorage.setItem('aurora.mac_net', JSON.stringify(out));
		}
	} catch (_) {}
	return out;
}
window.__auroraCopy = copyTextSafe;
function enhanceThermalChips() {
	var temps = document.querySelectorAll('.au-sys-temp');
	for (var i = 0; i < temps.length; i++) {
		var el = temps[i];
		var m = (el.textContent || '').match(/(-?\d+(?:\.\d+)?)\s*°?\s*C/i);
		if (!m) continue;
		var t = parseFloat(m[1]);
		if (isNaN(t)) continue;
		var isOpt = el.getAttribute('data-au-sensor') === 'pon' || /\b(?:PON|SFP)\b/i.test(el.textContent || '');
		var lvl = isOpt
			? (t >= 70 ? 'hot' : ((t < 0 || t >= 60) ? 'warm' : (t < 35 ? 'cold' : 'ok')))
			: (t >= 75 ? 'hot' : (t >= 60 ? 'warm' : (t < 45 ? 'cold' : 'ok')));
		if (el.getAttribute('data-au-temp-level') !== lvl)
			el.setAttribute('data-au-temp-level', lvl);
	}
}
var MODAL_ICONS = {
	bridge: '<circle cx="12" cy="5.5" r="2.5"/><circle cx="6" cy="18.5" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M12 8v4m0 0-4.4 4.4M12 12l4.4 4.4"/>',
	wifi: '<path d="M5 11.6a11 11 0 0 1 14.1 0M1.4 8a16 16 0 0 1 21.2 0M8.5 15.1a6 6 0 0 1 7 0"/><circle cx="12" cy="19" r="1"/>',
	tunnel: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
	vlan: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8zM7 7h.01"/>',
	wan: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14.5 14.5 0 0 1 3.8 9 14.5 14.5 0 0 1-3.8 9 14.5 14.5 0 0 1-3.8-9A14.5 14.5 0 0 1 12 3z"/>',
	lan: '<path d="M19 20H5a2 2 0 0 1-2-2V9.5a2 2 0 0 1 2-2h3v-2A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5v2h3a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2zM8 20v-4m4 4v-4m4 4v-4"/>',
	subnet: '<rect x="9" y="3" width="6" height="5" rx="1.2"/><rect x="3" y="16" width="6" height="5" rx="1.2"/><rect x="15" y="16" width="6" height="5" rx="1.2"/><path d="M12 8v4M6 16v-2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2"/>',
	media: '<rect x="3" y="4.5" width="18" height="12.5" rx="2"/><path d="M8 20h8M12 17v3M10.5 8.8l4 2-4 2z"/>',
	guest: '<circle cx="12" cy="8" r="3.5"/><path d="M5 19.5a7 7 0 0 1 14 0"/>',
	iot: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4M18 9h4m-4 6h4"/>',
	loopback: '<path d="M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3"/>',
	virtual: '<circle cx="12" cy="12" r="8.5" stroke-dasharray="3.4 2.6"/><circle cx="12" cy="12" r="3"/>',
	optical: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M9.5 6V4h5v2"/><circle cx="12" cy="13" r="4"/><path d="M12 13h.01"/>',
	modem: '<rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 13V8a5 5 0 0 1 10 0v5M7.5 16.5h.01M11 16.5h.01M16.5 16.5h2"/>',
	other: '<path d="M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>'
};
function ownText(el) {
	if (!el) return '';
	var out = '';
	for (var i = 0; i < el.childNodes.length; i++) {
		var n = el.childNodes[i];
		if (n.nodeType === 3) out += n.nodeValue || '';
		else if (n.nodeType === 1 && !n.classList.contains('cbi-tooltip')) out += ownText(n);
	}
	return out.trim();
}
function zoneLabelText(zb) {
	var st = zb && zb.querySelector(':scope > strong');
	return (st ? st.textContent : ownText(zb)).trim();
}
function isEmptyZone(zb, txt) {
	return !!(zb && zb.classList.contains('zonebadge-empty')) || /^(reject|drop|unspecified|any(\s+zone)?|this\s+device|device|拒绝|丢弃|未指定|(所有|任意)区域|此设备|设备|空)(\s*[（(][^）)]+[）)])?$/i.test(txt || '');
}
function syncNetChip(host, id) {
	if (!host || !id) return;
	var ch = host.querySelector(':scope > .au-net-chip');
	if (!ch) host.insertBefore(makeNetChip(id), host.firstChild);
	else if (ch.getAttribute('data-au-net-tone') !== id.tone || (ch.textContent || '').trim() !== id.tag) {
		ch.setAttribute('data-au-net-tone', id.tone);
		ch.textContent = id.tag;
	}
}
function syncHostCell(host, id) {
	if (!host || !id) return;
	syncNetChip(host, id);
	host.classList.add('au-has-host');
	var ch = host.querySelector(':scope > .au-net-chip');
	var existing = host.querySelector(':scope > .au-host-info');
	var nodes = [], hasExtra = !existing;
	for (var n = ch ? ch.nextSibling : host.firstChild; n; n = n.nextSibling) {
		if (n.nodeType === 1 && n.querySelector && n.querySelector('a, button, input, select, .cbi-tooltip-container'))
			return;
		if (n !== existing && (n.nodeType !== 3 || (n.nodeValue || '').trim())) hasExtra = true;
		nodes.push(n);
	}
	if (!hasExtra) return;
	var raw = '';
	for (var i = 0; i < nodes.length; i++) raw += (nodes[i].textContent || '');
	raw = raw.trim();
	if (!raw) return;
	for (var j = 0; j < nodes.length; j++) {
		if (nodes[j].parentNode === host) host.removeChild(nodes[j]);
	}
	var info = mk('span', 'au-host-info');
	var m = raw.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
	if (m && /^(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f]*:[0-9a-f:]+|[a-z0-9-]+(?:\.[a-z0-9-]+)+)$/i.test(m[2].trim())) {
		info.appendChild(mk('span', 'au-host-name', m[1].trim()));
		info.appendChild(mk('span', 'au-host-ip', '(' + m[2].trim() + ')'));
	} else {
		var isAddr = /^(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f]{2}(?::[0-9a-f]{2}){5}|[0-9a-f]*:[0-9a-f:]+)$/i.test(raw);
		info.appendChild(mk('span', isAddr ? 'au-host-name is-mono' : 'au-host-name', raw));
	}
	host.appendChild(info);
}
function rssiTier(n) {
	return n >= -55 ? 'excellent' : (n >= -67 ? 'good' : (n >= -77 ? 'fair' : 'weak'));
}
function mkBars() {
	var b = mk('span', 'au-rssi-bars');
	b.setAttribute('aria-hidden', 'true');
	b.innerHTML = '<i></i><i></i><i></i><i></i>';
	return b;
}
function applyRssi(td) {
	if (!td) return;
	var txt = (td.textContent || '').trim(), m = txt.match(/(?:^|[^\d/-])(-\d+)(?:\s*\/\s*-?\d+)?\s*dBm/i), tier = '';
	if (m) tier = rssiTier(parseInt(m[1], 10));
	else if (!/(?:^|[^\d/-])[1-9]\d*\s*dBm/i.test(txt) && (/(?:^|[^\d/-])(?:0|-{2,}|—|–|\?|N\/A)(?:\s*\/\s*(?:-?\d+|-{2,}|—|\?))?\s*dBm/i.test(txt) || td.querySelector('[data-signal="0"],img[src*="signal-000-000"],img[src*="signal-none"]'))) tier = 'none';
	else return;
	var pill = (td.classList && (td.classList.contains('ifacebadge') || td.classList.contains('au-sig-pill'))) ? td : (td.querySelector('.ifacebadge, .au-sig-pill') || td);
	sa(pill, 'data-au-rssi', tier);
	if (pill !== td || td.classList.contains('ifacebadge')) {
		var bars = pill.querySelector('.au-rssi-bars') || pill.insertBefore(mkBars(), pill.firstChild);
		if (bars.hasAttribute('data-au-rssi')) bars.removeAttribute('data-au-rssi');
		var sImgs = pill.querySelectorAll('img[src*="signal-"]');
		for (var i = 0; i < sImgs.length; i++) sImgs[i].classList.add('au-legacy-ico-hide');
	}
}
var DHCPV6_STAT_ZH = {
	solicit: '请求探测',
	advertise: '服务通告',
	request: '地址请求',
	confirm: '地址确认',
	renew: '租约续期',
	rebind: '重新绑定',
	reply: '服务应答',
	release: '地址释放',
	decline: '地址拒绝',
	reconfigure: '重配通知',
	information_request: '信息请求',
	discarded_packets: '丢弃报文',
	transmit_failures: '发送失败'
};
function polishItemListKVs(scope) {
	if (!scope) return;
	var rows = scope.querySelectorAll('span.nowrap');
	var langAttr = (document.documentElement.getAttribute('lang') || '').trim();
	var isZh = langAttr ? /^zh(?:$|[-_])/i.test(langAttr) : /[\u4e00-\u9fff]/.test(document.body.textContent || '');
	for (var i = 0; i < rows.length; i++) {
		var row = rows[i];
		var st = row.querySelector(':scope > strong');
		if (!st) continue;
		var k = (st.textContent || '').replace(/[:：]\s*$/, '').trim();
		var kv = '';
		if (/^(mac|mac\s*地址|bssid)$/i.test(k)) {
			kv = 'mono';
		} else if (/^(ipv4|ipv6|ipv6-pd|地址|address|网关|gateway|dns|分发前缀|prefix\s*delegated)$/i.test(k)) {
			kv = 'ip';
		} else if (/^(链路状态|carrier)$/i.test(k)) {
			var vTxt = (row.textContent || '').slice((st.textContent || '').length);
			kv = /已连接|present|up/i.test(vTxt) ? 'ok' : 'warn';
		} else if (/^(ssid)$/i.test(k)) {
			kv = 'strong';
		}
		if (kv) sa(row, 'data-au-kv', kv);
		else if (row.hasAttribute('data-au-kv')) row.removeAttribute('data-au-kv');
	}
	var tips = scope.querySelectorAll('.cbi-tooltip-container');
	for (var j = 0; j < tips.length; j++) {
		var tip = tips[j];
		if (!tip.querySelector(':scope > .au-stat-tip-btn')) {
			for (var c = 0; c < tip.childNodes.length; c++) {
				var n = tip.childNodes[c];
				if (n.nodeType === 3 && /📊/.test(n.nodeValue || '')) {
					var btn = mk('span', 'au-stat-tip-btn');
					btn.innerHTML = modalSvg(12, '<path d="M4 20V12m6 8V5m6 15V9m4 11H2"/>');
					btn.appendChild(document.createTextNode(isZh ? '详情' : 'Stats'));
					tip.replaceChild(btn, n);
					break;
				}
			}
		}
		var pop = tip.querySelector(':scope > .cbi-tooltip');
		if (!pop) continue;
		var sRows = pop.querySelectorAll('span.nowrap');
		for (var si = 0; si < sRows.length; si++) {
			var sr = sRows[si], sSt = sr.querySelector(':scope > strong');
			if (sSt) {
				var dm = (sSt.textContent || '').trim().match(/^DHCPv6\s+([a-z0-9_]+)\s*[:：]?$/i);
				if (dm) {
					var dKey = dm[1].toLowerCase();
					var nextSt = (isZh && DHCPV6_STAT_ZH[dKey])
						? (DHCPV6_STAT_ZH[dKey] + ': ')
						: ((!isZh && dKey.indexOf('_') !== -1) ? ('DHCPv6 ' + dKey.replace(/_/g, ' ') + ': ') : '');
					if (nextSt && sSt.textContent !== nextSt) sSt.textContent = nextSt;
				}
			}
			if (isZh) {
				for (var ti = 0; ti < sr.childNodes.length; ti++) {
					var tn = sr.childNodes[ti];
					if (tn.nodeType === 3 && /\bpkts\b/i.test(tn.nodeValue || '')) {
						var nv = tn.nodeValue.replace(/\bpkts\b/gi, '个数据包');
						if (tn.nodeValue !== nv) tn.nodeValue = nv;
					}
				}
			}
		}
	}
}
var BAND_META = {
	'2g': { key: '2g', label: '2.4 GHz', short: '2.4G', tone: 'amber' },
	'5g': { key: '5g', label: '5 GHz', short: '5G', tone: 'indigo' },
	'6g': { key: '6g', label: '6 GHz', short: '6G', tone: 'violet' },
	'60g': { key: '60g', label: '60 GHz', short: '60G', tone: 'cyan' }
};
function normalizeBandKey(v) {
	var s = String(v || '').trim().toLowerCase().replace(/\s+/g, '').replace(/hz$/, '');
	if (s === '6e') s = '6g';
	else if (s === '2.4' || s === '2.4g') s = '2g';
	return BAND_META[s] ? s : '';
}
function classifyHardwareBand(info) {
	if (!info || typeof info !== 'object') return null;
	var bk = normalizeBandKey(info.band);
	if (bk) return BAND_META[bk];
	var freq = parseFloat(info.freq);
	if (!isNaN(freq) && freq > 0) {
		if (freq > 100) freq = freq / 1000;
		if (freq >= 50) return BAND_META['60g'];
		if (freq >= 5.925 && freq < 7.2) return BAND_META['6g'];
		if (freq >= 4.9 && freq < 5.925) return BAND_META['5g'];
		if (freq >= 2.4 && freq < 2.5) return BAND_META['2g'];
	}
	var ch = parseInt(info.channel, 10);
	if (!isNaN(ch) && ch > 0) {
		if (ch >= 1 && ch <= 14) return BAND_META['2g'];
		if (ch >= 32 && ch <= 196) return BAND_META['5g'];
	}
	var hwmodes = Array.isArray(info.hwmodes) ? info.hwmodes.map(function (x) { return String(x).toLowerCase(); }) : [];
	var htmodes = Array.isArray(info.htmodes) ? info.htmodes.join(' ') : String(info.htmode || '');
	var hwmode = String(info.hwmode || '').toLowerCase();
	var i18n = String(info.i18n || '');
	if (/6(?:\.\d+)?\s*ghz|\b6e\b|wifi\s*6e/i.test(i18n)) return BAND_META['6g'];
	if (/5(?:\.\d+)?\s*ghz/i.test(i18n)) return BAND_META['5g'];
	if (/2\.4\d*\s*ghz/i.test(i18n)) return BAND_META['2g'];
	var fMatch = i18n.match(/(\d+(?:\.\d+)?)\s*ghz/i);
	if (fMatch) {
		var fVal = parseFloat(fMatch[1]);
		if (fVal >= 5.925) return BAND_META['6g'];
		if (fVal >= 4.9) return BAND_META['5g'];
		if (fVal >= 2.4) return BAND_META['2g'];
	}
	var chTxt = i18n.match(/(?:信道|channel)\s*[:：]?\s*(\d+)/i);
	if (chTxt) {
		var cn = parseInt(chTxt[1], 10);
		if (cn >= 1 && cn <= 14) return BAND_META['2g'];
		if (cn >= 32 && cn <= 196) return BAND_META['5g'];
	}
	if (hwmodes.indexOf('ac') >= 0 || hwmodes.indexOf('a') >= 0 || /VHT|\b(?:80|160|320)(?:MHz)?\b/i.test(htmodes) || /11a\b/i.test(hwmode) || /802\.11(?:ac|a\/|a\b)/i.test(i18n)) {
		return BAND_META['5g'];
	}
	if (hwmodes.indexOf('g') >= 0 || hwmodes.indexOf('b') >= 0 || (hwmodes.indexOf('n') >= 0 && hwmodes.indexOf('a') < 0 && hwmodes.indexOf('ac') < 0) || /11[bg]/i.test(hwmode) || /802\.11(?:bgn|b\/g|g\/n|ax\/n|b\b|g\b)/i.test(i18n)) {
		return BAND_META['2g'];
	}
	var nm = String(info.name || '').toLowerCase();
	if (/\b(?:radio2|phy2|wifi2)\b/.test(nm)) return BAND_META['6g'];
	if (/\b(?:radio1|phy1|wifi1)\b|^ra[xi]\d*/.test(nm)) return BAND_META['5g'];
	if (/\b(?:radio0|phy0|wifi0)\b|^ra\d+$/.test(nm)) return BAND_META['2g'];
	return null;
}
var wifiRegistry = { byRadio: {}, byNet: {}, ts: 0, busy: false, key: '' };
function refreshWifiRegistry(force) {
	if (wifiRegistry.busy || (!force && wifiRegistry.key && (Date.now() - wifiRegistry.ts) < 4500)) return null;
	if (!window.L || typeof window.L.require !== 'function') return null;
	wifiRegistry.busy = true;
	try {
		return Promise.resolve(window.L.require('network')).then(function (net) {
			if (!net || typeof net.getWifiDevices !== 'function') return null;
			return Promise.resolve(net.getWifiDevices()).then(function (devs) {
				if (!Array.isArray(devs)) return null;
				return Promise.all(devs.map(function (d) {
					var p = (d && typeof d.getWifiNetworks === 'function') ? d.getWifiNetworks() : [];
					return Promise.resolve(p).then(function (nets) { return { d: d, n: Array.isArray(nets) ? nets : [] }; }, function () { return { d: d, n: [] }; });
				})).then(function (rows) {
					var byRadio = {}, byNet = {}, parts = [];
					for (var i = 0; i < rows.length; i++) {
						var d = rows[i].d, nets = rows[i].n;
						if (!d || typeof d.getName !== 'function') continue;
						var rName = String(d.getName() || '').trim();
						if (!rName) continue;
						var gd = function (k) { return (typeof d.get === 'function' && d.get(k)) || (typeof d.ubus === 'function' && d.ubus('dev', 'config', k)) || ''; };
						var netFreq = '', netCh = '';
						for (var j = 0; j < nets.length; j++) {
							var wn = nets[j];
							if (!wn) continue;
							if (!netFreq && typeof wn.getFrequency === 'function' && wn.getFrequency()) netFreq = wn.getFrequency();
							if (!netCh && typeof wn.getChannel === 'function' && wn.getChannel()) netCh = wn.getChannel();
						}
						var band = classifyHardwareBand({
							name: rName,
							band: gd('band'),
							hwmode: gd('hwmode'),
							htmode: gd('htmode'),
							channel: netCh || gd('channel'),
							freq: netFreq,
							hwmodes: typeof d.getHWModes === 'function' ? d.getHWModes() : null,
							htmodes: typeof d.getHTModes === 'function' ? d.getHTModes() : null,
							i18n: typeof d.getI18n === 'function' ? d.getI18n() : ''
						});
						var entry = {
							radio: rName,
							band: band,
							disabled: typeof d.isDisabled === 'function' ? !!d.isDisabled() : false,
							up: typeof d.isUp === 'function' ? !!d.isUp() : false,
							i18n: typeof d.getI18n === 'function' ? String(d.getI18n() || '') : ''
						};
						byRadio[rName.toLowerCase()] = entry;
						parts.push(rName + '=' + (band ? band.key : '') + ':' + (entry.up ? '1' : '0'));
						for (var k = 0; k < nets.length; k++) {
							var nObj = nets[k];
							if (!nObj) continue;
							var nInfo = {
								radio: rName,
								band: band,
								netName: typeof nObj.getName === 'function' ? String(nObj.getName() || '') : '',
								ifname: typeof nObj.getIfname === 'function' ? String(nObj.getIfname() || '') : '',
								id: typeof nObj.getID === 'function' ? String(nObj.getID() || '') : ''
							};
							[nInfo.netName, nInfo.ifname, nInfo.id].forEach(function (alias) {
								if (alias) byNet[alias.toLowerCase()] = nInfo;
							});
						}
					}
					var nextKey = parts.join(';');
					wifiRegistry.byRadio = byRadio;
					wifiRegistry.byNet = byNet;
					if (nextKey !== wifiRegistry.key) {
						wifiRegistry.key = nextKey;
						enhanceModals();
						try { if (typeof CustomEvent === 'function') window.dispatchEvent(new CustomEvent('aurora:wifi-ready')); } catch (e) {}
					}
					return wifiRegistry;
				});
			});
		}).catch(function () { return null; }).then(function (res) {
			wifiRegistry.busy = false;
			wifiRegistry.ts = Date.now();
			return res;
		});
	} catch (e) {
		wifiRegistry.busy = false;
		wifiRegistry.ts = Date.now();
		return null;
	}
}
function resolveWifiBandFromHardware(radioName, hwText, netKey) {
	var nk = String(netKey || '').trim().toLowerCase();
	if (nk && wifiRegistry.byNet[nk]) return wifiRegistry.byNet[nk];
	var rk = String(radioName || '').trim().toLowerCase();
	if (rk && wifiRegistry.byRadio[rk]) return wifiRegistry.byRadio[rk];
	var band = classifyHardwareBand({ name: radioName, i18n: hwText });
	return { radio: String(radioName || '').trim(), band: band };
}
function netOrderRank(name, devName, isIPv6) {
	var nm = String(name || '').trim().toLowerCase();
	var dv = String(devName || '').trim().toLowerCase();
	var pfxNum = function (s, re) { var m = s.match(re); return m ? parseInt(m[1], 10) : -1; };
	var isWanName = /^(?:wan\b|wan\d|wan[_-]|wwan|pppoe-wan)/.test(nm);
	var isWanDev = /^(?:wan\b|wan\d|wan[_-]|wwan|pppoe-wan)/.test(dv);
	if (isWanName || isWanDev) {
		var w = isWanName ? nm : dv;
		if (w === 'wan') return 0;
		if (/^wan0$/.test(w)) return 1;
		if (/^wan4$/.test(w)) return 2;
		if (/^wan6$/.test(w)) return 3;
		if (/^wan[_-]6$/.test(w)) return 4;
		var wn = pfxNum(w, /^wan[_-]?(\d+)/);
		if (wn >= 0) return 10 + Math.min(wn, 99);
		if (/^pppoe-wan/.test(w)) return isIPv6 ? 121 : 120;
		return isIPv6 ? 131 : 130;
	}
	var optTarget = /^(?:x?g?s?-?pon|epon|bosa|q?sfp)(?:\d|\b|\.)/.test(dv) ? dv : (/^(?:x?g?s?-?pon|epon|bosa|q?sfp)(?:\d|\b|\.)/.test(nm) ? nm : '');
	if (optTarget) {
		var on = pfxNum(optTarget, /^(?:x?g?s?-?pon|epon|bosa|q?sfp)(\d+)/);
		return 150 + (on >= 0 ? Math.min(on, 49) : 0);
	}
	var isBrDev = /^br-/.test(dv), isBrName = /^br-/.test(nm);
	if (!isBrDev && (/^lan\d*$/.test(dv) || /^lan\d+$/.test(nm))) {
		var ln = pfxNum(dv, /^lan(\d+)$/);
		if (ln < 0) ln = pfxNum(nm, /^lan(\d+)$/);
		return 200 + (ln >= 0 ? Math.min(ln, 99) : 0);
	}
	if (/^br-lan\b/.test(dv) || /^br-lan\b/.test(nm) || nm === 'lan') return 300;
	if (isBrDev || isBrName) return 310;
	var en = pfxNum(dv || nm, /^eth(\d+)/);
	if (en >= 0) return 400 + Math.min(en, 99);
	if (/^(?:rax|ra\d|wlan|phy\d|ath|wifi)/.test(dv || nm)) return 500;
	if (/^(?:wg|tun|tap|vpn|tailscale|docker)/.test(dv || nm)) return 600;
	if (/^(?:lo|loopback)$/.test(dv || nm)) return 900;
	return 700;
}
function leaseBandRank(tag) {
	var t = String(tag || '').trim().toUpperCase();
	if (t === 'LAN') return 0;
	if (t === '2.4G' || t === '2G') return 1;
	if (t === '5G') return 2;
	if (t === '6G') return 3;
	if (t === '60G' || t === 'WI-FI' || t === 'WIFI') return 4;
	return 5;
}
function reorderNodes(items, getScore, restripe) {
	if (!items || items.length < 2) return;
	var groups = [];
	for (var i = 0; i < items.length; i++) {
		var el = items[i], p = el && el.parentNode;
		if (!p) continue;
		var grp = null;
		for (var g = 0; g < groups.length; g++) {
			if (groups[g].p === p) { grp = groups[g]; break; }
		}
		if (!grp) { grp = { p: p, list: [] }; groups.push(grp); }
		grp.list.push({ el: el, idx: grp.list.length, score: getScore(el, i) });
	}
	for (var gi = 0; gi < groups.length; gi++) {
		var gp = groups[gi], list = gp.list;
		if (list.length < 2) continue;
		var sorted = list.slice().sort(function (a, b) {
			return (a.score - b.score) || (a.idx - b.idx);
		});
		var changed = false;
		for (var k = 0; k < sorted.length; k++) {
			if (sorted[k].el !== list[k].el) { changed = true; break; }
		}
		if (changed) {
			var anchor = list[0].el;
			if (sorted[0].el !== anchor) gp.p.insertBefore(sorted[0].el, anchor);
			for (var s = 1; s < sorted.length; s++) {
				if (sorted[s].el !== sorted[s - 1].el.nextSibling) {
					gp.p.insertBefore(sorted[s].el, sorted[s - 1].el.nextSibling);
				}
			}
		}
		if (restripe) {
			for (var r = 0; r < sorted.length; r++) {
				var row = sorted[r].el;
				if (!row.classList.contains('cbi-rowstyle-1') && !row.classList.contains('cbi-rowstyle-2')) continue;
				var want1 = (r % 2) === 0;
				if (row.classList.contains('cbi-rowstyle-1') !== want1) row.classList.toggle('cbi-rowstyle-1', want1);
				if (row.classList.contains('cbi-rowstyle-2') === want1) row.classList.toggle('cbi-rowstyle-2', !want1);
			}
		}
	}
}
window.__auroraNet = { resolve: resolveNetIdentity, isOptical: function (s) { return OPTICAL_RE.test(String(s || '')); }, chip: makeNetChip, syncChip: syncNetChip, syncHost: syncHostCell, rssi: applyRssi, macStore: macNetStore, icons: MODAL_ICONS, ownText: ownText, zoneLabel: zoneLabelText, isEmptyZone: isEmptyZone, polishKV: polishItemListKVs, classifyBand: classifyHardwareBand, wifiMeta: resolveWifiBandFromHardware, refreshWifi: refreshWifiRegistry, netRank: netOrderRank, leaseRank: leaseBandRank, reorder: reorderNodes, cleanUnits: cleanByteUnits };
try { if (typeof CustomEvent === 'function') window.dispatchEvent(new CustomEvent('aurora:net-ready')); } catch (e) {}
function modalSvg(sz, body, sw) {
	return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
}
function iconKindFromSrc(src, text) {
	var sl = String(src || '').toLowerCase();
	var s = sl + ' ' + String(text || '').toLowerCase();
	if (/bridge|\bbr-/.test(s)) return 'bridge';
	if (/wifi|signal|wlan|phy\d|rax\d|\bra0\b/.test(s)) return 'wifi';
	if (/tunnel|pppoe|wg|tun\d|tap\d|vpn/.test(s)) return 'tunnel';
	if (/vlan|\.\d{1,4}\b/.test(s)) return 'vlan';
	if (/alias|virtual/.test(s)) return 'virtual';
	if (OPTICAL_RE.test(s)) return 'optical';
	if (/switch|ethernet|port/.test(sl) || /\b(?:lan\d+|eth\d+)\b/.test(s)) return 'lan';
	if (/\bwan/.test(s)) return 'wan';
	return 'lan';
}
function markToggleRows(root) {
	var scope = root || document;
	var vals = scope.querySelectorAll('.cbi-value');
	for (var i = 0; i < vals.length; i++) {
		var v = vals[i];
		if (v.closest('.au-ui-kit, .au-flash-card, .au-dhcp-card')) continue;
		if (v.querySelector('.cbi-section, h3, .table')) {
			v.removeAttribute('data-au-opt-kind');
			continue;
		}
		var fld = v.querySelector(':scope > .cbi-value-field');
		if (!fld) continue;
		var hasCb = !!fld.querySelector(':scope > .cbi-checkbox, :scope > input[type="checkbox"]');
		var hasOther = !!fld.querySelector('input:not([type="checkbox"]):not([type="hidden"]), select, textarea, .cbi-dropdown, .cbi-dynlist, button, .cbi-button, .btn');
		var visDesc = !!fld.querySelector(':scope > .cbi-value-description:not(.au-desc-collapsed)');
		if (hasCb && !hasOther && !visDesc) v.setAttribute('data-au-opt-kind', 'toggle');
		else v.removeAttribute('data-au-opt-kind');
	}
}
function resolveModalWifiMeta(modal, card) {
	if (!modal) return null;
	var dataNet = card ? (card.getAttribute('data-network') || '').trim() : '';
	var h4 = modal.querySelector(':scope > h4');
	var h4Txt = h4 ? (h4.textContent || '') : '';
	var isWifiModal = !!dataNet || /无线网络|wireless\s+network|wifi/i.test(h4Txt) || !!modal.querySelector('[data-widget*="CBIWifi"], [id^="cbid.wireless."], [id^="widget.cbid.wireless."]');
	if (!isWifiModal) return null;
	refreshWifiRegistry();

	var netMeta = dataNet ? wifiRegistry.byNet[dataNet.toLowerCase()] : null;
	var radioName = (netMeta && netMeta.radio) || '';
	var band = (netMeta && netMeta.band) || null;

	var secIds = [], seenSec = {};
	var els = modal.querySelectorAll('[id^="cbid.wireless."], [id^="widget.cbid.wireless."], [data-section-id]');
	for (var i = 0; i < els.length; i++) {
		var sid = els[i].getAttribute('data-section-id') || '';
		if (!sid) {
			var m = (els[i].id || '').match(/^(?:widget\.)?cbid\.wireless\.([^.]+)/);
			if (m) sid = m[1];
		}
		if (!sid || seenSec[sid]) continue;
		seenSec[sid] = 1;
		secIds.push(sid);
	}
	for (var j = 0; j < secIds.length; j++) {
		var low = secIds[j].toLowerCase();
		if (!band && wifiRegistry.byNet[low]) {
			netMeta = wifiRegistry.byNet[low];
			radioName = radioName || netMeta.radio;
			band = netMeta.band;
		}
		if (wifiRegistry.byRadio[low]) {
			radioName = wifiRegistry.byRadio[low].radio;
			if (!band) band = wifiRegistry.byRadio[low].band;
			break;
		}
	}
	if (!radioName) {
		for (var k = 0; k < secIds.length; k++) {
			if (!/^(?:default_|wifinet\d+)/i.test(secIds[k])) {
				radioName = secIds[k];
				break;
			}
		}
	}
	if (!band) {
		var bandSel = modal.querySelector('select[id$=".band"], [id$=".band"] select');
		if (bandSel && bandSel.value) band = classifyHardwareBand({ band: bandSel.value });
	}
	if (!band && card) {
		var freqTxt = '', chTxt = '', rows = card.querySelectorAll('span.nowrap, .au-stat-kv');
		for (var r = 0; r < rows.length; r++) {
			var st = rows[r].querySelector('strong, .au-stat-k');
			if (!st || !/^(信道|channel|频率|freq)$/i.test((st.textContent || '').replace(/[:：]\s*$/, '').trim())) continue;
			var vNode = rows[r].querySelector('.au-stat-v');
			var rv = vNode ? (vNode.textContent || '') : (rows[r].textContent || '').slice((st.textContent || '').length);
			if (!freqTxt) { var fm = rv.match(/(\d+(?:\.\d+)?)\s*GHz/i); if (fm) freqTxt = fm[1]; }
			if (!chTxt) { var cm = rv.match(/^\s*[:：]?\s*(\d+)/); if (cm) chTxt = cm[1]; }
		}
		if (freqTxt || chTxt) band = classifyHardwareBand({ name: radioName, freq: freqTxt, channel: chTxt });
	}
	if (!band && radioName) band = classifyHardwareBand({ name: radioName });
	return (band || radioName) ? { radio: radioName, band: band } : null;
}
function upgradeModalHeader(modal) {
	var h4 = modal.querySelector(':scope > h4');
	if (!h4) return;
	var isAlert = modal.classList.contains('alert-message');
	if (!isAlert && !h4.getAttribute('data-au-hdr-init') && !h4.querySelector('em')) {
		var raw = (h4.textContent || '').trim();
		var sep = raw.indexOf('»') !== -1 ? '»' : (modal.classList.contains('cbi-modal') && raw.indexOf(':') !== -1 && raw.indexOf('://') === -1 && !/\d:\d/.test(raw) && !h4.querySelector('a, button, input, select') ? ':' : '');
		if (sep) {
			var idx = raw.indexOf(sep);
			var left = raw.slice(0, idx).trim();
			var right = raw.slice(idx + 1).trim();
			if (left && right && (sep === '»' || (left.length <= 28 && right.length <= 64))) {
				h4.setAttribute('data-au-hdr-init', '1');
				var qm = right.match(/^([^"]*?)\s*"([^"]+)"\s*(?:\(([^)]+)\))?$/);
				var chipTxt = qm ? qm[2] : right;
				var metaTxt = qm ? (qm[1].trim() || qm[3] || '') : '';
				var tone = resolveNetIdentity(chipTxt + ' ' + right).tone;
				h4.textContent = '';
				var spR = mk('span', 'au-mh-chip', chipTxt);
				spR.setAttribute('data-au-net-tone', tone);
				h4.appendChild(mk('span', 'au-mh-prefix', left));
				h4.appendChild(mk('span', 'au-mh-sep', '/'));
				h4.appendChild(spR);
				if (metaTxt) h4.appendChild(mk('span', 'au-mh-meta', metaTxt));
			}
		}
	}
	if (!isAlert) {
		var mw = resolveModalWifiMeta(modal, modal.querySelector('.ifacebadge.large'));
		var chip = h4.querySelector(':scope > .au-mh-chip');
		if (mw && mw.band && chip) sa(chip, 'data-au-net-tone', mw.band.tone);
		var bandTxt = mw ? ((mw.band ? mw.band.label : '') + (mw.band && mw.radio ? ' · ' : '') + (mw.radio || '')) : '';
		var bandTone = (mw && mw.band) ? mw.band.tone : 'muted';
		var bandPill = h4.querySelector(':scope > .au-mh-band');
		if (bandTxt) {
			if (!bandPill) {
				bandPill = mk('span', 'au-mh-band', bandTxt);
				h4.insertBefore(bandPill, chip ? chip.nextSibling : null);
			} else if (bandPill.textContent !== bandTxt) {
				bandPill.textContent = bandTxt;
			}
			sa(bandPill, 'data-au-net-tone', bandTone);
		} else if (bandPill) {
			bandPill.remove();
		}
	}
	if (!h4.querySelector(':scope > .au-modal-x')) {
		var closeTarget = modal.querySelector(':scope > .right > .btn:first-child, :scope > .right > .cbi-button:first-child, :scope > .button-row > .btn:first-child, :scope > div:last-child .right > .btn:first-child, :scope > div:last-child .au-qr-foot > .btn:first-child');
		if (closeTarget) {
			var xbtn = mk('button', 'au-modal-x');
			xbtn.type = 'button';
			xbtn.setAttribute('aria-label', _('Dismiss'));
			xbtn.innerHTML = '&times;';
			xbtn.addEventListener('click', function () { closeTarget.click(); });
			h4.appendChild(xbtn);
		}
	}
}
function upgradeModalStatusCard(card, modal) {
	if (!card) return;
	var img = card.querySelector('img[src*="icons/"]');
	var firstSmall = card.querySelector(':scope > small');
	var infoSpan = card.querySelector(':scope > span:last-of-type') || card.lastElementChild;
	var rawTxt = card.textContent || '';
	var isDown = /未连接|已禁用|已停止|disabled|not connected|not present|wireless is disabled/i.test(rawTxt);
	var titleHint = (modal && modal.querySelector(':scope > h4') ? modal.querySelector(':scope > h4').textContent : '') || '';
	var idSrc = (card.getAttribute('data-network') || '') + ' ' + titleHint.replace(/.*[»\/:]\s*/, '');
	var kind = iconKindFromSrc(img ? img.getAttribute('src') : '', idSrc + ' ' + rawTxt.slice(0, 60));
	var mw = resolveModalWifiMeta(modal, card);
	var tone = isDown ? 'muted' : ((mw && mw.band) ? mw.band.tone : resolveNetIdentity(idSrc || rawTxt.slice(0, 40)).tone);
	if (card.getAttribute('data-au-net-tone') !== tone) card.setAttribute('data-au-net-tone', tone);
	if (firstSmall && firstSmall.querySelector('img[src*="signal"]')) {
		firstSmall.classList.add('au-mstat-sig-hide');
	} else if (img) {
		img.classList.add('au-legacy-ico-hide');
	}
	if (infoSpan && infoSpan.tagName === 'SPAN' && infoSpan.querySelector('strong') && !infoSpan.querySelector('.au-stat-grid, a, button, input, select, textarea, .cbi-tooltip-container')) {
		var pairs = [];
		var cur = null;
		var extraEm = '';
		var collectNodes = function (parent, out) {
			var list = parent.childNodes;
			for (var i = 0; i < list.length; i++) {
				var ch = list[i];
				if (ch.nodeType === 1 && ch.tagName === 'SPAN' && !ch.classList.contains('cbi-tooltip') && ch.querySelector('strong, em')) {
					collectNodes(ch, out);
					out.push({ nodeName: 'BR' });
				} else {
					out.push(ch);
				}
			}
		};
		var nodes = [];
		collectNodes(infoSpan, nodes);
		for (var n = 0; n < nodes.length; n++) {
			var nd = nodes[n];
			if (nd.nodeName === 'BR') { cur = null; continue; }
			if (nd.nodeName === 'STRONG') {
				var kTxt = (nd.textContent || '').replace(/[:：]\s*$/, '').trim();
				if (!kTxt) continue;
				cur = { k: kTxt, v: '' };
				pairs.push(cur);
			} else if (cur) {
				var part = (nd.textContent || '').replace(/^\s*[:：]?\s*/, '').replace(/\s*\|\s*$/, '').trim();
				if (part) cur.v += (cur.v ? ' ' : '') + part;
			} else if (nd.nodeName === 'EM') {
				var et = (nd.textContent || '').trim();
				if (et && extraEm.indexOf(et) === -1) extraEm = extraEm ? (extraEm + ' · ' + et) : et;
			}
		}
		if (pairs.length >= 2) {
			var heroTitle = '', heroState = '', heroUptime = '', heroIp = '';
			var rest = [];
			for (var p = 0; p < pairs.length; p++) {
				var pk = pairs[p].k, pv = pairs[p].v.replace(/\s*\|\s*$/, '').trim();
				if (!heroTitle && /^(设备|device|ssid)$/i.test(pk)) { heroTitle = pv; }
				else if (!heroState && /^(链路状态|link|状态|status|模式|mode)$/i.test(pk)) { heroState = pv; }
				else if (!heroUptime && /^(已运行时长|已稳定运行|已运行|uptime)$/i.test(pk)) { heroUptime = pv; }
				else if (!heroIp && /^ipv4$/i.test(pk)) { heroIp = pv; }
				else if (pv) { rest.push({ k: pk, v: pv }); }
			}
			if (!heroState && extraEm) heroState = extraEm.split(' · ')[0];
			var shell = mk('div', 'au-mstat-shell'), head = mk('div', 'au-mstat-head'), hLeft = mk('div', 'au-mstat-hleft');
			var ico = mk('span', 'au-mstat-ico');
			ico.setAttribute('aria-hidden', 'true');
			ico.innerHTML = modalSvg(18, MODAL_ICONS[kind] || MODAL_ICONS.lan);
			hLeft.appendChild(ico);
			var meta = mk('div', 'au-mstat-meta'), titleRow = mk('div', 'au-mstat-trow');
			titleRow.appendChild(mk('span', 'au-mstat-title', heroTitle || idSrc.trim() || 'Status'));
			if (heroState) titleRow.appendChild(mk('span', 'au-mstat-state' + (isDown ? ' is-down' : ''), heroState));
			meta.appendChild(titleRow);
			if (heroUptime) meta.appendChild(mk('div', 'au-mstat-sub', heroUptime));
			hLeft.appendChild(meta);
			head.appendChild(hLeft);
			if (heroIp) {
				var ipBtn = mk('button', 'au-mstat-ip', heroIp);
				ipBtn.type = 'button';
				ipBtn.title = heroIp;
				ipBtn.addEventListener('click', (function (b, v) { return function () { copyTextBrief(b, v, v); }; })(ipBtn, heroIp));
				head.appendChild(ipBtn);
			}
			shell.appendChild(head);
			if (rest.length) {
				var grid = mk('div', 'au-stat-grid');
				for (var r2 = 0; r2 < rest.length; r2++) {
					var kv = mk('div', 'au-stat-kv'), vEl = mk('span', 'au-stat-v');
					kv.appendChild(mk('span', 'au-stat-k', rest[r2].k));
					var rv = isMetricKey(rest[r2].k) ? cleanByteUnits(rest[r2].v) : rest[r2].v;
					var pm = rv.match(/^(.+?)\s*(\([^)]+\))$/);
					if (pm) {
						vEl.appendChild(document.createTextNode(pm[1] + ' '));
						vEl.appendChild(mk('small', 'au-stat-pkt', pm[2]));
					} else {
						vEl.textContent = rv;
					}
					kv.appendChild(vEl);
					grid.appendChild(kv);
				}
				shell.appendChild(grid);
			}
			infoSpan.textContent = '';
			infoSpan.className = (infoSpan.className ? infoSpan.className + ' ' : '') + 'au-stat-wrap';
			infoSpan.appendChild(shell);
		}
	}
	var shellHead = card.querySelector('.au-mstat-head');
	if (shellHead && !shellHead.querySelector(':scope > .au-mstat-ip')) {
		var bg = shellHead.querySelector(':scope > .au-mstat-band-group');
		if (mw && (mw.band || mw.radio)) {
			var mSig = (mw.band ? mw.band.label : '') + '|' + (mw.band ? mw.band.tone : '') + '|' + (mw.radio || '');
			if (!bg) {
				bg = mk('div', 'au-mstat-band-group');
				shellHead.appendChild(bg);
			}
			if (bg.getAttribute('data-au-sig') !== mSig) {
				sa(bg, 'data-au-sig', mSig);
				bg.textContent = '';
				if (mw.band) {
					var bp = mk('span', 'au-mstat-band-pill', mw.band.label);
					sa(bp, 'data-au-net-tone', mw.band.tone);
					bg.appendChild(bp);
				}
				if (mw.radio) {
					var rp = mk('span', 'au-mstat-radio-pill');
					rp.innerHTML = modalSvg(12, MODAL_ICONS.iot);
					rp.appendChild(document.createTextNode(mw.radio));
					bg.appendChild(rp);
				}
			}
		} else if (bg) {
			bg.remove();
		}
	}
}
function upgradeLegacyIcons(scope) {
	if (!scope) return;
	var imgs = scope.querySelectorAll('img[src*="icons/"]');
	for (var k = 0; k < imgs.length; k++) {
		var im = imgs[k];
		if (im.classList.contains('au-legacy-ico-hide')) continue;
		var src = im.getAttribute('src') || '';
		if (!src || /loading/i.test(src)) continue;
		if (im.closest('.modal .ifacebadge.large, .au-iface-body-upgraded')) continue;
		var par = im.parentElement;
		if (!par) continue;
		if (/port_(?:up|down)/i.test(src) && par.classList.contains('ifacebox-body')) {
			if (!par.querySelector(':scope > .au-port-ico')) {
				var portBox = par.parentElement;
				var portHd = portBox ? portBox.querySelector(':scope > .ifacebox-head:not(.cbi-tooltip-container)') : null;
				var isOptPort = OPTICAL_RE.test((portHd ? (portHd.textContent || '') : '') + ' ' + src);
				var pi = mk('span', 'au-port-ico');
				pi.setAttribute('aria-hidden', 'true');
				pi.innerHTML = modalSvg(20, isOptPort ? MODAL_ICONS.optical : MODAL_ICONS.lan);
				par.insertBefore(pi, im);
			}
			im.classList.add('au-legacy-ico-hide');
			continue;
		}
		if (/signal-/i.test(src)) {
			var sigTd = par.closest('.td, td');
			if (!par.closest('.au-ssid-card') && (par.hasAttribute('data-signal') || par.closest('#wifi_assoclist_table, [data-au-sec="wireless"] .table, [data-page="admin-status-channel_analysis"] .table, .modal .table'))) {
				applyRssi(sigTd || par);
				im.classList.add('au-legacy-ico-hide');
				continue;
			}
			var sigHolder = im.closest('[data-signal]') || sigTd || par;
			var rawSig = ((sigHolder && sigHolder.getAttribute('data-signal')) || '') + ' ' + (im.getAttribute('title') || '') + ' ' + ownText(sigHolder);
			var sm = rawSig.match(/(-\d+)\s*dBm/i);
			var tier = /signal-none|signal-000-000|signal-0\./i.test(src) ? 'none'
				: (sm ? rssiTier(parseInt(sm[1], 10))
				: (/075-100/i.test(src) ? 'excellent' : (/050-075/i.test(src) ? 'good' : (/025-050/i.test(src) ? 'fair' : 'weak'))));
			var bWrap = par.querySelector(':scope > .au-rssi-bars');
			if (!bWrap) { bWrap = mkBars(); par.insertBefore(bWrap, im); }
			if (!par.hasAttribute('data-au-rssi')) sa(bWrap, 'data-au-rssi', tier);
			else if (bWrap.hasAttribute('data-au-rssi')) bWrap.removeAttribute('data-au-rssi');
			im.classList.add('au-legacy-ico-hide');
			continue;
		}
		if (im.closest('.au-radio-head-row > .td:first-child .ifacebadge')) {
			im.classList.add('au-legacy-ico-hide');
			continue;
		}
		if (!par.querySelector(':scope > .au-dev-ico')) {
			var badgeEl = par.closest('.ifacebadge');
			var txtHint = (im.getAttribute('title') || '') + ' ' + ownText(badgeEl || par);
			var ik = iconKindFromSrc(src, txtHint);
			var sp = mk('span', 'au-dev-ico');
			var isDown = /port_down|disabled/i.test(src), isUp = /port_up/i.test(src);
			var bTone = badgeEl ? badgeEl.getAttribute('data-au-net-tone') : '';
			sp.setAttribute('data-au-net-tone', isDown ? 'muted' : (isUp ? 'emerald' : (bTone || resolveNetIdentity(txtHint).tone)));
			sp.setAttribute('aria-hidden', 'true');
			sp.innerHTML = modalSvg(14, MODAL_ICONS[ik] || MODAL_ICONS.lan);
			par.insertBefore(sp, im);
		}
		im.classList.add('au-legacy-ico-hide');
	}
}
var STATUS_MODAL_ICONS = {
	success: '<circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/>',
	warning: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4m0 4h.01"/>',
	danger: '<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>',
	info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4m0-4h.01"/>'
};
function clearSmProg(m) {
	if (!m) return;
	m.removeAttribute('data-au-has-prog');
	if (m.style && m.style.getPropertyValue('--au-sm-prog')) m.style.removeProperty('--au-sm-prog');
}
function clearStatusModalState(modal) {
	if (!modal) return;
	modal._auCountdownMax = 0;
	modal.removeAttribute('data-au-status-tone');
	clearSmProg(modal);
}
function enhanceStatusModal(modal) {
	if (!modal) return;
	if (!modal.classList.contains('alert-message')) return clearStatusModalState(modal);
	var isSpin = modal.classList.contains('spinning'), txt = modal.textContent || '', tone = 'info';
	if (modal.classList.contains('warning')) tone = 'warning';
	else if (modal.classList.contains('error') || modal.classList.contains('danger')) tone = 'danger';
	else if (modal.classList.contains('success') || (modal.classList.contains('notice') && !isSpin && /已应用|已撤销|applied|reverted|成功|saved/i.test(txt)))
		tone = 'success';
	sa(modal, 'data-au-status-tone', tone);

	var ps = modal.querySelectorAll(':scope > p'), h4 = modal.querySelector(':scope > h4');
	if (isSpin && ps.length === 1 && !h4) {
		var p = ps[0];
		if (!p.classList.contains('au-sm-row')) {
			var raw = (p.textContent || '').trim();
			var m = raw.match(/^([\s\S]+?)\s+(\d+)\s*s\s*$/i) || raw.match(/^([\s\S]*?[….\u2026:：])\s*(\d+)\s*s\s*$/i);
			var label = m && m[1].trim(), secs = m ? parseInt(m[2], 10) : NaN;
			if (label && !isNaN(secs)) {
				var envMax = (typeof L !== 'undefined' && L.env && Number(L.env.apply_rollback)) || 0;
				if (!modal._auCountdownMax || secs > modal._auCountdownMax) modal._auCountdownMax = Math.max(secs, envMax, 1);
				var pct = Math.max(2, Math.min(100, Math.round((secs / modal._auCountdownMax) * 100)));
				sa(modal, 'data-au-has-prog', '1');
				modal.style.setProperty('--au-sm-prog', pct + '%');
				p.textContent = '';
				p.classList.add('au-sm-row');
				p.appendChild(mk('span', 'au-sm-text', label));
				p.appendChild(mk('span', 'au-sm-timer', secs + 's'));
			} else clearSmProg(modal);
		}
	} else {
		clearSmProg(modal);
		modal._auCountdownMax = 0;
	}

	if (!isSpin) {
		var svgBody = STATUS_MODAL_ICONS[tone] || STATUS_MODAL_ICONS.info;
		if (h4 && !h4.querySelector(':scope > .au-sm-ico')) {
			var icoSm = mk('span', 'au-sm-ico au-sm-ico-sm');
			sa(icoSm, 'aria-hidden', 'true');
			icoSm.innerHTML = modalSvg(16, svgBody);
			h4.insertBefore(icoSm, h4.firstChild);
		} else if (!h4 && !modal.querySelector(':scope > .au-sm-ico')) {
			var ico = mk('span', 'au-sm-ico');
			sa(ico, 'aria-hidden', 'true');
			ico.innerHTML = modalSvg(20, svgBody);
			modal.insertBefore(ico, modal.firstChild);
		}
	}
}
function syncZones(scope) {
	var zones = scope.querySelectorAll('.zonebadge');
	for (var z = 0; z < zones.length; z++) {
		var zb = zones[z], zt = zoneLabelText(zb);
		sa(zb, 'data-au-net-tone', isEmptyZone(zb, zt) ? 'muted' : resolveNetIdentity(zt.split(/[:\s]/)[0]).tone);
	}
}
function enhanceQrModal(modal) {
	if (!modal || modal.classList.contains('cbi-modal') || modal.classList.contains('alert-message') || modal.classList.contains('au-qr-modal'))
		return false;
	var svgs = modal.querySelectorAll('svg[role="img"]');
	if (!svgs.length) {
		modal.removeAttribute('data-au-qr-count');
		return false;
	}
	var items = [];
	for (var i = 0; i < svgs.length; i++) {
		var pad = svgs[i].parentElement, cur = pad ? pad.parentElement : null;
		while (cur && cur !== modal) {
			if (cur.querySelector('pre') && cur.querySelector('button')) break;
			cur = cur.parentElement;
		}
		if (cur && cur !== modal && items.indexOf(cur) === -1) items.push(cur);
	}
	if (!items.length) return false;
	var h4 = modal.querySelector(':scope > h4');
	if (h4 && !h4.querySelector('.au-qr-hico')) {
		var hSvgs = h4.querySelectorAll('svg'), hSvg = null;
		for (var hi = 0; hi < hSvgs.length; hi++) {
			if (!hSvgs[hi].closest('.au-modal-x')) { hSvg = hSvgs[hi]; break; }
		}
		if (hSvg) {
			var hIco = mk('span', 'au-qr-hico');
			sa(hIco, 'aria-hidden', 'true');
			hIco.appendChild(hSvg);
			h4.insertBefore(hIco, h4.firstChild);
		}
	}
	var grid = items[0].parentElement;
	if (grid && grid !== modal) sa(grid, 'data-au-qr-grid', '1');
	sa(modal, 'data-au-qr-count', items.length <= 3 ? String(items.length) : 'multi');
	for (var j = 0; j < items.length; j++) {
		var it = items[j], qSvg = it.querySelector('svg[role="img"]'), qPad = qSvg && qSvg.parentElement;
		sa(it, 'data-au-qr-item', '1');
		if (qPad) sa(qPad, 'data-au-qr-pad', '1');
		sa(it.querySelector(':scope > p'), 'data-au-qr-title', '1');
		var preEl = it.querySelector('pre'), rowEl = preEl && preEl.parentElement, wrapEl = rowEl && rowEl.parentElement;
		if (rowEl) {
			sa(rowEl, 'data-au-qr-row', '1');
			sa(rowEl.querySelector('button'), 'data-au-qr-copy', '1');
			if (wrapEl && wrapEl !== it) sa(wrapEl, 'data-au-qr-textwrap', '1');
		}
	}
	sa(modal.querySelector('.right:has(> button, > .btn)'), 'data-au-qr-foot', '1');
	return true;
}
function enhanceModals() {
	var overlay = document.getElementById('modal_overlay');
	if (!overlay) return;
	var modals = overlay.querySelectorAll(':scope > .modal');
	if (document.body && !document.body.classList.contains('modal-overlay-active')) {
		for (var c = 0; c < modals.length; c++) clearStatusModalState(modals[c]);
		return;
	}
	for (var m = 0; m < modals.length; m++) {
		var modal = modals[m];
		enhanceStatusModal(modal);
		upgradeModalHeader(modal);
		var hasCode = !!(modal.querySelector('h5 + textarea[name], textarea[name^="/etc/"]')), tbl = modal.querySelector('.table');
		var wideTbl = tbl && tbl.querySelectorAll('.tr.table-titles > .th, thead th').length >= 4;
		var hasQr = !hasCode && !wideTbl && enhanceQrModal(modal);
		var hasDanger = !modal.classList.contains('cbi-modal') && !modal.classList.contains('alert-message') && !!modal.querySelector('.btn.danger, .cbi-button-negative');
		var mode = hasCode ? 'code' : (wideTbl ? 'wide' : (hasQr ? 'qr' : (hasDanger ? 'danger' : '')));
		if (mode) sa(modal, 'data-au-modal', mode);
		else modal.removeAttribute('data-au-modal');
		if (hasCode) {
			var tas = modal.querySelectorAll('textarea[name]');
			for (var t = 0; t < tas.length; t++) { sa(tas[t], 'wrap', 'off'); sa(tas[t], 'spellcheck', 'false'); }
		}
		syncZones(modal);
		var statCards = modal.querySelectorAll('.ifacebadge.large');
		for (var s = 0; s < statCards.length; s++) upgradeModalStatusCard(statCards[s], modal);
		upgradeLegacyIcons(modal);
		var mTds = modal.querySelectorAll('.table .td, .table td');
		for (var mt = 0; mt < mTds.length; mt++) applyRssi(mTds[mt]);
	}
}
function fixTablePlaceholders(root) {
	var tds = (root || document).querySelectorAll('table.table tr.placeholder > td:only-child');
	for (var i = 0; i < tds.length; i++) {
		var td = tds[i];
		if (td.hasAttribute('colspan')) continue;
		var tbl = td.closest('table');
		var hdr = tbl && tbl.querySelector('tr.table-titles, tr.cbi-section-table-titles, thead tr');
		var cols = hdr ? hdr.children.length : 0;
		if (cols > 1) td.colSpan = cols;
	}
}
var PAGE_ICO = {
	zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
	shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
	filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
	gauge: '<path d="M12 14l4-4M3.3 19a10 10 0 1 1 17.4 0"/>',
	sliders: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
	routes: '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h5a4 4 0 0 1 4 4v5M6 9v6a4 4 0 0 0 4 4h5"/>',
	lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'
};
var FLASH_ICONS = {
	backup: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
	restore: '<path d="M1 4v6h6M3.5 15a9 9 0 1 0 2.1-9.4L1 10"/>',
	mtd: '',
	firmware: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
	other: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01"/>'
};
var PAGE_ROW_SEL = '.tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder)';
function pgTx(el) { return el ? (el.textContent || '').trim() : ''; }
function isZhDoc() {
	var l = (document.documentElement.getAttribute('lang') || '').trim();
	return l ? /^zh(?:$|[-_])/i.test(l) : /[\u4e00-\u9fff]/.test(document.body.textContent || '');
}
function pgMkBtn(cls, txt) { var b = mk('button', cls, txt); b.type = 'button'; return b; }
function pgMkIco(cls, sz, sw, body) {
	var el = mk('span', cls);
	el.setAttribute('aria-hidden', 'true');
	el.innerHTML = modalSvg(sz, body, sw);
	return el;
}
function attachHeadIcon(el, body) {
	if (!el || el.querySelector('.au-sec-ico, .au-flash-ico')) return;
	el.classList.add('au-sec-head-ico');
	el.insertBefore(pgMkIco('au-sec-ico', 16, 1.9, body), el.firstChild);
}
function mkAddProxy(realAdd, cls, lbl) {
	var proxy = pgMkBtn('cbi-button cbi-button-add ' + cls, lbl.indexOf('+') === 0 ? lbl : ('+ ' + lbl));
	proxy.disabled = !!realAdd.disabled;
	proxy.addEventListener('click', function () { if (!realAdd.disabled) realAdd.click(); });
	if (typeof MutationObserver === 'function')
		new MutationObserver(function () { proxy.disabled = !!realAdd.disabled; }).observe(realAdd, { attributes: true, attributeFilter: [ 'disabled' ] });
	return proxy;
}
function elevateSectionAdd(sec) {
	if (!sec) return;
	var addBox = sec.querySelector(':scope > .cbi-section-create');
	var realAdd = addBox ? addBox.querySelector('.cbi-button-add, button') : null;
	var existingBar = sec.querySelector(':scope > .au-sec-head-bar');
	if (existingBar) {
		var existProxy = existingBar.querySelector('.au-dhcp-add-btn');
		if (existProxy && realAdd) existProxy.disabled = !!realAdd.disabled;
		return;
	}
	var h3 = sec.querySelector(':scope > h3');
	if (!h3 || !realAdd || addBox.querySelector('input[type="text"]')) return;
	var bar = mk('div', 'au-sec-head-bar');
	h3.parentNode.insertBefore(bar, h3);
	bar.appendChild(h3);
	bar.appendChild(mkAddProxy(realAdd, 'au-dhcp-add-btn', pgTx(realAdd) || (realAdd.value || '').trim() || (isZhDoc() ? '添加' : 'Add')));
	addBox.classList.add('au-add-elevated');
}
function elevateAll(scope) {
	var secs = scope.querySelectorAll('.cbi-section');
	for (var i = 0; i < secs.length; i++) elevateSectionAdd(secs[i]);
}
function attachTableSearch(tbl, placeholder, minRows) {
	if (!tbl || !tbl.parentNode) return;
	var rows = tbl.querySelectorAll(PAGE_ROW_SEL);
	if (rows.length < (minRows || 6)) return;
	var apply = function (inpEl, cntEl) {
		var cur = tbl.querySelectorAll(PAGE_ROW_SEL), q = inpEl ? (inpEl.value || '').trim().toLowerCase() : '', shown = 0;
		for (var i = 0; i < cur.length; i++) {
			var hit = !q || (cur[i].textContent || '').toLowerCase().indexOf(q) !== -1;
			cur[i].classList.toggle('au-row-hidden', !hit);
			if (hit) shown++;
		}
		if (cntEl) cntEl.textContent = q ? (shown + ' / ' + cur.length) : String(cur.length);
	};
	var existing = tbl.previousElementSibling;
	if (existing && existing.classList.contains('au-tbl-search')) {
		apply(existing.querySelector('.au-tbl-search-inp'), existing.querySelector('.au-tbl-search-cnt'));
		return;
	}
	var bar = mk('div', 'au-tbl-search'), inp = mk('input', 'cbi-input-text au-tbl-search-inp'), cnt = mk('span', 'au-tbl-search-cnt', String(rows.length));
	inp.type = 'search'; inp.placeholder = placeholder;
	bar.appendChild(inp); bar.appendChild(cnt);
	tbl.parentNode.insertBefore(bar, tbl);
	inp.addEventListener('input', function () { apply(inp, cnt); });
}
function foldMultiInstanceCreate(sec, isZh) {
	if (!sec) return;
	var createBar = sec.querySelector(':scope > .cbi-section-create:not(.cbi-tblsection-create)');
	if (!createBar || !createBar.querySelector('.cbi-section-create-name') || createBar.querySelector('.au-create-toggle')) return;
	createBar.classList.add('au-create-folded');
	var origBtn = createBar.querySelector('.cbi-button-add, button');
	var tog = pgMkBtn('au-create-toggle', '+ ' + (pgTx(origBtn) || (isZh ? '添加服务器实例' : 'Add server instance')));
	tog.addEventListener('click', function () {
		createBar.classList.add('is-open');
		var inp = createBar.querySelector('input');
		if (inp) inp.focus();
	});
	createBar.insertBefore(tog, createBar.firstChild);
}
function formatDeviceHtml(devName) {
	var safe = String(devName || '').trim();
	var vm = safe.match(/^([a-zA-Z][a-zA-Z0-9_-]*)\.(\d{1,4})$/);
	if (vm)
		return '<span>' + vm[1].replace(/</g, '&lt;') + '</span><span class="au-vlan-tag">VLAN ' + vm[2] + '</span>';
	return '<span>' + safe.replace(/</g, '&lt;') + '</span>';
}
function decorateDeviceBadge(badge) {
	if (!badge || badge.querySelector('.au-vlan-tag')) return;
	var raw = (badge.getAttribute('data-au-dev') || badge.textContent || '').trim();
	var vm = raw.match(/^([a-zA-Z][a-zA-Z0-9_-]*)\.(\d{1,4})$/);
	if (!vm) return;
	for (var c = 0; c < badge.childNodes.length; c++) {
		var n = badge.childNodes[c];
		if (n.nodeType === 3 && n.nodeValue.trim() === raw) {
			n.nodeValue = vm[1];
			var tag = mk('span', 'au-vlan-tag', 'VLAN ' + vm[2]);
			badge.insertBefore(tag, n.nextSibling);
			break;
		}
	}
}
function bindCopyAction(btn, getText, zh) {
	var lbl = btn.textContent;
	btn.addEventListener('click', function () {
		copyTextSafe(typeof getText === 'function' ? getText() : getText).then(function (ok) {
			btn.classList.toggle('au-copied', ok);
			btn.textContent = ok ? (zh ? '已复制' : 'Copied') : (zh ? '复制失败' : 'Copy failed');
			setTimeout(function () { btn.classList.remove('au-copied'); btn.textContent = lbl; }, 1400);
		});
	});
}
function copyTextBrief(btn, text, origHtml) {
	var old = origHtml != null ? origHtml : btn.textContent;
	copyTextSafe(text).then(function (ok) {
		if (ok) {
			btn.classList.add('is-copied');
			btn.textContent = '✓ ' + text;
		} else {
			btn.textContent = '× ' + text;
		}
		setTimeout(function () {
			btn.classList.remove('is-copied');
			btn.textContent = old;
		}, 1200);
	});
}
function makeSvcPill(txt, isOn) {
	var sp = mk('span', 'au-svc-pill', txt);
	sp.setAttribute('data-au-svc', isOn ? 'on' : 'off');
	return sp;
}
function classifyServiceState(text, colorHint) {
	var t = String(text || '').trim();
	var h = String(colorHint || '').trim();
	if (!t) return null;
	if (/(?:未运行|未在运行|未启用|未启动|未生效|已停止|已禁用|已关闭|已停用|\b(?:not\s+(?:running|active|enabled|started|installed)|inactive|deactivated|disabled|stopped|offline|down|dead|failed|unavailable|off)\b)/i.test(t))
		return 'off';
	if (/(?:运行中|正在运行|已启动|已启用|已生效|已开启|\b(?:running|active|enabled|started|online|up|fullcone|bbr|cubic|hybla|reno|vegas|westwood|sfe|hwnat|ppe|offload)\b)/i.test(t))
		return 'on';
	if (/(?:\bred\b|#[d-f][0-7][0-7]|rgb\(\s*(?:1[89]\d|2\d\d)\s*,\s*[0-8]?\d\b)/i.test(h))
		return 'off';
	if (/(?:\bgreen\b|#[0-4][8-9a-f][0-6]|rgb\(\s*[0-8]?\d\s*,\s*(?:1[2-9]\d|2\d\d)\b)/i.test(h))
		return 'on';
	return null;
}
function colorHintOf(el) {
	if (!el) return '';
	var out = (el.getAttribute('color') || '') + ' ' + (el.getAttribute('style') || '');
	var inner = el.querySelectorAll ? el.querySelectorAll('font[color], [style*="color"]') : [];
	for (var i = 0; i < inner.length; i++)
		out += ' ' + (inner[i].getAttribute('color') || '') + ' ' + (inner[i].getAttribute('style') || '');
	return out;
}
function findInlineStatusHost(el, boundary) {
	var cur = el;
	var txt = pgTx(cur);
	while (cur && cur.parentElement && cur.parentElement !== boundary) {
		var p = cur.parentElement;
		if (!/^(EM|B|STRONG|SPAN|FONT)$/.test(p.tagName)) break;
		if (p.querySelector('a, button, input, select, textarea')) break;
		if (p.children.length !== 1 || pgTx(p) !== txt) break;
		cur = p;
	}
	return cur;
}
function syncDarkCls(dark) {
	document.documentElement.classList.toggle('au-dark', !!dark);
	var tc = document.getElementById('au-theme-color');
	if (tc) tc.content = dark ? '#0b0e14' : '#f6f7f9';
}
function observePage(runFn, watchOverlay) {
	if (typeof runFn !== 'function') return;
	runFn(document);
	if (typeof MutationObserver !== 'function') return;
	var pending = false, obs = null, target = document.getElementById('maincontent') || document.body;
	var attach = function () {
		if (!obs) return;
		obs.takeRecords();
		if (target) obs.observe(target, { childList: true, subtree: true, characterData: true });
		if (watchOverlay) {
			var ovl = document.getElementById('modal_overlay');
			if (ovl) obs.observe(ovl, { childList: true, subtree: true, characterData: true });
			if (document.body) obs.observe(document.body, { childList: true, attributes: true, attributeFilter: ['data-page', 'class'] });
		} else if (document.body) {
			obs.observe(document.body, { attributes: true, attributeFilter: ['data-page'] });
		}
	};
	var run = function () {
		pending = false;
		if (obs) obs.disconnect();
		try { runFn(document); } finally { attach(); }
	};
	var schedule = function () { if (!pending) { pending = true; Promise.resolve().then(run); } };
	obs = new MutationObserver(schedule);
	attach();
	if (!watchOverlay) {
		window.addEventListener('aurora:net-ready', schedule);
		window.addEventListener('aurora:wifi-ready', schedule);
	}
}
window.__auroraPage = {
	ICO: PAGE_ICO,
	FLASH_ICONS: FLASH_ICONS,
	ROW_SEL: PAGE_ROW_SEL,
	tx: pgTx,
	sa: sa,
	isZhDoc: isZhDoc,
	svgIcon: modalSvg,
	mkEl: mk,
	mkBtn: pgMkBtn,
	mkIco: pgMkIco,
	attachHeadIcon: attachHeadIcon,
	mkAddProxy: mkAddProxy,
	elevateSectionAdd: elevateSectionAdd,
	elevateAll: elevateAll,
	attachTableSearch: attachTableSearch,
	foldMultiInstanceCreate: foldMultiInstanceCreate,
	formatDeviceHtml: formatDeviceHtml,
	decorateDeviceBadge: decorateDeviceBadge,
	bindCopyAction: bindCopyAction,
	copyTextBrief: copyTextBrief,
	makeSvcPill: makeSvcPill,
	classifyServiceState: classifyServiceState,
	colorHintOf: colorHintOf,
	findInlineStatusHost: findInlineStatusHost,
	observePage: observePage
};
function applySvcPill(target, host) {
	var st = classifyServiceState(pgTx(target), colorHintOf(target));
	if (!st) return '';
	target.classList.add('au-svc-pill');
	sa(target, 'data-au-svc', st);
	if (host) { host.classList.add('au-svc-card'); sa(host, 'data-au-svc', st); }
	return st;
}
function enhanceGenericPageStatus(root) {
	var scope = (root || document).querySelector('#view .sb-scene.active') || root || document;
	var upMap = scope.querySelector('#cbi-upload'), dlMap = scope.querySelector('#cbi-download');
	if (upMap && dlMap) {
		attachHeadIcon(upMap.querySelector('h2'), FLASH_ICONS.firmware);
		attachHeadIcon(dlMap.querySelector('h2'), FLASH_ICONS.backup);
		attachHeadIcon(scope.querySelector('#cbi-filelist h2'), PAGE_ICO.sliders);
	}
	syncZones(scope);
	var secs = scope.querySelectorAll('.cbi-section');
	for (var i = 0; i < secs.length; i++) {
		var s = secs[i];
		if (s.closest('.au-ui-kit') || s.querySelector('input, select, textarea, button, .table, ul.cbi-tabmenu, h3, canvas, svg')) continue;
		var existingPill = s.querySelector('.au-svc-pill');
		if (existingPill) {
			var liveSt = classifyServiceState(existingPill.textContent, colorHintOf(existingPill));
			if (liveSt) sa(existingPill, 'data-au-svc', liveSt);
			s.classList.add('au-svc-card');
			sa(s, 'data-au-svc', existingPill.getAttribute('data-au-svc') || 'off');
			continue;
		}
		var colEl = s.querySelector('font[color], span[style*="color"], b[style*="color"], strong[style*="color"], em > b, b > em');
		var pillTarget = colEl && findInlineStatusHost(colEl, s);
		if (pillTarget && pgTx(pillTarget).length <= 100) applySvcPill(pillTarget, s);
	}
	var existingTdPills = scope.querySelectorAll('.table :is(.td, td) .au-svc-pill');
	for (var ep = 0; ep < existingTdPills.length; ep++) {
		var epSt = classifyServiceState(existingTdPills[ep].textContent, colorHintOf(existingTdPills[ep]));
		if (epSt) sa(existingTdPills[ep], 'data-au-svc', epSt);
	}
	var colCells = scope.querySelectorAll('.table :is(.td, td) font[color], .table :is(.td, td) span[style*="color:green"], .table :is(.td, td) span[style*="color: green"], .table :is(.td, td) span[style*="color:red"], .table :is(.td, td) span[style*="color: red"], .table :is(.td, td) em > b');
	for (var c = 0; c < colCells.length; c++) {
		var td = colCells[c].closest('.td, td');
		if (!td || td.querySelector('.au-svc-pill, input, select, button, .ifacebadge, .zonebadge')) continue;
		var cellTarget = findInlineStatusHost(colCells[c], td);
		if (cellTarget && pgTx(cellTarget).length <= 48) applySvcPill(cellTarget);
	}
	var isZhS = isZhDoc();
	var allTbls = scope.querySelectorAll('.table');
	for (var ti = 0; ti < allTbls.length; ti++) {
		var tb = allTbls[ti];
		if (!tb.querySelector('.au-svc-pill') || tb.querySelector('.tr.table-titles, .tr.cbi-section-table-titles, input, select, textarea, button')) continue;
		var tRows = tb.querySelectorAll(':scope > .tr, :scope > tbody > .tr, :scope > tr, :scope > tbody > tr');
		if (tRows.length < 2 || tRows.length > 6 || ![].every.call(tRows, function (r) { var cs = r.querySelectorAll(':scope > .td, :scope > td'); return cs.length === 2 && cs[1].querySelector('.au-svc-pill'); })) continue;
		tb.classList.add('au-svc-kv-grid');
		for (var tr2 = 0; tr2 < tRows.length; tr2++) {
			var rcs = tRows[tr2].querySelectorAll(':scope > .td, :scope > td');
			var pEl = rcs[1].querySelector('.au-svc-pill'), st = (pEl && pEl.getAttribute('data-au-svc')) || 'off';
			sa(tRows[tr2], 'data-au-svc', st);
			if (pEl && /^[\x20-\x7e]+$/.test(pgTx(pEl))) pEl.classList.add('is-mono');
			var stTxt = st === 'on' ? (isZhS ? '已生效' : 'Active') : (isZhS ? '未启用' : 'Inactive');
			if (!rcs[0].querySelector('.au-kv-ico')) {
				var lt = pgTx(rcs[0]);
				var kvSvg = /转发|分载|加速|offload|fast|flow/i.test(lt) ? PAGE_ICO.zap
					: (/nat|锥|cone|防火墙|firewall/i.test(lt) ? PAGE_ICO.shield
					: (/tcp|拥塞|bbr|cubic|算法|congestion|qos|限速/i.test(lt) ? '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>' : PAGE_ICO.gauge));
				var lbl = mk('span', 'au-kv-lbl');
				while (rcs[0].firstChild) lbl.appendChild(rcs[0].firstChild);
				var bd = mk('span', 'au-kv-tag', stTxt);
				sa(bd, 'data-au-svc', st);
				rcs[0].appendChild(pgMkIco('au-kv-ico', 16, 2, kvSvg));
				rcs[0].appendChild(lbl);
				rcs[0].appendChild(bd);
			} else {
				var curBd = rcs[0].querySelector('.au-kv-tag');
				if (curBd) { sa(curBd, 'data-au-svc', st); if (curBd.textContent !== stTxt) curBd.textContent = stTxt; }
			}
		}
		var pSec = tb.closest('.cbi-section');
		if (pSec && !pSec.querySelector('h3, .cbi-value, ul.cbi-tabmenu, button, input, select')) {
			pSec.classList.add('au-svc-kv-sec');
			var nx = pSec.nextElementSibling;
			while (nx && nx.getAttribute('data-au-hidden-sec') === '1') nx = nx.nextElementSibling;
			if (nx && nx.classList.contains('cbi-section') && !nx.querySelector('.table, ul.cbi-tabmenu, textarea, .cbi-dynlist')) {
				var vals = nx.querySelectorAll('.cbi-section-node > .cbi-value:not(.hidden)');
				if (vals.length >= 2 && vals.length <= 6)
					nx.classList.add('au-svc-cfg-deck');
			}
		}
	}
	var mapPs = scope.querySelectorAll('.cbi-map > p');
	for (var mp = 0; mp < mapPs.length; mp++) {
		var pEl2 = mapPs[mp], pPill = pEl2.querySelector(':scope > .au-svc-pill');
		if (pPill) {
			var pSt1 = classifyServiceState(pPill.textContent, '') || 'off';
			sa(pPill, 'data-au-svc', pSt1);
			sa(pEl2, 'data-au-svc', pSt1);
			continue;
		}
		if (pEl2.querySelector('input, select, textarea, button, a, table, .table')) continue;
		var pt = pgTx(pEl2);
		if (!pt || pt.length > 64) continue;
		var pSt = classifyServiceState(pt, colorHintOf(pEl2));
		if (!pSt) continue;
		pEl2.classList.add('au-svc-card');
		sa(pEl2, 'data-au-svc', pSt);
		pEl2.textContent = '';
		pEl2.appendChild(makeSvcPill(pt, pSt === 'on'));
	}
}
function markHiddenSections(root) {
	var secs = (root || document).querySelectorAll('.cbi-section');
	for (var i = 0; i < secs.length; i++) {
		var s = secs[i];
		var isHidOnly = !!s.querySelector('[data-widget="CBI.HiddenValue"], input[type="hidden"]') &&
			!s.querySelector('.cbi-value:not([data-widget="CBI.HiddenValue"]):not(.hidden), .table, h3, legend, button, select, textarea, a, input:not([type="hidden"]), ul.cbi-tabmenu') &&
			!(s.textContent || '').trim();
		if (isHidOnly) {
			if (s.getAttribute('data-au-hidden-sec') !== '1') s.setAttribute('data-au-hidden-sec', '1');
		} else if (s.hasAttribute('data-au-hidden-sec')) {
			s.removeAttribute('data-au-hidden-sec');
		}
	}
}
function runPageEnhancements(root) {
	var mc = document.getElementById('maincontent') || root || document;
	enhanceThermalChips();
	upgradeDescriptions(root);
	markToggleRows(root);
	markHiddenSections(root);
	fixTablePlaceholders(root);
	enhanceGenericPageStatus(root);
	enhanceModals();
	upgradeLegacyIcons(mc);
	var rssiEls = mc.querySelectorAll('#wifi_assoclist_table .td, [data-au-sec="wireless"] .table .td, [data-page="admin-status-channel_analysis"] .table .td, [data-signal], [data-au-rssi]:not(.au-rssi-bars)');
	for (var r = 0; r < rssiEls.length; r++) applyRssi(rssiEls[r]);
	normalizeByteUnits(mc);
	var ovl = document.getElementById('modal_overlay');
	if (ovl && document.body && document.body.classList.contains('modal-overlay-active')) normalizeByteUnits(ovl);
	syncActiveTipPortal();
}
return baseclass.extend({
	__init__: function () {
		this._themeMenuOpen = false;
		this.bindThemePicker();
		this.bindSystemSchemeSync();
		this.bindTopbarPrehydrationLifecycle();
		this.bindGlobalHelpDismiss();
		this.bindBackToTop();
		this.observeAutoHelp();
	},
	bindTopbarPrehydrationLifecycle: function () {
		if (this._auTopbarLifeBound)
			return;
		this._auTopbarLifeBound = true;
		var self = this;
		var fallbackTimer = 0;
		var shortcutTimer = 0;
		var clearFallback = function () {
			if (fallbackTimer) {
				clearTimeout(fallbackTimer);
				fallbackTimer = 0;
			}
		};
		var realNow = hasRealPollIndicator();
		if (realNow) {
			removePollGhosts();
			if (realNow.getAttribute('data-style') !== 'inactive')
				writePollPageState(pageId(), true);
		}
		document.addEventListener('poll-start', function () {
			clearFallback();
			removePollGhosts();
			writePollPageState(pageId(), true);
		});
		document.addEventListener('poll-stop', function () {
			clearFallback();
			removePollGhosts();
		});
		var scheduleHeal = function () {
			if (!hasRealPollIndicator() && document.querySelector('[data-au-poll-ghost]') && !fallbackTimer) {
				fallbackTimer = setTimeout(function () {
					fallbackTimer = 0;
					if (!hasRealPollIndicator() && removePollGhosts() > 0)
						writePollPageState(pageId(), false);
				}, 1200);
			}
			if (document.querySelector('.au-topbar-shortcut[data-au-prehydrated="1"]') && !shortcutTimer) {
				shortcutTimer = setTimeout(function () {
					shortcutTimer = 0;
					pruneStalePrehydratedShortcuts();
				}, 2500);
			}
		};
		this._auSchedulePrehydrationHeal = scheduleHeal;
		if (typeof L !== 'undefined' && L && L.loaded)
			scheduleHeal();
		else
			document.addEventListener('luci-loaded', scheduleHeal, { once: true });
	},
	applyThemeMode: function (mode, persist) {
		if (!isValidMode(mode)) return;
		document.documentElement.setAttribute('data-aurora-mode', mode);
		syncDarkCls(resolveDark(mode));
		this.syncThemeMenuState(mode);
		try { sessionStorage.setItem('aurora.mode', mode); } catch (e) {}
		if (persist && callUciGet && callUciSet && callUciCommit) {
			callUciGet('aurora', 'global').then(function (values) {
				var ks = values && typeof values === 'object' ? Object.keys(values) : [];
				return callUciSet('aurora', ks.length ? ks[0] : 'main', { mode: mode }).then(function () { return callUciCommit('aurora'); });
			}).then(function () { try { sessionStorage.removeItem('aurora.mode'); } catch (e) {} }).catch(function () {});
		}
	},
	syncThemeMenuState: function (mode) {
		var opts = document.querySelectorAll('#au-theme-menu .au-theme-opt');
		for (var i = 0; i < opts.length; i++) {
			var active = opts[i].getAttribute('data-mode') === mode;
			opts[i].classList.toggle('active', active);
			sa(opts[i], 'aria-checked', active ? 'true' : 'false');
		}
	},
	setThemeMenuOpen: function (open) {
		var menu = document.getElementById('au-theme-menu'), btn = document.getElementById('au-theme-toggle');
		if (!menu || !btn) return;
		this._themeMenuOpen = !!open;
		menu.hidden = !this._themeMenuOpen;
		sa(btn, 'aria-expanded', this._themeMenuOpen ? 'true' : 'false');
	},
	bindThemePicker: function () {
		var self = this;
		var picker = document.getElementById('au-theme-picker');
		var btn = document.getElementById('au-theme-toggle');
		var menu = document.getElementById('au-theme-menu');
		if (!btn)
			return;
		var curMode = document.documentElement.getAttribute('data-aurora-mode') || 'auto';
		this.syncThemeMenuState(isValidMode(curMode) ? curMode : 'auto');
		if (!menu || !picker) {
			btn.addEventListener('click', function () {
				var next = document.documentElement.classList.contains('au-dark') ? 'light' : 'dark';
				self.applyThemeMode(next, true);
			});
			return;
		}
		btn.addEventListener('click', function (ev) {
			ev.stopPropagation();
			self.setThemeMenuOpen(!self._themeMenuOpen);
		});
		var opts = menu.querySelectorAll('.au-theme-opt');
		for (var i = 0; i < opts.length; i++) {
			opts[i].addEventListener('click', function (ev) {
				var m = ev.currentTarget.getAttribute('data-mode');
				self.setThemeMenuOpen(false);
				self.applyThemeMode(m, true);
			});
		}
		document.addEventListener('click', function (ev) { if (self._themeMenuOpen && !picker.contains(ev.target)) self.setThemeMenuOpen(false); });
		document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && self._themeMenuOpen) { self.setThemeMenuOpen(false); btn.focus(); } });
	},
	bindSystemSchemeSync: function () {
		var mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
		if (!mq) return;
		var sync = function (ev) { if (document.documentElement.getAttribute('data-aurora-mode') === 'auto') syncDarkCls(ev.matches); };
		if (mq.addEventListener) mq.addEventListener('change', sync);
		else if (mq.addListener) mq.addListener(sync);
	},
	bindGlobalHelpDismiss: function () {
		document.documentElement.classList.add('au-tip-ready');
		var on = function (t, fn, o) { document.addEventListener(t, fn, o); };
		on('pointerdown', function (ev) { lastPointerTouch = ev.pointerType === 'touch' || ev.pointerType === 'pen'; }, { passive: true, capture: true });
		var tipIn = function (ev) {
			if (ev.type === 'mouseover' && (lastPointerTouch || tipPinned)) return;
			var w = ev.target && ev.target.closest && ev.target.closest('.cbi-tooltip-container');
			if (w && w !== activeTipWrap) showTipPortal(w, false);
		}, tipOut = function (ev) {
			if (activeTipWrap && !tipPinned && (!ev.relatedTarget || !activeTipWrap.contains(ev.relatedTarget))) hideTipPortal();
		};
		on('mouseover', tipIn); on('focusin', tipIn);
		on('mouseout', tipOut); on('focusout', tipOut);
		on('click', function (ev) {
			if (!ev.target || !ev.target.closest('.au-help, .au-help-pop')) closeAllHelp(null);
			var tw = ev.target && ev.target.closest && ev.target.closest('.cbi-tooltip-container');
			if (tw && lastPointerTouch && !ev.target.closest('a, button, input, select, textarea')) {
				if (tipPinned && activeTipWrap === tw) hideTipPortal(); else showTipPortal(tw, true);
			} else if (!tw) hideTipPortal();
		});
		on('keydown', function (ev) { if (ev.key === 'Escape') { closeAllHelp(null); hideTipPortal(); } });
		var onMove = function () { syncAllHelpPositions(); hideTipPortal(); };
		window.addEventListener('scroll', onMove, { passive: true, capture: true });
		window.addEventListener('resize', onMove, { passive: true });
	},
	bindBackToTop: function () {
		var btn = document.getElementById('au-back-top');
		if (!btn)
			return;
		var ticking = false;
		var update = function () {
			ticking = false;
			var show = (window.scrollY || document.documentElement.scrollTop || 0) > 360;
			btn.classList.toggle('visible', show);
			if (!show)
				return;
			var offset = 20;
			var actions = document.querySelector('.cbi-page-actions');
			if (actions) {
				var r = actions.getBoundingClientRect();
				var vh = window.innerHeight || document.documentElement.clientHeight || 800;
				if (r.height > 0 && r.bottom > 0 && r.top < vh)
					offset = Math.max(offset, Math.ceil(vh - r.top) + 12);
			}
			btn.style.bottom = offset + 'px';
		};
		var onMove = function () {
			if (!ticking) {
				ticking = true;
				requestAnimationFrame(update);
			}
		};
		window.addEventListener('scroll', onMove, { passive: true });
		window.addEventListener('resize', onMove, { passive: true });
		btn.addEventListener('click', function () {
			window.scrollTo({ top: 0, behavior: 'smooth' });
		});
		update();
	},
	observeAutoHelp: function () { observePage(runPageEnhancements, true); }
});
