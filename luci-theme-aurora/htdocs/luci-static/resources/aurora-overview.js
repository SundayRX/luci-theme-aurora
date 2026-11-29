'use strict';
'require baseclass';
/* Aurora Overview — Copyright (C) 2026 SundayRX — Apache-2.0 */
var SECTION_ICONS = [
	{ re: /system|系统/i, key: 'system', svg: '<g fill="currentColor" stroke="none"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></g>' },
	{ re: /memory|内存/i, key: 'memory', svg: '<path d="M3.5 4.5h17a1 1 0 0 1 1 1v6.3h-1.8V15h1.8v3.5a1 1 0 0 1-1 1h-2.3V17H5.8v2.5H3.5a1 1 0 0 1-1-1V15h1.8v-3.2H2.5V5.5a1 1 0 0 1 1-1zM6.6 7.8v3.2m3.6-3.2v3.2m3.6-3.2v3.2m3.6-3.2v3.2M8.4 17v2.5m3.6-2.5v2.5m3.6-2.5v2.5"/>' },
	{ re: /storage|disk|mount|存储|磁盘|挂载/i, key: 'storage', svg: '<rect x="2" y="12.5" width="20" height="8" rx="2"/><path d="M5.4 4.6 2 12.5h20l-3.4-7.9A2 2 0 0 0 16.8 3.5H7.2a2 2 0 0 0-1.8 1.1zM6 16.5h.01M10 16.5h.01"/>' },
	{ re: /upnp|pcp|nat|port\s*forward|端口映射|转发/i, key: 'upnp', svg: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4m0-11-6.8 4"/>' },
	{ re: /(?:^|[^a-z0-9])(?:x?g?s?-?pon|epon|bosa|optical|q?sfp|fiber)\b|光口|光纤|光模块/i, key: 'optical', ni: 'optical', svg: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M9.5 6V4h5v2"/><circle cx="12" cy="13" r="4"/><path d="M12 13h.01"/>' },
	{ re: /port|switch|端口|网口|交换机/i, key: 'ports', ni: 'lan' },
	{ re: /wireless|wifi|wi-fi|station|无线|关联/i, key: 'wireless', ni: 'wifi' },
	{ re: /dhcp|lease|client|host|租约|客户端|终端/i, key: 'dhcp', svg: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/>' },
	{ re: /ddns|dns|动态\s*dns|域名/i, key: 'ddns', svg: '<circle cx="9.5" cy="14.5" r="6.5"/><path d="M3 14.5h13M9.5 8a10 10 0 0 1 2.6 6.5A10 10 0 0 1 9.5 21a10 10 0 0 1-2.6-6.5A10 10 0 0 1 9.5 8zm6-2.5a5 5 0 0 1 3 3m-1.8-6a8.5 8.5 0 0 1 4.8 4.8"/>' },
	{ re: /network|interface|wan|dsl|网络|接口/i, key: 'network', ni: 'wan' }
];
function matchSectionMeta(headingText) {
	for (var i = 0; i < SECTION_ICONS.length; i++) {
		if (SECTION_ICONS[i].re.test(headingText))
			return SECTION_ICONS[i];
	}
	return { key: 'other', ni: 'other' };
}
function parsePct(str) {
	if (!str) return null;
	var m = String(str).match(/(\d+(?:\.\d+)?)\s*%/);
	return m ? Math.max(0, Math.min(100, parseFloat(m[1]))) : null;
}
function classifyTemp(str) {
	if (!str) return 'ok';
	var m = String(str).match(/(-?\d+(?:\.\d+)?)\s*°?\s*C/i);
	if (!m) return 'ok';
	var t = parseFloat(m[1]);
	if (isNaN(t)) return 'ok';
	if (t >= 75) return 'hot';
	if (t >= 60) return 'warm';
	if (t < 45) return 'cold';
	return 'ok';
}
function classifyOptTemp(t) {
	return t >= 70 ? 'hot' : ((t < 0 || t >= 60) ? 'warm' : (t < 35 ? 'cold' : 'ok'));
}
var UNLABELED_CPU_EXCL_RE = /CPU|Wi-?Fi|2\.?4\s*G|5\s*G|PON|SFP|光模块|光口/i;
function parseCpuVal(rt) {
	if (!rt) return NaN;
	var m = rt.match(/CPU\s*[:：]?\s*(-?\d+(?:\.\d+)?)\s*°?\s*C/i) || (!UNLABELED_CPU_EXCL_RE.test(rt) ? rt.match(/(-?\d+(?:\.\d+)?)\s*°\s*C/i) : null);
	return m ? parseFloat(m[1]) : NaN;
}
function tempBadgeTone(level) {
	if (level === 'hot') return 'err';
	if (level === 'warm') return 'warn';
	if (level === 'cold') return 'info';
	return 'ok';
}
var wifiSyncSeq = 0;
var liveIfBandMap = {};
var liveIfBandKey = '';
var liveUpstreams = null;
var liveUpstreamsKey = '';
var liveUpstreamsBusy = false;
var liveUpstreamsTs = 0;
var ROW_SEL = '.tr:not(.table-titles):not(.placeholder)';
var CELL_SEL = ':scope > .td, :scope > td';
function readLiveOverviewUpstreams() {
	if (liveUpstreamsBusy || (liveUpstreams && Date.now() - liveUpstreamsTs < 4500)) return;
	if (!window.L || typeof window.L.require !== 'function') return;
	liveUpstreamsBusy = true;
	try {
		var done = function () { liveUpstreamsBusy = false; liveUpstreamsTs = Date.now(); };
		Promise.all([
			Promise.resolve(window.L.require('network')),
			Promise.resolve(window.L.require('firewall')).catch(function () { return null; })
		]).then(function (mods) {
			var net = mods[0], fw = mods[1];
			if (!net || typeof net.getWANNetworks !== 'function') return null;
			var p4 = Promise.resolve(net.getWANNetworks()).catch(function () { return []; });
			var p6 = (typeof net.getWAN6Networks === 'function')
				? Promise.resolve(net.getWAN6Networks()).catch(function () { return []; })
				: Promise.resolve([]);
			var pz = (fw && typeof fw.getZones === 'function')
				? Promise.resolve(fw.getZones()).catch(function () { return []; })
				: Promise.resolve([]);
			return Promise.all([p4, p6, pz]).then(function (res) {
				var callFn = function (o, m, a) { return (o && typeof o[m] === 'function') ? o[m](a) : ''; };
				var mapNets = function (list) {
					return (Array.isArray(list) ? list : []).map(function (n) {
						if (!n) return null;
						var dev = callFn(n, 'getL3Device') || callFn(n, 'getDevice') || null;
						var rawCfgDev = String(callFn(n, 'get', 'device') || callFn(n, 'get', 'ifname') || '');
						var ip4 = callFn(n, 'getIPAddrs'), ip6 = callFn(n, 'getIP6Addrs');
						return {
							name: String(callFn(n, 'getName') || ''),
							proto: String(callFn(n, 'getProtocol') || ''),
							l3: String(callFn(dev, 'getName') || ''),
							l3Type: String(callFn(dev, 'getType') || ''),
							isDyn: !!callFn(n, 'isDynamic') || /^@/.test(rawCfgDev),
							ips: (Array.isArray(ip4) ? ip4 : []).concat(Array.isArray(ip6) ? ip6 : [])
						};
					}).filter(Boolean);
				};
				var wan4 = mapNets(res[0]), wan6 = mapNets(res[1]), zonesByNet = {};
				if (Array.isArray(res[2])) {
					for (var zi = 0; zi < res[2].length; zi++) {
						var z = res[2][zi];
						if (!z || typeof z.getName !== 'function' || typeof z.getNetworks !== 'function') continue;
						var zn = String(z.getName() || ''), znets = z.getNetworks() || [];
						for (var zj = 0; zj < znets.length; zj++) zonesByNet[String(znets[zj] || '').toLowerCase()] = zn;
					}
				}
				var key = JSON.stringify({ w4: wan4, w6: wan6, zb: zonesByNet });
				liveUpstreams = { wan4: wan4, wan6: wan6, zonesByNet: zonesByNet };
				if (key !== liveUpstreamsKey) { liveUpstreamsKey = key; polishOverview(); }
			});
		}).catch(function () { return null; }).then(done);
	} catch (e) { liveUpstreamsBusy = false; liveUpstreamsTs = Date.now(); }
}
function detectBandsFromDom(sec) {
	if (!sec) return null;
	var boxes = sec.querySelectorAll('.ifacebox');
	if (!boxes.length) return null;
	var b2 = false, b5 = false, api = window.__auroraNet;
	for (var i = 0; i < boxes.length; i++) {
		var h = boxes[i].querySelector('.ifacebox-head');
		if (!h || !h.classList.contains('active')) continue;
		var txt = boxes[i].textContent || '', nm = (txt.match(/\b(ra[xi]?\d+|phy\d+|radio\d+)\b/i) || [])[1] || '';
		var bm = api && api.classifyBand ? api.classifyBand({ i18n: txt, name: nm }) : null;
		var bk = bm ? bm.key : (/2\.4\s*ghz|\b2\.4g\b/i.test(txt) ? '2g' : (/5\s*ghz|\b5g\b/i.test(txt) ? '5g' : ''));
		if (bk === '2g') b2 = true;
		else if (bk === '5g') b5 = true;
	}
	return (b2 && b5) ? '2g,5g' : (b2 ? '2g' : (b5 ? '5g' : ''));
}
function readLiveWifiBands() {
	if (!window.L || typeof window.L.require !== 'function') return null;
	try {
		return Promise.resolve(window.L.require('network')).then(function (net) {
			if (!net || typeof net.getWifiDevices !== 'function') return null;
			return Promise.resolve(net.getWifiDevices()).then(function (devs) {
				if (!Array.isArray(devs)) return null;
				return Promise.all(devs.map(function (dev) {
					var p = (dev && typeof dev.getWifiNetworks === 'function') ? dev.getWifiNetworks() : [];
					return Promise.resolve(p).then(function (nets) { return { d: dev, n: Array.isArray(nets) ? nets : [] }; }, function () { return { d: dev, n: [] }; });
				})).then(function (rows) {
					var b2 = false, b5 = false, ifMap = {}, mapKey = '', api = window.__auroraNet;
					for (var i = 0; i < rows.length; i++) {
						var d = rows[i].d, nets = rows[i].n;
						if (!d || (typeof d.isUp === 'function' && !d.isUp()) || (typeof d.isDisabled === 'function' && d.isDisabled())) continue;
						var gd = function (k) { return (typeof d.get === 'function' && d.get(k)) || (typeof d.ubus === 'function' && d.ubus('dev', 'config', k)) || ''; };
						for (var j = 0; j < nets.length; j++) {
							var wn = nets[j];
							if (!wn || (typeof wn.isDisabled === 'function' && wn.isDisabled()) || (typeof wn.isUp === 'function' && !wn.isUp())) continue;
							var ifn = typeof wn.getIfname === 'function' ? wn.getIfname() : '';
							var chVal = gd('channel') || (typeof wn.getChannel === 'function' ? wn.getChannel() : '');
							var freqVal = typeof wn.getFrequency === 'function' ? wn.getFrequency() : '';
							var band, shortTag;
							if (api && api.classifyBand) {
								var bm = api.classifyBand({
									band: gd('band'), hwmode: gd('hwmode'), htmode: gd('htmode'),
									channel: chVal, freq: freqVal, name: ifn
								});
								band = bm && bm.key;
								shortTag = bm && bm.short;
							} else {
								band = /6g/i.test(gd('band')) ? '6g' : (/5g|^a$/i.test(gd('band')) || parseInt(chVal, 10) > 14 ? '5g' : '2g');
								shortTag = { '6g': '6G', '5g': '5G', '2g': '2.4G' }[band] || '';
							}
							if (band === '2g') b2 = true;
							else if (band === '5g') b5 = true;
							if (ifn && shortTag) {
								ifMap[String(ifn).toLowerCase()] = shortTag;
								mapKey += ifn + '=' + shortTag + ';';
							}
						}
					}
					if (mapKey !== liveIfBandKey) {
						liveIfBandKey = mapKey;
						liveIfBandMap = ifMap;
						polishOverview();
					}
					return (b2 && b5) ? '2g,5g' : (b2 ? '2g' : (b5 ? '5g' : ''));
				});
			});
		}).catch(function () { return null; });
	} catch (e) { return null; }
}
function commitSysTemps(tb, rt, liveBands) {
	if (!tb || !window.__auroraSysTemp) return;
	var ch = tb.closest('.au-sys-chip');
	var ba = liveBands !== null ? liveBands : (ch && ch.hasAttribute('data-au-wifi-bands') ? ch.getAttribute('data-au-wifi-bands') : null);
	var hasWifiField = !!(rt && /wi-?fi|2\.?4\s*g|5\s*G/i.test(rt));
	var list = [];
	if (rt) {
		var pick = function (re) { var m = rt.match(re); return m ? parseFloat(m[1]) : NaN; };
		var cN = parseCpuVal(rt);
		var oM = rt.match(/\b(PON|SFP)\s*[:：]?\s*(-?\d+(?:\.\d+)?)\s*°?\s*C/i) || rt.match(/()(?:光模块|光口)\s*[:：]?\s*(-?\d+(?:\.\d+)?)\s*°?\s*C/i);
		var oKey = oM ? (oM[1] ? oM[1].toUpperCase() : 'PON') : '', oN = oM ? parseFloat(oM[2]) : NaN;
		var a2 = ba !== null ? ba.indexOf('2g') >= 0 : /2\.4\s*G/i.test(rt);
		var a5 = ba !== null ? ba.indexOf('5g') >= 0 : /5\s*G|Wi-?Fi/i.test(rt);
		var t2 = pick(/2\.?4\s*G(?:Hz)?\s*[:：]?\s*(-?\d+(?:\.\d+)?)\s*°?\s*C/i);
		var t5 = pick(/5\s*G(?:Hz)?\s*[:：]?\s*(-?\d+(?:\.\d+)?)\s*°?\s*C/i);
		if (isNaN(t2) && isNaN(t5)) {
			var wm = rt.match(/Wi-?Fi\s*[:：]?\s*(-?\d+(?:\.\d+)?)\s*°?\s*C(?:\s*[/,·\s]+\s*(-?\d+(?:\.\d+)?)\s*°?\s*C)?/i);
			if (wm) {
				var v1 = parseFloat(wm[1]), v2 = wm[2] ? parseFloat(wm[2]) : NaN;
				if (!isNaN(v2)) { t2 = v1; t5 = v2; } else if (a5 && !a2) t5 = v1; else if (a2 && !a5) t2 = v1;
			}
		}
		var mk = function (s, k, lbl, n, lvlFn) {
			if (isNaN(n)) return;
			var f = n.toFixed(1).replace(/\.0$/, '') + '°C';
			list.push({ s: s, k: k, v: Math.round(n) + '°', l: lvlFn ? lvlFn(n) : classifyTemp(f), t: lbl + ': ' + f });
		};
		mk('cpu', 'CPU', _('CPU Temperature'), cN);
		mk('pon', oKey, _('Optical Module Temperature'), oN, classifyOptTemp);
		if (a2) mk('2g', '2.4G', _('Wi-Fi 2.4G Temperature'), t2);
		if (a5) mk('5g', '5G', _('Wi-Fi 5G Temperature'), t5);
	}
	var opts = { replaceWifi: hasWifiField };
	if (liveBands !== null) opts.bands = liveBands;
	var saved = window.__auroraSysTemp(tb, list, opts);
	try {
		if (saved.length) sessionStorage.setItem('aurora.sys.temps', JSON.stringify(saved));
		else sessionStorage.removeItem('aurora.sys.temps');
	} catch (e) {}
}
function resolveNetIdentity(rawText) {
	return (window.__auroraNet && window.__auroraNet.resolve)
		? window.__auroraNet.resolve(rawText)
		: { tone: 'emerald', tag: 'LAN' };
}
function syncHost(host, id) { return (window.__auroraNet && window.__auroraNet.syncHost) ? window.__auroraNet.syncHost(host, id) : null; }
function sa(el, k, v) { if (el && el.getAttribute(k) !== v) el.setAttribute(k, v); }
function extractKV(sec) {
	var rows = [];
	if (!sec) return rows;
	var trs = sec.querySelectorAll('.tr, tr');
	for (var i = 0; i < trs.length; i++) {
		var tds = trs[i].querySelectorAll(':scope > .td, :scope > td');
		if (tds.length < 2) continue;
		var label = (tds[0].textContent || '').trim();
		var pb = tds[1].querySelector('.cbi-progressbar');
		var val = pb ? (pb.getAttribute('title') || '').trim() : (tds[1].textContent || '').trim();
		if (label)
			rows.push({ label: label, value: val, pb: pb, el: trs[i] });
	}
	return rows;
}
function findRow(rows, re) {
	for (var i = 0; i < rows.length; i++) {
		if (re.test(rows[i].label))
			return rows[i];
	}
	return null;
}
function mk(tag, cls, txt) {
	var el = document.createElement(tag);
	if (cls) el.className = cls;
	if (txt != null) el.textContent = txt;
	return el;
}
function makeKpiCard(opts) {
	var pct = typeof opts.percent === 'number' && !isNaN(opts.percent) ? Math.max(0, Math.min(100, Math.round(opts.percent))) : null;
	var card = mk('div', 'au-bento-card'), top = mk('div', 'au-bento-top'), valRow = mk('div', 'au-bento-val-row');
	top.appendChild(mk('span', 'au-bento-label', opts.label || ''));
	if (opts.badge) {
		var bdg = mk('span', 'au-bento-badge tone-' + (opts.badgeTone || 'neutral'), opts.badge);
		if (opts.badgeTitle) bdg.title = opts.badgeTitle;
		top.appendChild(bdg);
	}
	card.appendChild(top);
	valRow.appendChild(mk('span', 'au-bento-val', opts.value || '—'));
	if (opts.unit) valRow.appendChild(mk('span', 'au-bento-unit', opts.unit));
	card.appendChild(valRow);
	if (opts.segments) {
		var segBar = mk('div', 'au-bento-bar au-bento-segs'), leg = mk('div', 'au-bento-sub au-bento-leg'), tip = [], tot = 0;
		for (var k = 0; k < opts.segments.length; k++) tot += opts.segments[k].n;
		for (var i = 0; i < opts.segments.length; i++) {
			var s = opts.segments[i], seg = mk('span', 'au-bento-seg'), item = mk('span'), txt = s.l + ' ' + s.n;
			sa(seg, 'data-au-net-tone', s.t);
			seg.style.flex = String(s.n);
			seg.title = txt + (tot ? ' (' + Math.round(s.n * 100 / tot) + '%)' : '');
			segBar.appendChild(seg);
			sa(item, 'data-au-net-tone', s.t);
			item.innerHTML = '<i class="au-net-dot" aria-hidden="true"></i>';
			item.appendChild(document.createTextNode(txt));
			leg.appendChild(item);
			tip.push(txt);
		}
		card.appendChild(segBar);
		if (tip.length) {
			leg.title = tip.join(' · ');
			card.appendChild(leg);
			return card;
		}
	} else if (pct !== null) {
		var track = mk('div', 'au-bento-bar'), fill = mk('div', 'au-bento-bar-fill' + (opts.barTone ? ' tone-' + opts.barTone : ''));
		fill.style.width = pct + '%';
		track.appendChild(fill);
		card.appendChild(track);
	}
	if (opts.sub) {
		var sub = mk('div', 'au-bento-sub', opts.sub);
		sub.title = opts.subTitle || opts.sub;
		card.appendChild(sub);
	}
	return card;
}
function tz(val, zh) {
	return (/^zh/i.test(document.documentElement.lang || '') && /^[A-Za-z]+$/.test(val)) ? zh : val;
}
function splitRatio(str) {
	var m = String(str || '').match(/([\d.]+)\s*([KMGT]?i?B)\s*\/\s*([\d.]+)\s*([KMGT]?i?B)/i);
	if (!m) return null;
	var u1 = m[2].replace(/i(?=B)/i, ''), u2 = m[4].replace(/i(?=B)/i, '');
	var p = function (u) { return Math.pow(1024, Math.max(0, 'BKMGT'.indexOf(u.charAt(0).toUpperCase()))); };
	var s2 = p(u2), f = (m[3] * s2 - m[1] * p(u1)) / s2;
	return {
		v: m[1],
		u: '/ ' + m[3] + ' ' + u2,
		compact: (u1 === u2 ? m[1] : (m[1] + ' ' + u1)) + ' / ' + m[3] + ' ' + u2,
		free: f >= 0 ? (f.toFixed(f >= 100 ? 1 : 2).replace(/\.?0+$/, '') + ' ' + u2) : ''
	};
}
function updateHeroBento(view, sectionMap, clientStats) {
	var sysRows = extractKV(sectionMap.system);
	var memRows = extractKV(sectionMap.memory);
	var stoRows = extractKV(sectionMap.storage);
	var netRows = extractKV(sectionMap.network);
	if (!sysRows.length && !memRows.length)
		return;
	var modelRow = findRow(sysRows, /model|型号/i);
	var archRow = findRow(sysRows, /architecture|架构/i);
	var fwRow = findRow(sysRows, /firmware|固件/i);
	var kernelRow = findRow(sysRows, /kernel|内核/i);
	var uptimeRow = findRow(sysRows, /uptime|运行时间|已运行时长|已稳定运行|已运行/i);
	var loadRow = findRow(sysRows, /load|负载/i);
	var cpuRow = findRow(sysRows, /cpu\s*(usage|load)|cpu\s*使用率|cpu\s*占用/i);
	var tempRow = findRow(sysRows, /temp|温度/i);
	var inViewH2 = view.querySelector(':scope > h2, :scope > .sb-scene.active > h2');
	var h2 = inViewH2 || (view.previousElementSibling && view.previousElementSibling.tagName === 'H2' ? view.previousElementSibling : null);
	if (h2) {
		var subEl = h2.nextElementSibling;
		if (!subEl || !subEl.classList.contains('au-ov-subtitle')) {
			subEl = mk('div', 'au-ov-subtitle');
			h2.parentNode.insertBefore(subEl, h2.nextSibling);
		}
		var parts = [];
		if (modelRow && modelRow.value) parts.push(modelRow.value);
		if (archRow && archRow.value) parts.push(archRow.value);
		if (kernelRow && kernelRow.value) parts.push('Linux ' + kernelRow.value);
		if (fwRow && fwRow.value && parts.length < 3) parts.push(fwRow.value.split(' / ')[0]);
		var subTxt = parts.join(' · ');
		if (subEl.textContent !== subTxt) subEl.textContent = subTxt;
	}
	var tempBadge = null, tempLvl = 'ok', rt = (tempRow && tempRow.value) ? tempRow.value : '';
	if (rt) {
		var cN = parseCpuVal(rt);
		if (!isNaN(cN)) { tempBadge = cN.toFixed(1).replace(/\.0$/, '') + '°C'; tempLvl = classifyTemp(tempBadge); }
	}
	var tb = document.getElementById('au-sys-temps');
	if (tb && window.__auroraSysTemp) {
		var seq = ++wifiSyncSeq, domBands = detectBandsFromDom(sectionMap.wireless), liveP = readLiveWifiBands();
		if (liveP && typeof liveP.then === 'function') {
			liveP.then(function (bands) {
				if (seq !== wifiSyncSeq) return;
				commitSysTemps(tb, rt, bands !== null ? bands : domBands);
			});
		} else if (rt || domBands !== null) {
			commitSysTemps(tb, rt, domBands);
		}
	}
	var sysVer = document.querySelector('.au-sys-ver');
	if (sysVer && uptimeRow && uptimeRow.value) {
		if (!sysVer.getAttribute('data-au-orig')) sysVer.setAttribute('data-au-orig', sysVer.textContent || '');
		sysVer.textContent = sysVer.title = uptimeRow.value;
		try { sessionStorage.setItem('aurora.sys.ver', sysVer.textContent); } catch (e) {}
	}
	var cards = [];
	var connRow = findRow(netRows, /connection|连接/i);
	var hasV6 = !!(sectionMap.network && /IPv6/i.test(sectionMap.network.textContent || ''));
	var cm = connRow && connRow.value ? connRow.value.match(/(\d+)\s*\/\s*(\d+)/) : null;
	var connCur = cm ? cm[1] : (connRow && connRow.value ? connRow.value.split('(')[0].trim() : '');
	var connPct = connRow ? parsePct(connRow.value) : null;
	var usersRow = findRow(netRows, /online|user|在线用户/i);
	var st = clientStats || { bandCnt: {}, wifiSta: 0, dhcpRows: 0 };
	var onlineNum = Math.max(usersRow && /^\d+/.test(usersRow.value) ? parseInt(usersRow.value, 10) : Math.max(st.dhcpRows, st.wifiSta), st.wifiSta);
	var devSegs = [], bandDef = [['2.4G', 'amber'], ['5G', 'indigo'], ['6G', 'violet'], ['Wi-Fi', 'cyan']];
	if (onlineNum > st.wifiSta) devSegs.push({ l: tz(_('Wired'), '有线'), n: onlineNum - st.wifiSta, t: 'emerald' });
	for (var bi = 0; bi < bandDef.length; bi++) {
		var bk = bandDef[bi][0];
		if (st.bandCnt[bk] > 0) devSegs.push({ l: bk, n: st.bandCnt[bk], t: bandDef[bi][1] });
	}
	cards.push(makeKpiCard({
		label: _('Online Devices'),
		value: String(onlineNum),
		unit: _('devices'),
		badge: connCur ? (tz(_('Conn'), '连接') + ' ' + connCur) : (hasV6 ? 'IPv4+v6' : _('Online')),
		badgeTitle: connRow ? connRow.value : '',
		badgeTone: connPct !== null && connPct > 80 ? 'warn' : (connCur ? 'info' : 'ok'),
		segments: devSegs.length ? devSegs : null,
		percent: devSegs.length ? null : (connPct !== null ? connPct : 0),
		sub: connRow && connRow.value ? (_('Active Connections') + ' ' + connRow.value) : _('Live conntrack table')
	}));
	var cpuPct = cpuRow ? parsePct(cpuRow.value) : null;
	var loadVals = loadRow && loadRow.value ? loadRow.value.replace(/\s*,\s*/g, ' / ') : '';
	var load1m = loadRow && loadRow.value ? parseFloat(loadRow.value) : null;
	cards.push(makeKpiCard({
		label: _('CPU Load'),
		value: cpuPct !== null ? String(Math.round(cpuPct)) : (load1m !== null && !isNaN(load1m) ? load1m.toFixed(2) : '—'),
		unit: cpuPct !== null ? '%' : (load1m !== null ? '1m' : ''),
		badge: tempBadge || (cpuPct !== null && cpuPct < 70 ? _('Normal') : null),
		badgeTone: tempBadge ? tempBadgeTone(tempLvl) : 'ok',
		percent: cpuPct !== null ? cpuPct : (load1m !== null && !isNaN(load1m) ? Math.min(100, load1m * 25) : 0),
		sub: loadVals ? (_('Load average') + ' ' + loadVals) : (archRow ? archRow.value : '')
	}));
	var memUsed = findRow(memRows, /used|已使用/i);
	var memAvail = findRow(memRows, /available|可用/i);
	var memCached = findRow(memRows, /cached|已缓存/i);
	var memBuf = findRow(memRows, /buffered|已缓冲/i);
	var memPrimary = memUsed || memAvail || memRows[0];
	var memPct = memPrimary ? parsePct(memPrimary.value) : null;
	var mr = memPrimary ? splitRatio(memPrimary.value) : null;
	var cu = (window.__auroraNet && window.__auroraNet.cleanUnits) || function (s) { return s; };
	var memSubParts = [];
	if (memAvail && memAvail !== memPrimary && memAvail.value)
		memSubParts.push(_('Avail') + ' ' + cu(memAvail.value.split('/')[0].trim()));
	if (memCached && memCached.value)
		memSubParts.push(_('Cache') + ' ' + cu(memCached.value.split('/')[0].trim()));
	else if (memBuf && memBuf.value)
		memSubParts.push(memBuf.label + ' ' + cu(memBuf.value.split('/')[0].trim()));
	cards.push(makeKpiCard({
		label: memUsed ? _('Memory Used') : _('Memory'),
		value: mr ? mr.v : (memPrimary && memPrimary.value ? cu(memPrimary.value.split('(')[0].trim()) : '—'),
		unit: mr ? mr.u : '',
		badge: memPct !== null ? (Math.round(memPct) + '%') : null,
		badgeTone: memPct !== null && memPct > 85 ? 'warn' : 'info',
		percent: memPct !== null ? memPct : 0,
		sub: memSubParts.join(' · ') || (memPrimary ? cu(memPrimary.value) : '')
	}));
	var diskRow = findRow(stoRows, /disk|overlay|磁盘|空间/i) || stoRows[0];
	var tmpRow = findRow(stoRows, /temp|tmp|临时/i) || (stoRows.length > 1 && stoRows[1] !== diskRow ? stoRows[1] : null);
	if (diskRow && diskRow.value) {
		var dr = splitRatio(diskRow.value), tr = tmpRow ? splitRatio(tmpRow.value) : null, dPct = parsePct(diskRow.value), stoSub = [];
		if (dr && dr.free) stoSub.push(_('Avail') + ' ' + dr.free);
		if (tmpRow && tmpRow.value) stoSub.push(tmpRow.label.replace(/空间|\s+Space/i, '') + ' ' + (tr ? tr.compact : cu(tmpRow.value.split('(')[0].trim())));
		cards.push(makeKpiCard({
			label: _('Storage Space'),
			value: dr ? dr.v : cu(diskRow.value.split('(')[0].trim()),
			unit: dr ? dr.u : '',
			badge: dPct !== null ? (Math.round(dPct) + '%') : null,
			badgeTone: dPct !== null && dPct > 85 ? 'warn' : 'ok',
			percent: dPct !== null ? dPct : 0,
			sub: stoSub.join(' · ') || cu(diskRow.value)
		}));
	} else {
		var portUpCount = view.querySelectorAll('.au-port-up').length;
		var portAllCount = view.querySelectorAll('.au-port-grid > .ifacebox').length;
		cards.push(makeKpiCard({
			label: _('Physical Ports'),
			value: String(portUpCount),
			unit: portAllCount ? ('/ ' + portAllCount + ' ' + _('Up')) : '',
			badge: hasV6 ? 'IPv4+v6' : _('Active'),
			badgeTone: 'info',
			percent: portAllCount ? Math.round((portUpCount / portAllCount) * 100) : 100,
			sub: _('Auto-negotiated link telemetry')
		}));
	}
	var sig = cards.map(function (c) { return c.textContent; }).join('|');
	var mountParent = inViewH2 ? inViewH2.parentNode : view;
	var anchor = inViewH2
		? ((inViewH2.nextElementSibling && inViewH2.nextElementSibling.classList.contains('au-ov-subtitle')) ? inViewH2.nextElementSibling : inViewH2)
		: null;
	var grid = mountParent.querySelector(':scope > .au-bento-grid');
	if (!grid) {
		grid = mk('div', 'au-bento-grid');
		mountParent.insertBefore(grid, anchor && anchor.nextSibling ? anchor.nextSibling : mountParent.firstChild);
	}
	if (sectionMap.network) {
		if (connRow && connRow.el) sa(connRow.el, 'data-au-ov-dup', '1');
		if (usersRow && usersRow.el) sa(usersRow.el, 'data-au-ov-dup', '1');
		var netTbls = sectionMap.network.querySelectorAll('.table');
		for (var nt = 0; nt < netTbls.length; nt++) {
			var tbl = netTbls[nt], tRows = tbl.querySelectorAll('.tr, tr'), kvCnt = 0, dupCnt = 0;
			for (var r = 0; r < tRows.length; r++) {
				if (tRows[r].querySelectorAll(':scope > .td, :scope > td').length < 2) continue;
				kvCnt++;
				if (tRows[r].getAttribute('data-au-ov-dup') === '1') dupCnt++;
			}
			if (kvCnt > 0 && kvCnt === dupCnt) sa(tbl, 'data-au-ov-dup', '1');
			else if (tbl.hasAttribute('data-au-ov-dup')) tbl.removeAttribute('data-au-ov-dup');
		}
	}
	if (grid.getAttribute('data-au-sig') === sig)
		return;
	grid.setAttribute('data-au-sig', sig);
	grid.textContent = '';
	for (var c = 0; c < cards.length; c++)
		grid.appendChild(cards[c]);
}
function extractPortNetworks(box, portName) {
	var out = [], seen = {};
	if (!box) return out;
	var tip = box.querySelector(':scope > .ifacebox-head.cbi-tooltip-container .cbi-tooltip');
	if (!tip) return out;
	var badges = tip.querySelectorAll('.ifacebadge');
	if (!badges.length) return out;
	for (var i = 0; i < badges.length; i++) {
		var ib = badges[i], raw = '';
		for (var c = 0; c < ib.childNodes.length; c++) {
			var nd = ib.childNodes[c];
			if (nd.nodeType === 3) raw += nd.nodeValue || '';
			else if (nd.nodeType === 1 && !nd.classList.contains('zonebadge') && !nd.classList.contains('au-dev-ico') && !nd.classList.contains('au-port-tip-dev') && !nd.classList.contains('cbi-tooltip')) {
				raw += nd.textContent || '';
			}
		}
		var name = raw.replace(/^[\s\u00a0\u202f]+|[\s\u00a0\u202f:：]+$/g, '');
		if (!name) continue;
		var low = name.toLowerCase();
		if (seen[low]) continue;
		seen[low] = 1;
		var zb = ib.querySelector('.zonebadge');
		var zTitle = zb ? (zb.getAttribute('title') || '').trim() : '';
		var zMatch = zTitle.match(/[:：\s]+([a-z0-9_-]+)\s*$/i);
		var zName = zMatch ? zMatch[1] : '';
		var img = ib.querySelector('img');
		var imgSrc = img ? (img.getAttribute('src') || '') : '';
		var devTitle = img ? (img.getAttribute('title') || '').trim() : '';
		var devShort = extractDevShortName(devTitle);
		var isVirtual = /_(?:4|6)$/i.test(name) || /(?:^|[^a-z])alias|别名|"@/i.test(devTitle) || /alias/i.test(imgSrc);
		var isV6 = /wan[_-]?6|ipv6/i.test(name);
		var tone = resolveOverviewNetTone(isV6, name, '', zName);
		var icon = resolveLogicalIfaceIcon(name, isVirtual);
		var label = name.toUpperCase();
		var tipParts = [ label ];
		if (devTitle) tipParts.push(devTitle);
		if (zTitle) tipParts.push(zTitle);
		out.push({
			name: name,
			label: label,
			tone: tone,
			icon: icon,
			isVirtual: isVirtual,
			devTitle: devTitle,
			devShort: devShort,
			tooltip: tipParts.join(' · '),
			el: ib,
			idx: out.length
		});
	}
	if (out.length > 1) {
		out.sort(function (a, b) {
			return (portNetRank(a, portName) - portNetRank(b, portName)) || (a.idx - b.idx);
		});
	}
	return out;
}
function extractDevShortName(devTitle) {
	var raw = String(devTitle || '').trim();
	if (!raw) return '';
	var qm = raw.match(/["“]([^"”]+)["”]/);
	if (qm && qm[1]) return qm[1].trim();
	var pm = raw.match(/\(([^()]+)\)\s*$/);
	if (pm && pm[1]) return pm[1].trim();
	var cm = raw.match(/[:：]\s*([^\s:：]+)\s*$/);
	if (cm && cm[1]) return cm[1].trim();
	return raw.length <= 24 ? raw : '';
}
function portNetRank(net, portName) {
	var low = String(net && net.name || '').trim().toLowerCase();
	var portLow = String(portName || '').trim().toLowerCase();
	if (low === 'wan') return 0;
	if (portLow && low === portLow && !/^(lo|loopback)$/i.test(low)) return 2;
	if (/^(?:wan0|wan4)$/i.test(low)) return 4;
	if (/^wan[_-]?6$/i.test(low)) return 20;
	if (/wan.*6|ipv6|_6$/i.test(low)) return 25;
	if (/^(?:wan[1-57-9]\d*|wan[_-]|pppoe-wan|wwan)/i.test(low) && !MODEM_RE.test(low)) return 10;
	if (/iptv|\btv\b|media/i.test(low)) return 30;
	if (OV_OPT_RE.test(low)) return 35;
	if (low === 'lan' || /^br-lan$/i.test(low)) return 40;
	if (/^lan\d+$/i.test(low)) return 42;
	if (/\blan\b/i.test(low)) return 45;
	if (/vpn|wg|wireguard|tailscale|\btun\d*|\btap\d*/i.test(low)) return 50;
	if (/guest|访客|iot|smart/i.test(low)) return 60;
	if (MODEM_RE.test(low)) return 70;
	if (/^(?:lo|loopback)$/i.test(low)) return 90;
	return 65;
}
function enhancePortTooltip(box, nets) {
	if (!box || !nets || !nets.length) return;
	var tip = box.querySelector(':scope > .ifacebox-head.cbi-tooltip-container .cbi-tooltip');
	if (!tip) return;
	tip.classList.add('au-port-net-tip');
	var curBadges = tip.querySelectorAll(':scope > .ifacebadge');
	var orderMismatch = curBadges.length !== nets.length;
	if (!orderMismatch) {
		for (var bi = 0; bi < nets.length; bi++) {
			if (curBadges[bi] !== nets[bi].el) {
				orderMismatch = true;
				break;
			}
		}
	}
	if (orderMismatch) {
		for (var ri = 0; ri < nets.length; ri++) {
			if (nets[ri].el && nets[ri].el.parentNode === tip) {
				tip.appendChild(nets[ri].el);
			}
		}
	}
	for (var i = 0; i < nets.length; i++) {
		var n = nets[i];
		var badge = n.el;
		if (!badge) continue;
		sa(badge, 'data-au-net-tone', n.tone);
		var devTag = badge.querySelector(':scope > .au-port-tip-dev');
		if (n.devShort) {
			for (var c = 0; c < badge.childNodes.length; c++) {
				var nd = badge.childNodes[c];
				if (nd.nodeType === 3 && /[:：]\s*$/.test(nd.nodeValue || '')) {
					var trimmed = nd.nodeValue.replace(/[:：]\s*$/, '');
					if (nd.nodeValue !== trimmed) nd.nodeValue = trimmed;
				}
			}
			if (!devTag) {
				devTag = mk('span', 'au-port-tip-dev');
				badge.appendChild(devTag);
			}
			if (devTag.textContent !== n.devShort) devTag.textContent = n.devShort;
			var devTip = n.devTitle || n.devShort;
			if (devTag.getAttribute('title') !== devTip) devTag.setAttribute('title', devTip);
		} else if (devTag) {
			devTag.remove();
		}
	}
}
var PORT_NET_MAX_LINES = 2;
var PORT_NET_FALLBACK_MAX = 4;
var portResizeObserver = null;
var observedPortWraps = typeof WeakSet === 'function' ? new WeakSet() : null;
var portFitQueue = [];
var portFitRaf = 0;
var portFitGuard = null;
function countVisualLines(wrap) {
	if (!wrap || !wrap.children) return 0;
	var tops = [];
	for (var i = 0; i < wrap.children.length; i++) {
		var el = wrap.children[i];
		if (el.hidden || (el.style && el.style.display === 'none')) continue;
		var r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
		if (!r || (r.width === 0 && r.height === 0)) continue;
		var matched = false;
		for (var t = 0; t < tops.length; t++) {
			if (Math.abs(r.top - tops[t]) <= 4) {
				matched = true;
				break;
			}
		}
		if (!matched) tops.push(r.top);
	}
	return tops.length;
}
function fitPortNetPills(wrap, maxLines) {
	if (!wrap) return { shown: 0, hidden: 0, lines: 0, fallback: true };
	var limit = maxLines > 0 ? maxLines : PORT_NET_MAX_LINES;
	var pills = [], more = null;
	for (var i = 0; i < wrap.children.length; i++) {
		var ch = wrap.children[i];
		if (ch.classList && ch.classList.contains('au-port-net-more')) more = ch;
		else if (ch.classList && ch.classList.contains('au-port-net-pill')) pills.push(ch);
	}
	for (var p = 0; p < pills.length; p++) {
		pills[p].hidden = false;
		if (pills[p].style) pills[p].style.display = '';
	}
	if (more) {
		more.hidden = true;
		if (more.style) more.style.display = 'none';
	}
	var rect = typeof wrap.getBoundingClientRect === 'function' ? wrap.getBoundingClientRect() : null;
	var availW = rect ? rect.width : 0;
	var hasLayout = !!(wrap.clientWidth > 0 && availW > 0);
	if (!hasLayout) {
		wrap.__auFitW = 0;
		if (pills.length > PORT_NET_FALLBACK_MAX) {
			for (var f = PORT_NET_FALLBACK_MAX; f < pills.length; f++) {
				pills[f].hidden = true;
				if (pills[f].style) pills[f].style.display = 'none';
			}
			if (!more) {
				more = mk('span', 'au-port-net-pill au-port-net-more');
				sa(more, 'data-au-net-tone', 'muted');
				wrap.appendChild(more);
			}
			more.hidden = false;
			if (more.style) more.style.display = '';
			var fbHidden = pills.length - PORT_NET_FALLBACK_MAX;
			if (more.textContent !== '+' + fbHidden) more.textContent = '+' + fbHidden;
			if (wrap.__auAllTitle) more.setAttribute('title', wrap.__auAllTitle);
			return { shown: PORT_NET_FALLBACK_MAX, hidden: fbHidden, lines: 0, fallback: true };
		}
		if (more) more.remove();
		return { shown: pills.length, hidden: 0, lines: 0, fallback: true };
	}
	wrap.__auFitW = Math.round(availW);
	var initialLines = countVisualLines(wrap);
	if (pills.length <= 1 || initialLines <= limit) {
		if (more) more.remove();
		return { shown: pills.length, hidden: 0, lines: initialLines, availW: wrap.__auFitW };
	}
	if (!more) {
		more = mk('span', 'au-port-net-pill au-port-net-more');
		sa(more, 'data-au-net-tone', 'muted');
		wrap.appendChild(more);
	} else if (more !== wrap.lastElementChild) {
		wrap.appendChild(more);
	}
	more.hidden = false;
	if (more.style) more.style.display = '';
	if (wrap.__auAllTitle) more.setAttribute('title', wrap.__auAllTitle);
	for (var idx = pills.length - 1; idx >= 1; idx--) {
		pills[idx].hidden = true;
		if (pills[idx].style) pills[idx].style.display = 'none';
		var hiddenCount = pills.length - idx;
		more.textContent = '+' + hiddenCount;
		var curLines = countVisualLines(wrap);
		if (curLines <= limit) {
			return { shown: idx, hidden: hiddenCount, lines: curLines, availW: wrap.__auFitW };
		}
	}
	return { shown: 1, hidden: pills.length - 1, lines: countVisualLines(wrap), availW: wrap.__auFitW };
}
function flushPortFitQueue() {
	portFitRaf = 0;
	var batch = portFitQueue.splice(0, portFitQueue.length);
	if (!batch.length) return;
	var applyBatch = function () {
		for (var i = 0; i < batch.length; i++) {
			var el = batch[i];
			if (!el || el.isConnected === false) continue;
			fitPortNetPills(el, PORT_NET_MAX_LINES);
		}
	};
	if (typeof portFitGuard === 'function') portFitGuard(applyBatch);
	else applyBatch();
}
function ensurePortResizeObserver() {
	if (portResizeObserver || typeof ResizeObserver !== 'function') return portResizeObserver;
	portResizeObserver = new ResizeObserver(function (entries) {
		var queued = false;
		for (var i = 0; i < entries.length; i++) {
			var el = entries[i].target;
			if (!el || el.isConnected === false) continue;
			var rw = entries[i].contentRect ? Math.round(entries[i].contentRect.width) : 0;
			var w = rw > 0 ? rw : (el.clientWidth > 0 && typeof el.getBoundingClientRect === 'function' ? Math.round(el.getBoundingClientRect().width) : 0);
			if (w > 0 && el.__auFitW !== w) {
				if (portFitQueue.indexOf(el) === -1) portFitQueue.push(el);
				queued = true;
			}
		}
		if (queued && !portFitRaf) {
			var raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : function (fn) { return setTimeout(fn, 16); };
			portFitRaf = raf(flushPortFitQueue);
		}
	});
	return portResizeObserver;
}
function observePortNetWrap(wrap) {
	if (!wrap) return;
	var ro = ensurePortResizeObserver();
	if (!ro) return;
	if (observedPortWraps) {
		if (observedPortWraps.has(wrap)) return;
		observedPortWraps.add(wrap);
	} else {
		if (wrap.__auRoBound) return;
		wrap.__auRoBound = true;
	}
	ro.observe(wrap);
}
function syncPortNetPills(box, head, nets, isUp) {
	if (!box) return;
	var wrap = box.querySelector(':scope > .au-port-nets');
	if (!nets || !nets.length) {
		if (wrap) wrap.remove();
		return;
	}
	var icons = (window.__auroraNet && window.__auroraNet.icons) || {};
	var sig = nets.map(function (n) {
		return n.label + ':' + n.tone + ':' + n.icon + ':' + (n.isVirtual ? 'v' : 'p') + ':' + (n.devShort || '') + ':' + (icons[n.icon] ? '1' : '0');
	}).join('|') + (isUp ? '|1' : '|0');
	if (!wrap) {
		wrap = mk('div', 'au-port-nets');
		box.insertBefore(wrap, head ? head.nextSibling : box.firstChild);
	}
	wrap.classList.toggle('is-multi', nets.length >= 3);
	wrap.__auAllTitle = nets.map(function (n) { return n.devShort ? (n.label + ' (' + n.devShort + ')') : n.label; }).join(', ');
	if (wrap.getAttribute('data-au-sig') === sig) {
		var curW = wrap.clientWidth > 0 && typeof wrap.getBoundingClientRect === 'function' ? Math.round(wrap.getBoundingClientRect().width) : 0;
		if (curW > 0 && wrap.__auFitW !== curW) fitPortNetPills(wrap, PORT_NET_MAX_LINES);
		observePortNetWrap(wrap);
		return;
	}
	sa(wrap, 'data-au-sig', sig);
	wrap.textContent = '';
	for (var i = 0; i < nets.length; i++) {
		var n = nets[i];
		var pill = mk('span', 'au-port-net-pill' + (n.isVirtual ? ' is-virtual' : ''));
		sa(pill, 'data-au-net-tone', isUp ? n.tone : 'muted');
		sa(pill, 'data-au-ico-key', n.icon);
		if (n.tooltip) pill.setAttribute('title', n.tooltip);
		pill.innerHTML = ovSvg(12, icons[n.icon] || icons.wan || '');
		pill.appendChild(mk('span', '', n.label));
		wrap.appendChild(pill);
	}
	wrap.__auFitW = -1;
	fitPortNetPills(wrap, PORT_NET_MAX_LINES);
	observePortNetWrap(wrap);
}
function enhancePorts(view) {
	var icons = view.querySelectorAll('.ifacebox > .ifacebox-body > img[src*="/icons/port_"]');
	var portBoxes = [], netApi = window.__auroraNet;
	for (var i = 0; i < icons.length; i++) {
		var icon = icons[i];
		var body = icon.parentNode;
		var box = body && body.parentNode;
		if (!box || !box.parentNode)
			continue;
		box.parentNode.classList.add('au-port-grid');
		body.classList.add('au-port-body');
		var src = icon.getAttribute('src') || '';
		var isUp = src.indexOf('port_up') !== -1;
		box.classList.toggle('au-port-up', isUp);
		box.classList.toggle('au-port-down', !isUp);
		var head = box.querySelector(':scope > .ifacebox-head:not(.cbi-tooltip-container)');
		var portName = head ? (head.textContent || '').trim() : '';
		var nets = extractPortNetworks(box, portName);
		enhancePortTooltip(box, nets);
		var isWanPort = /^(?:wan\d*|wan[_-].*|wwan\d*)$/i.test(portName);
		var hasWanIface = nets.some(function (n) { return /^(?:wan\d*|wan[_-]?4|pppoe-wan)$/i.test(n.name); });
		var portTone = !isUp ? 'muted' : ((isWanPort && hasWanIface) ? 'blue' : (nets.length ? nets[0].tone : resolveOverviewNetTone(false, portName, portName, '')));
		sa(box, 'data-au-net-tone', portTone);
		syncPortNetPills(box, head, nets, isUp);
		var pr = (netApi && netApi.netRank) ? netApi.netRank(portName, portName, false) : 700;
		if (pr >= 400 && nets.length && netApi && netApi.netRank) pr = netApi.netRank(nets[0].name, portName, false);
		box.__auPortOrd = pr;
		portBoxes.push(box);
		if (!body.querySelector('.au-port-speed')) {
			var speedNodes = [];
			var bNodes = Array.prototype.slice.call(body.childNodes);
			for (var b = 0; b < bNodes.length; b++) {
				var bn = bNodes[b];
				if (bn === icon || (bn.nodeType === 1 && bn.classList.contains('au-port-ico'))) continue;
				if (bn.nodeName === 'BR') {
					bn.parentNode.removeChild(bn);
					continue;
				}
				if (bn.nodeType === 3 && !(bn.textContent || '').trim())
					continue;
				speedNodes.push(bn);
			}
			var speedSpan = mk('span', 'au-port-speed');
			for (var s = 0; s < speedNodes.length; s++)
				speedSpan.appendChild(speedNodes[s]);
			body.appendChild(speedSpan);
		}
		var tail = box.querySelector(':scope > .au-port-stats') || box.lastElementChild, hasTail = tail && tail !== body && !tail.classList.contains('au-port-nets');
		if (hasTail) tail.classList.add('au-port-stats');
		var container = hasTail ? tail.querySelector('.cbi-tooltip-container') : null;
		if (!container || container.querySelector('.au-port-traffic')) continue;
		var values = {}, nodes = [].slice.call(container.childNodes);
		for (var n = 0; n < nodes.length; n++) {
			if (nodes[n].nodeType !== 3)
				continue;
			var text = (nodes[n].textContent || '').trim();
			if (text.charAt(0) === '▲' || text.charAt(0) === '▼')
				values[text.charAt(0)] = text.slice(1).trim();
		}
		if (!values['▲'] || !values['▼'])
			continue;
		var dl = mk('dl', 'au-port-traffic');
		var cuPort = (netApi && netApi.cleanUnits) || function (s) { return s; };
		var entries = [
			[ 'tx', _('Send TX'), _('Transmitted bytes'), cuPort(values['▲']) ],
			[ 'rx', _('Recv RX'), _('Received bytes'), cuPort(values['▼']) ]
		];
		for (var e = 0; e < entries.length; e++) {
			var row = mk('div'), dt = mk('dt', '', entries[e][1]);
			row.setAttribute('data-direction', entries[e][0]);
			dt.title = entries[e][2];
			row.appendChild(dt);
			row.appendChild(mk('dd', '', entries[e][3]));
			dl.appendChild(row);
		}
		for (var r = 0; r < nodes.length; r++) {
			if (nodes[r].nodeType === 3 || nodes[r].nodeName === 'BR')
				nodes[r].parentNode.removeChild(nodes[r]);
		}
		container.insertBefore(dl, container.firstChild);
	}
	if (portBoxes.length > 1 && netApi && netApi.reorder)
		netApi.reorder(portBoxes, function (b) { return b.__auPortOrd; }, false);
}
function enhanceSectionHeadings(view) {
	var sections = view.querySelectorAll('.cbi-section');
	var sectionMap = {};
	for (var i = 0; i < sections.length; i++) {
		var sec = sections[i];
		sec.classList.add('au-ov-section');
		var h3 = sec.querySelector(':scope > .cbi-title > h3, :scope > h3');
		if (!h3)
			continue;
		var already = h3.getAttribute('data-au-ico') === '1';
		var existingKey = sec.getAttribute('data-au-sec');
		if (already && existingKey) {
			if (!sectionMap[existingKey])
				sectionMap[existingKey] = sec;
			continue;
		}
		var titleNodes = [], firstCtrl = null, childNodes = Array.prototype.slice.call(h3.childNodes);
		for (var c = 0; c < childNodes.length; c++) {
			var node = childNodes[c];
			if (node.nodeType === 1 && node.matches('.label[data-indicator="poll-status"], button, .cbi-button')) {
				if (!firstCtrl) firstCtrl = node;
			} else titleNodes.push(node);
		}
		var titleText = titleNodes.map(function (n) { return n.textContent || ''; }).join('').trim();
		if (!titleText)
			continue;
		var meta = matchSectionMeta(titleText);
		sa(sec, 'data-au-sec', meta.key);
		if (!sectionMap[meta.key])
			sectionMap[meta.key] = sec;
		if (!already) {
			var ni = meta.ni && window.__auroraNet && window.__auroraNet.icons && window.__auroraNet.icons[meta.ni];
			var ico = h3.querySelector('.au-ov-icon');
			if (!ico) {
				ico = mk('span', 'au-ov-icon');
				sa(ico, 'aria-hidden', 'true');
				var group = mk('span', 'au-ov-title-group');
				group.appendChild(ico);
				for (var t = 0; t < titleNodes.length; t++) group.appendChild(titleNodes[t]);
				h3.insertBefore(group, firstCtrl);
			}
			ico.innerHTML = ovSvg(16, ni || meta.svg || '<circle cx="12" cy="12" r="9"/>');
			if (!meta.ni || ni) sa(h3, 'data-au-ico', '1');
		}
	}
	if (sectionMap.memory && sectionMap.storage &&
		sectionMap.memory.parentNode === sectionMap.storage.parentNode &&
		!sectionMap.memory.parentNode.classList.contains('au-ov-pair')) {
		var parent = sectionMap.memory.parentNode, pair = mk('div', 'au-ov-pair');
		parent.insertBefore(pair, sectionMap.memory);
		pair.appendChild(sectionMap.memory);
		pair.appendChild(sectionMap.storage);
	}
	return sectionMap;
}
function extractValText(row, skipEl) {
	var out = '';
	for (var c = 0; c < row.childNodes.length; c++) {
		var nd = row.childNodes[c];
		if (nd === skipEl) continue;
		if (nd.nodeType === 3) out += nd.nodeValue || '';
		else if (nd.nodeType === 1 && !nd.classList.contains('cbi-tooltip-container')) out += nd.textContent || '';
	}
	return out.trim();
}
function kvRowVal(container, keyRe) {
	if (!container) return '';
	var rows = container.querySelectorAll('span.nowrap');
	for (var i = 0; i < rows.length; i++) {
		var st = rows[i].querySelector('strong');
		if (!st) continue;
		var k = (st.textContent || '').replace(/[:：]\s*$/, '').trim();
		if (keyRe.test(k)) return extractValText(rows[i], st);
	}
	return '';
}
function ovSvg(sz, body) {
	return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (body || '') + '</svg>';
}
function pickPool(pool, used, fn) {
	for (var i = 0; i < pool.length; i++) {
		if (!used[i] && fn(pool[i])) { used[i] = 1; return pool[i]; }
	}
	return null;
}
function matchUpstreamMeta(isIPv6, devName, ipVal, idxInStack, usedMap) {
	var pool = liveUpstreams ? (isIPv6 ? liveUpstreams.wan6 : liveUpstreams.wan4) : null;
	if (!pool || !pool.length) return null;
	var dl = devName ? devName.toLowerCase() : '';
	var hit = (ipVal && pickPool(pool, usedMap, function (p) { return p.ips.indexOf(ipVal) >= 0; }))
		|| (dl && pickPool(pool, usedMap, function (p) { return p.l3 && p.l3.toLowerCase() === dl; }));
	if (hit) return hit;
	if (idxInStack >= 0 && idxInStack < pool.length && !usedMap[idxInStack]) {
		usedMap[idxInStack] = 1;
		return pool[idxInStack];
	}
	return pickPool(pool, usedMap, function () { return true; });
}
var OV_OPT_RE = /(?:^|[^a-z0-9])(?:x?g?s?-?pon|epon|bosa|q?sfp|fiber|optical)\d*\b|光口|光纤|光模块/i;
var MODEM_RE = /(?:^|[^a-z0-9])(?:modem|ont|mgmt)\d*(?:$|[^a-z0-9])|光猫/i;
function resolveOverviewNetTone(isIPv6, ifaceName, devName, zoneName) {
	var ifn = String(ifaceName || '').trim();
	if (ifn) {
		if (/iptv/i.test(ifn)) return 'teal';
		if (MODEM_RE.test(ifn)) return 'amber';
		if (OV_OPT_RE.test(ifn)) return 'cyan';
		if (/vpn|wg|wireguard|tailscale|\btun\d*|\btap\d*/i.test(ifn)) return 'cyan';
		if (/guest|访客/i.test(ifn)) return 'orange';
		if (/iot|smart/i.test(ifn)) return 'violet';
		if (/^(lo|loopback)$/i.test(ifn)) return 'muted';
		if (/\blan\d*\b|br-lan/i.test(ifn)) return 'emerald';
		if (isIPv6 || /wan[_-]?6|ipv6/i.test(ifn)) return 'violet';
		if (/\bwan[2-9]\d*\b/i.test(ifn)) return 'cyan';
		if (/\bwan\d*\b|^wan[_-]|pppoe/i.test(ifn)) return 'blue';
		if (zoneName) {
			if (/^wan/i.test(zoneName)) return isIPv6 ? 'violet' : 'blue';
			if (/^lan/i.test(zoneName)) return 'emerald';
			var zt = resolveNetIdentity(zoneName).tone;
			return zt === 'coral' ? (isIPv6 ? 'violet' : 'blue') : zt;
		}
		var nt = resolveNetIdentity(ifn).tone;
		return nt === 'coral' ? (isIPv6 ? 'violet' : 'blue') : nt;
	}
	if (isIPv6) return 'violet';
	if (/\blan\d+\b/i.test(devName || '')) return 'teal';
	if (OV_OPT_RE.test(devName || '') || /vpn|wg|tun\d*|tap\d*/i.test(devName || '')) return 'cyan';
	return 'blue';
}
function resolveLogicalIfaceIcon(ifaceName, isVirtual) {
	if (isVirtual) return 'virtual';
	var s = String(ifaceName || '');
	if (/iptv|media|tv/i.test(s)) return 'media';
	if (MODEM_RE.test(s)) return 'modem';
	if (/guest|访客/i.test(s)) return 'guest';
	if (/iot|smart/i.test(s)) return 'iot';
	if (/^(lo|loopback)$/i.test(s)) return 'loopback';
	if (/\blan\d*\b/i.test(s)) return 'subnet';
	if (/vpn|wg|wireguard|tailscale|\btun\d*|\btap\d*/i.test(s)) return 'tunnel';
	if (OV_OPT_RE.test(s)) return 'optical';
	return 'wan';
}
function resolveHardwareDevIcon(devName, l3Type, imgSrc, rawDevRow) {
	var t = String(l3Type || '').toLowerCase();
	var d = String(devName || '');
	var s = (d + ' ' + String(imgSrc || '') + ' ' + String(rawDevRow || '')).toLowerCase();
	if (t === 'bridge' || /^br-/i.test(d) || /bridge|网桥/.test(s)) return 'bridge';
	if (t === 'tunnel' || /^(pppoe|wg|tun|tap|gre|sit|6in4|vti)/i.test(d) || /tunnel|pppoe|隧道/.test(s)) return 'tunnel';
	if (t === 'vlan' || /\.\d{1,4}$/.test(d)) return 'vlan';
	if (OV_OPT_RE.test(s)) return 'optical';
	if (t === 'wifi' || /^(wlan|phy|rax|ra\d|apcli)/i.test(d) || /wifi|wireless|无线/.test(s)) return 'wifi';
	if (t === 'alias' || /^@/.test(d)) return 'virtual';
	return 'lan';
}
function extractDomDevInfo(nb) {
	if (!nb) return null;
	var wrap = nb.querySelector('.ifacebox-body > div:last-child');
	var badge = wrap ? wrap.querySelector('.ifacebadge') : null;
	if (!wrap || !badge) return null;
	var rawDevRow = kvRowVal(badge, /^(设备|device)$/i);
	var m = rawDevRow.match(/["“]([^"”]+)["”]/);
	var devName = m ? m[1].trim() : rawDevRow.replace(/^.*[:：]\s*/, '').trim().split(/\s+/)[0];
	var img = badge.querySelector('img');
	var imgSrc = img ? (img.getAttribute('src') || '') : '';
	return { wrap: wrap, badge: badge, rawDevRow: rawDevRow, devName: devName || '', imgSrc: imgSrc };
}
function elevateDevExtraRows(nb, devInfo) {
	if (!nb || !devInfo || !devInfo.badge) return;
	var kvHost = nb.querySelector('.ifacebox-body > span');
	if (!kvHost) return;
	var rows = devInfo.badge.querySelectorAll('span.nowrap');
	var wanted = [];
	for (var i = 0; i < rows.length; i++) {
		var r = rows[i], st = r.querySelector(':scope > strong');
		if (!st) continue;
		var k = (st.textContent || '').replace(/[:：]\s*$/, '').trim();
		if (!k || /^(设备|device)$/i.test(k)) continue;
		wanted.push({ key: k, txt: (r.textContent || '').trim(), node: r });
	}
	var existing = kvHost.querySelectorAll(':scope > span.nowrap[data-au-elevated="1"]');
	var byKey = {}, keep = {};
	for (var e = 0; e < existing.length; e++) {
		byKey[existing[e].getAttribute('data-au-ekey') || ''] = existing[e];
	}
	for (var w = 0; w < wanted.length; w++) {
		var item = wanted[w];
		keep[item.key] = 1;
		var cur = byKey[item.key];
		if (!cur || (cur.textContent || '').trim() !== item.txt) {
			var cl = item.node.cloneNode(true);
			sa(cl, 'data-au-elevated', '1');
			sa(cl, 'data-au-ekey', item.key);
			if (cur) kvHost.replaceChild(cl, cur);
			else kvHost.appendChild(cl);
		}
	}
	for (var r2 = 0; r2 < existing.length; r2++) {
		var ek = existing[r2].getAttribute('data-au-ekey') || '';
		if (!keep[ek]) existing[r2].remove();
	}
	if (devInfo.wrap && !devInfo.wrap.classList.contains('au-ov-dev-upgraded')) {
		devInfo.wrap.classList.add('au-ov-dev-upgraded');
	}
}
function ensureSpanSlot(p, cls, beforeNode) {
	var el = p.querySelector(':scope > .' + cls);
	if (!el) { el = mk('span', cls); p.insertBefore(el, beforeNode || null); }
	return el;
}
function syncOvMirroredHead(nb, nh, opts) {
	if (!nb || !nh) return;
	var oldTag = nh.querySelector(':scope > .au-ov-head-tag');
	if (oldTag) oldTag.remove();
	sa(nb, 'data-au-ov-head', 'mirrored');
	var icons = (window.__auroraNet && window.__auroraNet.icons) || {}, strong = nh.querySelector(':scope > strong');
	var ico = ensureSpanSlot(nh, 'au-ov-iface-ico', strong || nh.firstChild);
	ico.classList.toggle('is-virtual', !!opts.isVirtual);
	var ifaceBody = icons[opts.ifaceIcon] || icons.wan || '', ifaceOk = ifaceBody ? '1' : '0';
	if (ico.getAttribute('data-au-ico-key') !== opts.ifaceIcon || ico.getAttribute('data-au-ico-ok') !== ifaceOk) {
		sa(ico, 'data-au-ico-key', opts.ifaceIcon);
		sa(ico, 'data-au-ico-ok', ifaceOk);
		ico.innerHTML = ovSvg(13, ifaceBody);
	}
	var bTitle = nh.querySelector(':scope > .au-ov-band-title');
	if (opts.bandLabel) {
		if (strong) strong.classList.add('au-ov-raw-radio');
		bTitle = ensureSpanSlot(nh, 'au-ov-band-title', strong ? strong.nextSibling : null);
		if (bTitle.textContent !== opts.bandLabel) bTitle.textContent = opts.bandLabel;
	} else {
		if (strong) strong.classList.remove('au-ov-raw-radio');
		if (bTitle) bTitle.remove();
	}
	var itag = nh.querySelector(':scope > .au-ov-iface-tag'), tagVal = opts.tagRaw ? (opts.ifaceName || '') : (opts.ifaceName ? String(opts.ifaceName).toUpperCase() : '');
	if (tagVal) {
		var tagRef = opts.bandLabel ? bTitle : strong;
		itag = ensureSpanSlot(nh, 'au-ov-iface-tag', tagRef ? tagRef.nextSibling : null);
		if (itag.textContent !== tagVal) itag.textContent = tagVal;
		itag.classList.toggle('is-virtual', !!opts.isVirtual);
		if (opts.tagTone) sa(itag, 'data-au-net-tone', opts.tagTone);
		else itag.removeAttribute('data-au-net-tone');
	} else if (itag) itag.remove();

	var dpill = nh.querySelector(':scope > .au-ov-mirror-dev');
	if (opts.devName) {
		if (!dpill) { dpill = mk('span', 'au-iface-dev-pill au-ov-mirror-dev'); nh.appendChild(dpill); }
		var devBody = icons[opts.devIcon] || icons.lan || '';
		var devOk = devBody ? '1' : '0';
		if (dpill.getAttribute('data-au-ico-key') !== opts.devIcon || dpill.getAttribute('data-au-dev-name') !== opts.devName || dpill.getAttribute('data-au-ico-ok') !== devOk) {
			sa(dpill, 'data-au-ico-key', opts.devIcon);
			sa(dpill, 'data-au-dev-name', opts.devName);
			sa(dpill, 'data-au-ico-ok', devOk);
			dpill.innerHTML = ovSvg(12.5, devBody);
			var dvm = String(opts.devName).match(/^([a-zA-Z][a-zA-Z0-9_-]*)\.(\d{1,4})$/);
			if (dvm) {
				dpill.appendChild(mk('span', '', dvm[1]));
				dpill.appendChild(mk('span', 'au-vlan-tag', 'VLAN ' + dvm[2]));
			} else {
				dpill.appendChild(mk('span', '', opts.devName));
			}
		}
		if (opts.tooltip && dpill.getAttribute('title') !== opts.tooltip) dpill.setAttribute('title', opts.tooltip);
		else if (!opts.tooltip && dpill.hasAttribute('title')) dpill.removeAttribute('title');
	} else if (dpill) {
		dpill.remove();
	}
}
function enhanceOverviewIdentities(view, sectionMap) {
	var netApi = window.__auroraNet;
	if (sectionMap.network) {
		readLiveOverviewUpstreams();
		var netBoxes = sectionMap.network.querySelectorAll('.ifacebox');
		var zonesByNet = (liveUpstreams && liveUpstreams.zonesByNet) || {};
		var used4 = {}, used6 = {}, idx4 = 0, idx6 = 0;
		for (var i = 0; i < netBoxes.length; i++) {
			var nb = netBoxes[i], nh = nb.querySelector('.ifacebox-head');
			var strong = nh ? nh.querySelector(':scope > strong') : null;
			var stackTxt = strong ? (strong.textContent || '') : (nh ? (nh.textContent || '') : '');
			var isIPv6 = /ipv6/i.test(stackTxt);
			var stackAttr = isIPv6 ? 'data-au-v6-idx' : 'data-au-v4-idx';
			var origIdx = nb.hasAttribute(stackAttr) ? parseInt(nb.getAttribute(stackAttr), 10) : (isIPv6 ? idx6++ : idx4++);
			if (!nb.hasAttribute(stackAttr)) sa(nb, stackAttr, String(origIdx));
			var ipVal = kvRowVal(nb, /^(地址|address)$/i);
			var devInfo = extractDomDevInfo(nb);
			var meta = matchUpstreamMeta(isIPv6, devInfo ? devInfo.devName : '', ipVal, origIdx, isIPv6 ? used6 : used4);
			var ifaceName = (meta && meta.name) || '';
			var devName = (meta && meta.l3) || (devInfo && devInfo.devName) || '';
			var ifaceLow = ifaceName.toLowerCase();
			var zoneName = zonesByNet[ifaceLow] || (ifaceLow.indexOf('_') > 0 ? zonesByNet[ifaceLow.replace(/_[46]$/, '')] : '') || '';
			var isVirtual = !!(meta && meta.isDyn) || /_(?:4|6)$/i.test(ifaceName);
			var tone = resolveOverviewNetTone(isIPv6, ifaceName, devName, zoneName);
			var ifaceIcon = resolveLogicalIfaceIcon(ifaceName, isVirtual);
			var devIcon = resolveHardwareDevIcon(devName, meta ? meta.l3Type : '', devInfo ? devInfo.imgSrc : '', devInfo ? devInfo.rawDevRow : '');
			var tipParts = [];
			if (ifaceName) tipParts.push(ifaceName.toUpperCase() + (zoneName ? ' [' + zoneName + ']' : ''));
			if (devInfo && devInfo.rawDevRow) tipParts.push(devInfo.rawDevRow);
			nb.__auNetOrd = (netApi && netApi.netRank) ? netApi.netRank(ifaceName, devName, isIPv6) : 700;
			sa(nb, 'data-au-net-tone', tone);
			syncOvMirroredHead(nb, nh, {
				ifaceName: ifaceName,
				ifaceIcon: ifaceIcon,
				devName: devName,
				devIcon: devIcon,
				isVirtual: isVirtual,
				tooltip: tipParts.join(' · ')
			});
			if (devInfo && devName) elevateDevExtraRows(nb, devInfo);
			if (netApi && netApi.polishKV) netApi.polishKV(nb);
		}
		if (netBoxes.length > 1 && netApi && netApi.reorder)
			netApi.reorder(netBoxes, function (b) { return b.__auNetOrd; }, false);
	}
	var wifiMacMap = {}, bandCnt = { '2.4G': 0, '5G': 0, '6G': 0, 'Wi-Fi': 0 }, wifiSta = 0, dhcpCount = 0;
	if (sectionMap.wireless) {
		if (netApi && netApi.refreshWifi) netApi.refreshWifi();
		var wBoxes = sectionMap.wireless.querySelectorAll('.ifacebox');
		var langOv = (document.documentElement.getAttribute('lang') || '').trim();
		var isZh = langOv ? /^zh(?:$|[-_])/i.test(langOv) : /[\u4e00-\u9fff]/.test(document.body.textContent || '');
		var icons = (netApi && netApi.icons) || {};
		for (var w = 0; w < wBoxes.length; w++) {
			var wb = wBoxes[w], wh = wb.querySelector('.ifacebox-head');
			var active = !!(wh && wh.classList.contains('active'));
			var rawRadio = wh ? (wh.getAttribute('data-au-raw-radio') || '') : '';
			if (wh && !rawRadio) {
				var rStrong0 = wh.querySelector(':scope > strong');
				rawRadio = (rStrong0 ? rStrong0.textContent : (wh.textContent || '')).trim();
				if (rawRadio) sa(wh, 'data-au-raw-radio', rawRadio);
			}
			var hwNode = wb.querySelector('.ifacebox-body > span');
			var hwTxt = hwNode ? (hwNode.textContent || '') : '';
			var wMeta = (netApi && netApi.wifiMeta) ? netApi.wifiMeta(rawRadio, hwTxt, '') : null;
			var bandObj = (wMeta && wMeta.band) || null;
			var bandLabel = bandObj ? bandObj.label : '';
			var bandTone = bandObj ? bandObj.tone : resolveNetIdentity(rawRadio + ' ' + hwTxt).tone;
			sa(wb, 'data-au-net-tone', active ? bandTone : 'muted');
			sa(wb, 'data-au-ov-head', 'mirrored');

			var chRaw = kvRowVal(hwNode || wb, /^(信道|channel)$/i);
			var chM = chRaw.match(/^\s*(\d+)/);
			var subTag = !active ? (isZh ? '已禁用' : 'Disabled') : (chM ? ('CH ' + chM[1]) : '');

			syncOvMirroredHead(wb, wh, {
				ifaceIcon: 'wifi',
				isVirtual: !active,
				bandLabel: bandLabel,
				ifaceName: subTag,
				tagRaw: true,
				tagTone: active ? bandTone : '',
				devName: (bandLabel && rawRadio) ? rawRadio : '',
				devIcon: 'iot',
				tooltip: (bandLabel && rawRadio) ? (rawRadio + ' · ' + bandLabel) : ''
			});

			var specRows = hwNode ? hwNode.querySelectorAll(':scope > span.nowrap') : [];
			var halfSpecs = [];
			for (var sr = 0; sr < specRows.length; sr++) {
				var srSt = specRows[sr].querySelector(':scope > strong');
				var srKey = srSt ? (srSt.textContent || '').replace(/[:：]\s*$/, '').trim() : '';
				if (/^(类型|type)$/i.test(srKey)) sa(specRows[sr], 'data-au-wrow', 'wide');
				else halfSpecs.push(specRows[sr]);
			}
			for (var hs = 0; hs < halfSpecs.length; hs++) {
				if ((halfSpecs.length % 2 === 1) && hs === halfSpecs.length - 1) sa(halfSpecs[hs], 'data-au-wrow', 'wide');
				else if (halfSpecs[hs].hasAttribute('data-au-wrow')) halfSpecs[hs].removeAttribute('data-au-wrow');
			}

			var ssidBadges = wb.querySelectorAll('.ifacebox-body > div .ifacebadge');
			for (var sb = 0; sb < ssidBadges.length; sb++) {
				var badge = ssidBadges[sb];
				var dHost = null;
				for (var dc = 0; dc < badge.children.length; dc++) {
					var chEl = badge.children[dc];
					if (chEl.tagName === 'SPAN' && !chEl.classList.contains('au-rssi-bars') && !chEl.classList.contains('au-ov-ssid-bar')) {
						dHost = chEl;
						break;
					}
				}
				if (!dHost) continue;
				var dRows = dHost.querySelectorAll(':scope > span.nowrap');
				var sName = '', sMode = '', sClients = '', sEm = '', remCnt = 0, lastVis = null;
				for (var dr = 0; dr < dRows.length; dr++) {
					var rNode = dRows[dr], rSt = rNode.querySelector(':scope > strong');
					if (rNode.hasAttribute('data-au-last')) rNode.removeAttribute('data-au-last');
					if (rSt) {
						var rk = (rSt.textContent || '').replace(/[:：]\s*$/, '').trim(), rv = extractValText(rNode, rSt);
						if (/^ssid$/i.test(rk)) { sName = rv; rNode.classList.add('au-ov-ssid-hoisted'); }
						else if (/^(模式|mode)$/i.test(rk)) { sMode = rv; rNode.classList.add('au-ov-ssid-hoisted'); }
						else if (/^(关联数|clients?|assoc)/i.test(rk)) { sClients = rv; rNode.classList.add('au-ov-ssid-hoisted'); }
						else { rNode.classList.remove('au-ov-ssid-hoisted'); remCnt++; lastVis = rNode; }
					} else if (rNode.querySelector(':scope > em')) {
						sEm = (rNode.querySelector(':scope > em').textContent || '').trim();
						rNode.classList.add('au-ov-ssid-hoisted');
					} else {
						rNode.classList.remove('au-ov-ssid-hoisted');
						remCnt++;
						lastVis = rNode;
					}
				}
				if (lastVis) sa(lastVis, 'data-au-last', '1');
				dHost.classList.toggle('au-ov-ssid-details-empty', remCnt === 0);
				if (sName || sEm) {
					var sBar = badge.querySelector(':scope > .au-ov-ssid-bar');
					if (!sBar) {
						sBar = mk('div', 'au-ov-ssid-bar');
						var sLeft = mk('div', 'au-ov-ssid-left');
						sLeft.appendChild(mk('span', 'au-ov-ssid-name', sName));
						sBar.appendChild(sLeft);
						sBar.appendChild(mk('div', 'au-ov-ssid-meta'));
						badge.insertBefore(sBar, badge.firstChild);
					}
					var leftSlot = sBar.querySelector(':scope > .au-ov-ssid-left');
					var rssiNode = badge.querySelector(':scope > .au-rssi-bars');
					if (rssiNode && leftSlot) leftSlot.insertBefore(rssiNode, leftSlot.firstChild);
					var sSig = sName + '|' + (sEm ? 'muted' : bandTone) + '|' + sMode + '|' + (sEm || sClients);
					if (sBar.getAttribute('data-au-sig') !== sSig) {
						sa(sBar, 'data-au-sig', sSig);
						var nmEl = leftSlot && leftSlot.querySelector(':scope > .au-ov-ssid-name');
						if (nmEl && nmEl.textContent !== sName) nmEl.textContent = sName;
						var metaBox = sBar.querySelector(':scope > .au-ov-ssid-meta');
						if (metaBox) {
							metaBox.textContent = '';
							if (sMode) metaBox.appendChild(mk('span', 'au-ov-ssid-chip', sMode));
							if (sEm) {
								metaBox.appendChild(mk('span', 'au-ov-ssid-chip is-down', sEm));
							} else if (sClients) {
								var cTxt = isZh ? (sClients + ' 关联') : (sClients + (sClients === '1' ? ' client' : ' clients'));
								var cEl = mk('span', 'au-ov-ssid-chip is-clients', cTxt);
								sa(cEl, 'data-au-net-tone', bandTone);
								metaBox.appendChild(cEl);
							}
						}
					}
				}
			}

			if (netApi && netApi.polishKV) netApi.polishKV(wb);
		}
		var staRows = sectionMap.wireless.querySelectorAll('.table ' + ROW_SEL);
		for (var s = 0; s < staRows.length; s++) {
			var tds = staRows[s].querySelectorAll(CELL_SEL);
			if (tds.length < 3) continue;
			var netTxt = (tds[0].textContent || '').trim();
			var macTxt = (tds[1].textContent || '').trim().toLowerCase();
			var ifM = netTxt.match(/\(([a-z0-9_.-]+)\)\s*$/i);
			var liveBand = ifM && liveIfBandMap[ifM[1].toLowerCase()];
			var regWm = (!liveBand && ifM && netApi && netApi.wifiMeta) ? netApi.wifiMeta('', '', ifM[1]) : null;
			var id = liveBand ? { tone: liveBand === '6G' ? 'violet' : (liveBand === '5G' ? 'indigo' : 'amber'), tag: liveBand } : ((regWm && regWm.band) ? { tone: regWm.band.tone, tag: regWm.band.short } : resolveNetIdentity(netTxt));
			bandCnt[bandCnt[id.tag] != null ? id.tag : 'Wi-Fi']++;
			wifiSta++;
			if (macTxt && /^[0-9a-f:]{17}$/.test(macTxt))
				wifiMacMap[macTxt] = id;
			sa(tds[0].querySelector('.ifacebadge'), 'data-au-net-tone', id.tone);
			syncHost(tds[2], id);
		}
	}
	var nowTs = Date.now();
	var macNetCache = {};
	var wmKeys = Object.keys(wifiMacMap);
	for (var wi = 0; wi < wmKeys.length && wi < 256; wi++) {
		macNetCache[wmKeys[wi]] = { tone: wifiMacMap[wmKeys[wi]].tone, tag: wifiMacMap[wmKeys[wi]].tag, ts: nowTs, src: 'wifi' };
	}
	if (sectionMap.dhcp) {
		var dhcpTables = sectionMap.dhcp.querySelectorAll('.table');
		var dhcpHosts = dhcpTables.length ? dhcpTables : [ sectionMap.dhcp ];
		for (var dt = 0; dt < dhcpHosts.length; dt++) {
			var tblRows = dhcpHosts[dt].querySelectorAll(ROW_SEL);
			dhcpCount += tblRows.length;
			for (var d = 0; d < tblRows.length; d++) {
				var row = tblRows[d], dtds = row.querySelectorAll(CELL_SEL);
				if (dtds.length < 3) { row.__auLeaseOrd = 5; continue; }
				var dMac = '';
				for (var c = 1; c < dtds.length; c++) {
					var mm = (dtds[c].textContent || '').trim().match(/([0-9a-f]{2}(?::[0-9a-f]{2}){5})/i);
					if (mm) { dMac = mm[1].toLowerCase(); break; }
				}
				var dId = (dMac && wifiMacMap[dMac]) ? wifiMacMap[dMac] : { tone: 'emerald', tag: 'LAN' };
				if (dMac && !macNetCache[dMac]) macNetCache[dMac] = { tone: dId.tone, tag: dId.tag, ts: nowTs, src: 'lan' };
				if (netApi && netApi.syncChip) netApi.syncChip(dtds[0], dId);
				row.__auLeaseOrd = (netApi && netApi.leaseRank) ? netApi.leaseRank(dId.tag) : 0;
			}
			if (tblRows.length > 1 && netApi && netApi.reorder)
				netApi.reorder(tblRows, function (r) { return r.__auLeaseOrd; }, true);
		}
	}
	if (Object.keys(macNetCache).length && window.__auroraNet && window.__auroraNet.macStore) {
		window.__auroraNet.macStore(macNetCache, { replaceWifi: wmKeys.length > 0 });
	}
	return { bandCnt: bandCnt, wifiSta: wifiSta, dhcpRows: dhcpCount };
}
var SYS_ROWS = [
	['hostname', /^(hostname|主机名)$/i],
	['model', /^(model|device\s*model|设备型号|型号)$/i],
	['arch', /^(architecture|架构)$/i],
	['target', /^(target\s*platform|目标平台)$/i],
	['kernel', /kernel|内核/i],
	['firmware', /firmware|固件/i],
	['time', /^(local\s*time|本地时间|系统时间)$/i],
	['uptime', /uptime|运行时间|已稳定运行|已运行时长|已运行/i],
	['temp', /temp|温度/i],
	['cpu', /cpu\s*(usage|load|使用率|占用)/i],
	['load', /^(load(\s*average)?|平均负载|系统负载)$/i],
	['author', /author|编译/i]
];
var SYS_RANK_3 = { hostname: 0, model: 1, arch: 2, target: 3, firmware: 4, kernel: 5, time: 6, uptime: 7, cpu: 8, load: 9, temp: 10, other: 90, author: 99 };
var SYS_RANK_12 = Object.assign({}, SYS_RANK_3, { cpu: 6, load: 7, temp: 8, uptime: 9, time: 10 });
function classifySysRow(label) {
	var t = String(label || '').replace(/[:：]\s*$/, '').trim();
	for (var i = 0; i < SYS_ROWS.length; i++) {
		if (SYS_ROWS[i][1].test(t)) return SYS_ROWS[i][0];
	}
	return 'other';
}
function buildFirmwareTiers(raw) {
	var out = [], s = String(raw || '').trim();
	if (!s) return out;
	var add = function (v) { v = String(v || '').trim(); if (v && out.indexOf(v) < 0) out.push(v); };
	add(s);
	var m = s.match(/^(.*?)\s*\/\s*LuCI\b(.*)$/i);
	if (m) {
		var l = m[1].trim(), pm = m[2].match(/(\([^()]*\))\s*$/);
		if (l && pm) add(l + ' ' + pm[1]);
		if (l) add(l);
		if (/\s*\([^()]*\)\s*$/.test(l)) add(l.replace(/\s*\([^()]*\)\s*$/, ''));
	} else if (/\s*\([^()]*\)\s*$/.test(s)) {
		add(s.replace(/\s*\([^()]*\)\s*$/, ''));
	}
	return out;
}
function fitFirmwareRow(row) {
	var cells = row && row.children;
	if (!cells || cells.length < 2) return;
	var lbl = cells[0], val = cells[cells.length - 1];
	if (val.querySelector('a,button,input,select')) return;
	var cur = (val.textContent || '').trim();
	if (!cur) return;
	if (val.getAttribute('data-au-fw-applied') !== cur) {
		sa(val, 'data-au-fw-raw', cur);
		val.title = cur;
	}
	var raw = val.getAttribute('data-au-fw-raw') || cur;
	if (val.title !== raw) val.title = raw;
	var tiers = buildFirmwareTiers(raw);
	if (!tiers.length) return;
	if (row.clientWidth <= 0) {
		if (cur !== raw) val.textContent = raw;
		sa(val, 'data-au-fw-applied', raw);
		return;
	}
	var gap = parseFloat(getComputedStyle(row).columnGap || getComputedStyle(row).gap) || 12;
	var avail = Math.floor(row.clientWidth - lbl.getBoundingClientRect().width - gap - 2);
	var pick = tiers[tiers.length - 1];
	for (var i = 0; i < tiers.length; i++) {
		val.textContent = tiers[i];
		if (val.scrollWidth <= val.clientWidth + 1 && (avail <= 0 || val.scrollWidth <= avail + 1)) {
			pick = tiers[i];
			break;
		}
	}
	if (val.textContent !== pick) val.textContent = pick;
	sa(val, 'data-au-fw-applied', pick);
}
function polishSystemCard(sec) {
	var tbl = sec && sec.querySelector('.table, table');
	if (!tbl) return;
	var g = tbl.querySelector(':scope > tbody') || tbl;
	var raw = Array.prototype.filter.call(g.children, function (el) { return el.classList.contains('tr') || el.tagName === 'TR'; });
	if (!raw.length) return;
	var cols = window.matchMedia && window.matchMedia('(min-width: 1400px) and (min-aspect-ratio: 175/100)').matches
		? 3
		: (window.matchMedia && window.matchMedia('(min-width: 1024px)').matches ? 2 : 1);
	var rankMap = (cols === 3) ? SYS_RANK_3 : SYS_RANK_12;
	var sorted = raw.map(function (r, idx) {
		var f = r.children[0], key = classifySysRow(f ? f.textContent : '');
		if (r.getAttribute('data-au-sys-row') !== key) sa(r, 'data-au-sys-row', key);
		return { r: r, rank: rankMap[key] != null ? rankMap[key] : 90, key: key, idx: idx };
	}).sort(function (a, b) { return (a.rank - b.rank) || (a.idx - b.idx); });
	for (var j = 0; j < sorted.length; j++) {
		var ref = g.children[j] || null;
		if (sorted[j].r !== ref) g.insertBefore(sorted[j].r, ref);
	}
	var rc = Math.max(1, Math.ceil(sorted.length / cols));
	if (cols > 1) {
		if (g.style.getPropertyValue('--au-sys-rows') !== String(rc)) g.style.setProperty('--au-sys-rows', String(rc));
	} else if (g.style.getPropertyValue('--au-sys-rows')) {
		g.style.removeProperty('--au-sys-rows');
	}
	for (var k = 0; k < sorted.length; k++) {
		var el = sorted[k].r;
		if ((cols === 1) ? (k === sorted.length - 1) : (((k + 1) % rc === 0) || (k === sorted.length - 1))) sa(el, 'data-au-sys-last', '1');
		else el.removeAttribute('data-au-sys-last');
		if (sorted[k].key === 'firmware') fitFirmwareRow(el);
	}
}
function polishOverview() {
	var view = document.getElementById('view');
	if (!view)
		return;
	var scope = view.querySelector(':scope > .sb-scene.active') || view;
	if (scope !== view && !/^admin-status(-overview)?$/.test(document.body.getAttribute('data-page') || ''))
		return;
	var sectionMap = enhanceSectionHeadings(scope);
	enhancePorts(scope);
	var clientStats = enhanceOverviewIdentities(scope, sectionMap);
	updateHeroBento(scope, sectionMap, clientStats);
	polishSystemCard(sectionMap.system);
}
return baseclass.extend({
	__init__: function () {
		var view = document.getElementById('view');
		var target = view || document.getElementById('maincontent') || document.body;
		var obsOpts = { childList: true, subtree: true, characterData: true };
		var observer = null;
		var pending = false;
		var runGuarded = function (fn) {
			if (observer) observer.disconnect();
			try {
				fn();
			} finally {
				if (observer) {
					observer.takeRecords();
					if (target) observer.observe(target, obsOpts);
				}
			}
		};
		portFitGuard = runGuarded;
		var run = function () {
			pending = false;
			runGuarded(polishOverview);
		};
		var schedule = function () {
			if (!pending) {
				pending = true;
				Promise.resolve().then(run);
			}
		};
		var resizeRaf = 0, raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : function (fn) { return setTimeout(fn, 60); };
		window.addEventListener('resize', function () {
			if (!resizeRaf) resizeRaf = raf(function () { resizeRaf = 0; schedule(); });
		});
		if (typeof MutationObserver === 'function' && target) {
			observer = new MutationObserver(schedule);
			observer.observe(target, obsOpts);
		}
		window.addEventListener('aurora:net-ready', schedule);
		window.addEventListener('aurora:wifi-ready', schedule);
		schedule();
	}
});
