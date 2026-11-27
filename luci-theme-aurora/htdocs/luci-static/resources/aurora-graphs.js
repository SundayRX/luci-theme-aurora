'use strict';
'require baseclass';
/* Aurora Graphs — Copyright (C) 2026 SundayRX — Apache-2.0 */
var STAT_PALETTE = ['#4f6ef7', '#10b981', '#f43f5e', '#f59e0b', '#06b6d4', '#8b5cf6', '#64748b'];
var LEGACY_COLOR_MAP = {
	'#00ff00': '#10b981', '#0f0': '#10b981', '#00cc00': '#10b981',
	'#0000ff': '#4f6ef7', '#00f': '#4f6ef7',
	'#ff0000': '#f43f5e', '#f00': '#f43f5e',
	'#ffff00': '#f59e0b', '#ff0': '#f59e0b', '#ff9900': '#f59e0b',
	'#ff00ff': '#a855f7', '#f0f': '#a855f7',
	'#00ffff': '#06b6d4', '#0ff': '#06b6d4'
};
var STAT_ICONS = {
	cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 1v4m6-4v4M9 19v4m6-4v4M1 9h4m-4 6h4M19 9h4m-4 6h4"/>',
	interface: '<path d="M7 20V4M3 8l4-4 4 4m6-4v16m-4-4 4 4 4-4"/>',
	iwinfo: '<path d="M5 12.6a11 11 0 0 1 14.1 0M1.4 9a16 16 0 0 1 21.2 0M8.5 16.1a6 6 0 0 1 7 0"/><circle cx="12" cy="20" r="1"/>',
	load: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
	memory: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9v6m4-6v6m4-6v6"/>',
	thermal: '<path d="M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0z"/>',
	df: '<rect x="2" y="13" width="20" height="8" rx="2"/><path d="M5.4 5.1 2 13h20l-3.4-7.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.8 1.1z"/>',
	conntrack: '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h5a4 4 0 0 1 4 4v5M6 9v6a4 4 0 0 0 4 4h5"/>',
	other: '<path d="M3 3v18h18M18 17V9m-5 8V5m-5 12v-3"/>'
};
var statSvgSeq = 0;
var statInflight = {};
var statRefreshEpoch = 0;
var statGlobalGen = 0;
var STAT_WARMUP_DELAYS = [12000, 15000, 20000, 25000, 30000, 30000];
var statWarmupTimer = null, statWarmupTries = 0, statWarmupKey = '';
var statWarmupPendingVis = false, statWarmupVisBound = false, statWarmupLastResched = null;
function startStatFetch(url) {
	if (statInflight[url]) return statInflight[url];
	var rawP;
	try { rawP = window.fetch(url); } catch (_) { rawP = Promise.reject(); }
	var p = Promise.resolve(rawP).then(function (r) {
		if (!r || !r.ok) return null;
		return r.json();
	}).catch(function () {
		return null;
	}).then(function (res) {
		if (statInflight[url] === p) delete statInflight[url];
		return res;
	});
	statInflight[url] = p;
	return p;
}

function statEl(tag, cls, txt) {
	var e = document.createElement(tag);
	if (cls) e.className = cls;
	if (txt != null) e.textContent = txt;
	return e;
}
function statSvg(sz, body) {
	return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
}
function isZhStats() {
	var l = (document.documentElement.getAttribute('lang') || '').trim();
	return l ? /^zh(?:$|[-_])/i.test(l) : /[\u4e00-\u9fff]/.test(document.body.textContent || '');
}
function pickStatColor(raw, idx) {
	var c = String(raw || '').trim().toLowerCase();
	if (!c) return STAT_PALETTE[idx % STAT_PALETTE.length];
	return LEGACY_COLOR_MAP[c] || raw;
}
function fmtTrimmed(num, dec) {
	var s = num.toFixed(dec);
	if (dec > 0) s = s.replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1');
	if (s === '-0') s = '0';
	return s;
}
function fmtAxisVal(v, unit, compact) {
	if (v === null || v === undefined || v === '') return '—';
	var num = Number(v);
	if (!isFinite(num)) return '—';
	var u = String(unit || '').trim();
	var av = Math.abs(num);
	if (/^(?:b|bytes?)(?:\/s)?$/i.test(u) || /^bits?(?:\/s)?$/i.test(u)) {
		var isBit = /^bit/i.test(u), perSec = /\/s$/i.test(u), step = isBit ? 1000 : 1024;
		var pfxs = ['', 'K', 'M', 'G', 'T'];
		var ui = 0, n = av;
		while (n >= step && ui < pfxs.length - 1) { n /= step; ui++; }
		var dec = n >= 100 ? 0 : (n >= 10 ? 1 : 2);
		var bStr = fmtTrimmed(n, dec);
		var sgn = (num < 0 && bStr !== '0') ? '-' : '';
		return sgn + bStr + (compact ? ' ' : ' ') + pfxs[ui] + (isBit ? 'bit' : 'B') + (perSec ? '/s' : '');
	}
	var d = av >= 100 ? 0 : (av >= 10 ? 1 : 2);
	var numStr = fmtTrimmed(num, d);
	return u ? (numStr + (u === '%' ? '%' : ' ' + u)) : numStr;
}
function fmtTimeTick(ts, showDate) {
	if (!ts || isNaN(ts)) return '';
	var d = new Date(ts > 1e12 ? ts : ts * 1000);
	var pad = function (n) { return (n < 10 ? '0' : '') + n; };
	var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
	return showDate ? (pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + hm) : hm;
}
function buildSmoothPath(pts) {
	var segs = [], cur = [];
	for (var i = 0; i < pts.length; i++) {
		if (pts[i]) cur.push(pts[i]);
		else if (cur.length) { segs.push(cur); cur = []; }
	}
	if (cur.length) segs.push(cur);
	var d = [];
	for (var s = 0; s < segs.length; s++) {
		var p = segs[s];
		if (p.length === 1) continue;
		d.push('M' + p[0][0].toFixed(1) + ',' + p[0][1].toFixed(1));
		for (var j = 0; j < p.length - 1; j++) {
			var p0 = p[Math.max(0, j - 1)], p1 = p[j], p2 = p[j + 1], p3 = p[Math.min(p.length - 1, j + 2)];
			var c1x = p1[0] + (p2[0] - p0[0]) / 6;
			var c1y = p1[1] + (p2[1] - p0[1]) / 6;
			var c2x = p2[0] - (p3[0] - p1[0]) / 6;
			var c2y = p2[1] - (p3[1] - p1[1]) / 6;
			var lo = Math.min(p1[1], p2[1]), hi = Math.max(p1[1], p2[1]);
			c1y = Math.max(lo, Math.min(hi, c1y));
			c2y = Math.max(lo, Math.min(hi, c2y));
			d.push('C' + c1x.toFixed(1) + ',' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ',' + c2y.toFixed(1) + ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1));
		}
	}
	return d.join(' ');
}
function buildAreaPath(pts, basePts) {
	var line = buildSmoothPath(pts);
	if (!line) return '';
	var segs = [], cur = [];
	for (var i = 0; i < pts.length; i++) {
		if (pts[i]) cur.push({ x: pts[i][0], y: pts[i][1], by: basePts ? basePts[i][1] : pts[i][2] });
		else if (cur.length) { segs.push(cur); cur = []; }
	}
	if (cur.length) segs.push(cur);
	var areas = [];
	for (var s = 0; s < segs.length; s++) {
		var g = segs[s];
		if (g.length < 2) continue;
		var segPts = g.map(function (it) { return [it.x, it.y]; });
		var topD = buildSmoothPath(segPts);
		var bot = [];
		for (var k = g.length - 1; k >= 0; k--) {
			bot.push('L' + g[k].x.toFixed(1) + ',' + g[k].by.toFixed(1));
		}
		areas.push(topD + ' ' + bot.join(' ') + ' Z');
	}
	return areas.join(' ');
}
function normalizeRrdData(raw, pluginKey, fallbackTitle) {
	if (!raw || !Array.isArray(raw.series) || !raw.series.length) return null;
	var maxLen = 0;
	for (var i = 0; i < raw.series.length; i++) {
		var vals = Array.isArray(raw.series[i].values) ? raw.series[i].values : [];
		if (vals.length > maxLen) maxLen = vals.length;
	}
	if (maxLen < 2) return null;
	var ts = Array.isArray(raw.timestamps) && raw.timestamps.length >= maxLen ? raw.timestamps.slice(0, maxLen) : null;
	if (!ts) {
		var step = Number(raw.step) || 60;
		var start = Number(raw.start) || (Math.floor(Date.now() / 1000) - maxLen * step);
		ts = [];
		for (var t = 0; t < maxLen; t++) ts.push(start + t * step);
	}
	var series = [], maxAbs = 0;
	for (var s = 0; s < raw.series.length; s++) {
		var sr = raw.series[s], arr = Array.isArray(sr.values) ? sr.values : [];
		var sum = 0, cnt = 0, mx = -Infinity, last = null, clean = [];
		for (var j = 0; j < maxLen; j++) {
			var v = arr[j];
			var num = (v === null || v === undefined || v === '') ? null : Number(v);
			if (num !== null && !isNaN(num) && isFinite(num)) {
				clean.push(num);
				sum += num;
				cnt++;
				if (Math.abs(num) > maxAbs) maxAbs = Math.abs(num);
				if (num > mx) mx = num;
				last = num;
			} else clean.push(null);
		}
		if (!cnt) continue;
		series.push({
			name: sr.name || ('Series ' + (s + 1)),
			color: pickStatColor(sr.color, s),
			values: clean,
			avg: (sr.avg !== null && sr.avg !== undefined && sr.avg !== '' && isFinite(Number(sr.avg))) ? Number(sr.avg) : (sum / cnt),
			max: (sr.max !== null && sr.max !== undefined && sr.max !== '' && isFinite(Number(sr.max))) ? Number(sr.max) : mx,
			last: (sr.last !== null && sr.last !== undefined && sr.last !== '' && isFinite(Number(sr.last))) ? Number(sr.last) : last
		});
	}
	if (!series.length) return null;
	var plugin = raw.plugin || pluginKey || 'other';
	var title = raw.title || fallbackTitle || (plugin || 'Metric');
	var unit = String(raw.unit || '').trim();
	// collectd memory/swap/df RRD series store raw bytes while OpenWrt definitions declare vlabel "MB" without dividing in RPN.
	if ((/^(?:memory|swap|df)$/i.test(plugin) || /\bmemory\b/i.test(title)) &&
		/^(?:k|m|g)i?b(?:ytes?)?$|^megabytes?$|^kilobytes?$|^gigabytes?$/i.test(unit) &&
		maxAbs >= 1048576) {
		unit = 'B';
	}
	return {
		title: title,
		subtitle: raw.subtitle || '',
		plugin: plugin,
		unit: unit,
		stacked: !!raw.stacked,
		timestamps: ts,
		series: series
	};
}
function isEmptyRrdPayload(raw) {
	if (!raw || typeof raw !== 'object') return false;
	if (raw.error === 'no_data') return true;
	if (raw.error || !Array.isArray(raw.series) || !raw.series.length) return false;
	var maxLen = 0;
	for (var i = 0; i < raw.series.length; i++) {
		var vals = raw.series[i].values || [];
		if (vals.length > maxLen) maxLen = vals.length;
		for (var j = 0; j < vals.length; j++) {
			var v = vals[j], num = (v === null || v === undefined || v === '') ? null : Number(v);
			if (num !== null && isFinite(num)) return false;
		}
	}
	return maxLen >= 2;
}
function resolveStatTitle(t, pluginKey, rawData, zh, pPlug) {
	if (rawData && rawData.title) { var rt = String(rawData.title).trim(); if (rt) return rt; }
	var attrTtl = (t && t.getAttribute && (t.getAttribute('alt') || t.getAttribute('title') || '')).trim();
	if (attrTtl) return attrTtl;
	var tabEl = (pPlug && pPlug.hasAttribute && pPlug.hasAttribute('data-tab-title')) ? pPlug : (t && t.closest ? t.closest('[data-tab-title]') : null);
	var base = tabEl ? (tabEl.getAttribute('data-tab-title') || '').trim() : '';
	if (base) {
		var sibs = pPlug && pPlug.querySelectorAll ? pPlug.querySelectorAll('img, [data-au-rrd-json], [data-au-rrd-url]') : [];
		if (sibs.length > 1) {
			var idx = Array.prototype.indexOf.call(sibs, t), insts = ((pPlug.getAttribute('data-plugin-instance') || '').trim() || '').split('|');
			if (idx >= 0 && insts.length === sibs.length && insts[idx]) return base + (/^\d+$/.test(insts[idx]) ? ' #' : ' · ') + insts[idx];
			if (idx >= 0) return base + ' #' + (idx + 1);
		}
		return base;
	}
	return pluginKey !== 'other' ? pluginKey.toUpperCase() : (zh ? '统计图表' : 'Statistics Graph');
}
function triggerStatRefresh(activeScope, target, resched, isManual) {
	if (isManual) statWarmupTries = 0;
	if (target && target.getAttribute && (target.getAttribute('data-au-rrd-url') || '').trim()) {
		target.__auRefreshSeq = (target.__auRefreshSeq || 0) + 1;
		if (resched) resched();
		return;
	}
	if (isManual && activeScope) {
		var cards = activeScope.querySelectorAll('.au-stat-card.is-empty');
		cards.forEach(function (c) { if (!c.closest('[data-tab-active="false"]')) c.classList.add('is-refreshing'); });
		if (cards.length) setTimeout(function () {
			cards.forEach(function (c) {
				var d = c.__auTarget && c.__auTarget.__auRrdData;
				if (c.classList.contains('is-empty') && (!d || d.error !== 'pending')) c.classList.remove('is-refreshing');
			});
		}, 3500);
	}
	try {
		window.dispatchEvent(new CustomEvent('aurora:rrd-refresh', { detail: { target: target || null, manual: !!isManual } }));
		window.dispatchEvent(new Event('resize'));
	} catch (_) {}
}
function resetStatCard(card, addCls) {
	card.__auRenderedRef = card.__auRrdRendered = card.__auEmptyKey = null;
	card.__auRenderedW = 0;
	card.classList.remove('is-legacy', 'is-loading', 'is-refreshing', 'is-empty', 'is-settled');
	if (addCls) card.classList.add(addCls);
	card.innerHTML = '';
}
function mountStatCard(t, card, legCard, cls) {
	if (!card) {
		card = statEl('div', cls || 'au-stat-card');
		t.parentNode.insertBefore(card, t);
	} else if (legCard && t.parentNode && t.parentNode.closest('.au-stat-card') === card) {
		card.parentNode.insertBefore(t, card.nextSibling);
	}
	card.__auTarget = t;
	return card;
}
function clearUrlState(t, resetUrl) {
	var st = t.__auUrlState;
	if (!st) return;
	st.gen = ++statGlobalGen;
	if (resetUrl) st.url = '';
	st.status = 'idle';
	st.data = null;
}
function statHeader(pluginKey, titleText, subText) {
	var hd = statEl('div', 'au-stat-hd'), ico = statEl('span', 'au-stat-ico'), tw = statEl('div', 'au-stat-title-wrap');
	ico.innerHTML = statSvg(15, STAT_ICONS[pluginKey] || STAT_ICONS.other);
	tw.appendChild(statEl('div', 'au-stat-title', titleText));
	if (subText) tw.appendChild(statEl('div', 'au-stat-sub', subText));
	hd.appendChild(ico); hd.appendChild(tw);
	return hd;
}
function statActBtn(title, svgBody, onClick) {
	var b = statEl('button', 'au-stat-act-btn');
	b.type = 'button'; b.title = title; b.innerHTML = statSvg(14, svgBody);
	b.addEventListener('click', onClick);
	return b;
}
function openStatLightbox(nodeOrSrc, alt, dataObj) {
	var lb = document.getElementById('au-stat-lb');
	if (!lb) {
		lb = statEl('div');
		lb.id = 'au-stat-lb';
		lb.hidden = true;
		lb.setAttribute('role', 'dialog');
		lb.setAttribute('aria-modal', 'true');
		lb.addEventListener('click', function (e) { if (e.target === lb) lb.hidden = true; });
		document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !lb.hidden) lb.hidden = true; });
		document.body.appendChild(lb);
	}
	lb.innerHTML = '';
	var box = statEl('div', 'au-stat-lb-box');
	if (dataObj) {
		var tmpCard = statEl('div', 'au-stat-card');
		box.appendChild(tmpCard);
		renderVectorChart(tmpCard, dataObj, { lightbox: true });
	} else {
		var im = statEl('img', 'au-stat-lb-img');
		im.src = nodeOrSrc;
		im.alt = alt || '';
		box.appendChild(im);
	}
	lb.appendChild(box);
	lb.hidden = false;
}
function measureChartWidth(card, isLightbox) {
	if (isLightbox) return 1120;
	var body = card.querySelector('.au-stat-body');
	var avail = 0;
	if (body && body.clientWidth > 0) {
		var bcs = window.getComputedStyle ? window.getComputedStyle(body) : null;
		var bpad = bcs ? ((parseFloat(bcs.paddingLeft) || 0) + (parseFloat(bcs.paddingRight) || 0)) : 28;
		avail = Math.round(body.clientWidth - bpad);
	} else if (card.clientWidth > 0) {
		var rfs = parseFloat(window.getComputedStyle ? window.getComputedStyle(document.documentElement).fontSize : 14) || 14;
		avail = Math.round(card.clientWidth - rfs * 2);
	}
	if (!(avail > 0)) return 0;
	return Math.max(240, avail);
}
function renderVectorChart(card, data, opts) {
	var o = opts || {}, zh = isZhStats();
	var hiddenMap = card.__auHiddenMap || {};
	card.__auHiddenMap = hiddenMap;
	card.__auRrdRendered = data;
	card.__auEmptyKey = null;
	card.className = 'au-stat-card';
	var activeSeries = data.series.filter(function (s) { return !hiddenMap[s.name]; });
	if (!activeSeries.length) { hiddenMap[data.series[0].name] = false; activeSeries = [data.series[0]]; }

	card.innerHTML = '';
	var spanSecs = (data.timestamps[data.timestamps.length - 1] || 0) - (data.timestamps[0] || 0);
	var subParts = [];
	if (data.subtitle) subParts.push(data.subtitle);
	else if (spanSecs > 0) subParts.push(fmtTimeTick(data.timestamps[0], spanSecs > 86400) + ' – ' + fmtTimeTick(data.timestamps[data.timestamps.length - 1], spanSecs > 86400));
	if (data.unit) subParts.push(data.unit === 'B' ? 'Bytes' : data.unit);
	var hd = statHeader(data.plugin, data.title, subParts.join(' · '));

	var acts = statEl('div', 'au-stat-acts');
	acts.appendChild(statActBtn(zh ? '导出 SVG 图表' : 'Download SVG',
		'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
		function (ev) {
			ev.stopPropagation();
			var svgEl = card.querySelector('.au-stat-plot');
			if (!svgEl) return;
			var clone = svgEl.cloneNode(true);
			clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
			var blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' });
			var a = document.createElement('a');
			a.href = URL.createObjectURL(blob);
			a.download = (data.title || 'chart').replace(/[^\w.-]+/g, '_') + '.svg';
			document.body.appendChild(a);
			a.click();
			setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
		}));
	acts.appendChild(!o.lightbox
		? statActBtn(zh ? '放大查看' : 'Zoom', '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>', function (ev) {
			ev.stopPropagation();
			openStatLightbox(null, data.title, data);
		})
		: statActBtn(zh ? '关闭' : 'Close', '<path d="M18 6 6 18M6 6l12 12"/>', function () {
			var lb = document.getElementById('au-stat-lb');
			if (lb) lb.hidden = true;
		}));
	hd.appendChild(acts);
	card.appendChild(hd);

	var body = statEl('div', 'au-stat-body');
	var measuredW = measureChartWidth(card, o.lightbox);
	var W = measuredW || 680;
	if (!o.lightbox) card.__auRenderedW = measuredW;
	var H = o.lightbox ? 340 : 210;
	var padR = 14, padT = 14, padB = 26;
	var nPts = data.timestamps.length;

	var rawMin = Infinity, rawMax = -Infinity;
	for (var i = 0; i < nPts; i++) {
		var posSum = 0, negSum = 0, hasPos = false, hasNeg = false, hasZero = false;
		for (var s = 0; s < activeSeries.length; s++) {
			var val = activeSeries[s].values[i];
			if (val === null) continue;
			if (data.stacked) {
				if (val > 0) { posSum += val; hasPos = true; }
				else if (val < 0) { negSum += val; hasNeg = true; }
				else hasZero = true;
			} else {
				if (val > rawMax) rawMax = val;
				if (val < rawMin) rawMin = val;
			}
		}
		if (data.stacked) {
			if (hasPos) { if (posSum > rawMax) rawMax = posSum; if (posSum < rawMin) rawMin = posSum; }
			if (hasNeg) { if (negSum > rawMax) rawMax = negSum; if (negSum < rawMin) rawMin = negSum; }
			if (hasZero) { if (0 > rawMax) rawMax = 0; if (0 < rawMin) rawMin = 0; }
		}
	}
	var yMin, yMax;
	if (rawMin === Infinity || rawMax === -Infinity) {
		yMin = 0; yMax = 1;
	} else if (rawMin >= 0) {
		yMin = 0;
		yMax = rawMax > 0 ? rawMax * 1.12 : 1;
		if (/^%$/.test(data.unit) && yMax > 88 && yMax <= 115) yMax = 100;
	} else if (rawMax <= 0) {
		yMax = 0;
		yMin = rawMin < 0 ? rawMin * 1.12 : -1;
	} else {
		yMax = rawMax * 1.12;
		yMin = rawMin * 1.12;
	}
	var ySpan = (yMax - yMin) || 1;
	var hasZeroInterior = (yMin < 0 && yMax > 0);
	var maxTickChars = 0;
	for (var tg = 0; tg <= 3; tg++) {
		var tLen = fmtAxisVal(yMin + ySpan * (tg / 3), data.unit, true).length;
		if (tLen > maxTickChars) maxTickChars = tLen;
	}
	if (hasZeroInterior) {
		var zLen = fmtAxisVal(0, data.unit, true).length;
		if (zLen > maxTickChars) maxTickChars = zLen;
	}
	var padL = Math.max(58, Math.min(108, Math.round(maxTickChars * 6.6 + 14)));
	var plotW = W - padL - padR, plotH = H - padT - padB;
	var valToY = function (v) {
		var t = Math.max(0, Math.min(1, (yMax - v) / ySpan));
		return padT + t * plotH;
	};
	var zeroY = valToY(0);

	var NS = 'http://www.w3.org/2000/svg';
	var svgEl = document.createElementNS(NS, 'svg');
	svgEl.setAttribute('class', 'au-stat-plot');
	svgEl.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
	var defs = document.createElementNS(NS, 'defs');
	svgEl.appendChild(defs);

	var baseY = padT + plotH;
	for (var g = 0; g <= 3; g++) {
		var frac = g / 3, vTick = yMin + ySpan * frac, gy = valToY(vTick);
		var gl = document.createElementNS(NS, 'line');
		var isBoundaryZero = !hasZeroInterior && Math.abs(vTick) < 1e-12;
		gl.setAttribute('class', isBoundaryZero ? 'au-stat-gridline au-stat-zeroline' : 'au-stat-gridline');
		gl.setAttribute('x1', padL);
		gl.setAttribute('x2', W - padR);
		gl.setAttribute('y1', gy.toFixed(1));
		gl.setAttribute('y2', gy.toFixed(1));
		svgEl.appendChild(gl);
		if (hasZeroInterior && (g === 1 || g === 2) && Math.abs(gy - zeroY) < 16) continue;
		var yl = document.createElementNS(NS, 'text');
		yl.setAttribute('class', 'au-stat-axis-lbl');
		yl.setAttribute('x', padL - 7);
		yl.setAttribute('y', (gy + 3.5).toFixed(1));
		yl.setAttribute('text-anchor', 'end');
		yl.textContent = fmtAxisVal(vTick, data.unit, true);
		svgEl.appendChild(yl);
	}
	if (hasZeroInterior) {
		var zl = document.createElementNS(NS, 'line');
		zl.setAttribute('class', 'au-stat-zeroline');
		zl.setAttribute('x1', padL);
		zl.setAttribute('x2', W - padR);
		zl.setAttribute('y1', zeroY.toFixed(1));
		zl.setAttribute('y2', zeroY.toFixed(1));
		svgEl.appendChild(zl);
		var zLbl = document.createElementNS(NS, 'text');
		zLbl.setAttribute('class', 'au-stat-axis-lbl au-stat-zero-lbl');
		zLbl.setAttribute('x', padL - 7);
		zLbl.setAttribute('y', (zeroY + 3.5).toFixed(1));
		zLbl.setAttribute('text-anchor', 'end');
		zLbl.textContent = fmtAxisVal(0, data.unit, true);
		svgEl.appendChild(zLbl);
	}
	var showDate = spanSecs > 86400;
	var xTicks = Math.min(nPts, W < 420 ? (showDate ? 3 : 4) : 5);
	for (var xt = 0; xt < xTicks; xt++) {
		var idx = Math.round((nPts - 1) * xt / (xTicks - 1));
		var xx = padL + (plotW * idx) / (nPts - 1);
		var xl = document.createElementNS(NS, 'text');
		xl.setAttribute('class', 'au-stat-axis-lbl');
		xl.setAttribute('x', xx.toFixed(1));
		xl.setAttribute('y', H - 6);
		xl.setAttribute('text-anchor', xt === 0 ? 'start' : (xt === xTicks - 1 ? 'end' : 'middle'));
		xl.textContent = fmtTimeTick(data.timestamps[idx], showDate);
		svgEl.appendChild(xl);
	}

	var posAcc = new Array(nPts).fill(0), negAcc = new Array(nPts).fill(0), ptsBySeries = [];
	for (var si = 0; si < activeSeries.length; si++) {
		var sr = activeSeries[si], pts = [], hasPosVal = false, hasNegVal = false;
		for (var pi = 0; pi < nPts; pi++) {
			var px = padL + (plotW * pi) / (nPts - 1);
			var vRaw = sr.values[pi];
			if (vRaw === null) {
				pts.push(null);
			} else {
				if (vRaw > 0) hasPosVal = true;
				else if (vRaw < 0) hasNegVal = true;
				var py, pby;
				if (data.stacked) {
					if (vRaw < 0) {
						var vBaseN = negAcc[pi], vTopN = vBaseN + vRaw;
						negAcc[pi] = vTopN;
						py = valToY(vTopN);
						pby = valToY(vBaseN);
					} else {
						var vBaseP = posAcc[pi], vTopP = vBaseP + vRaw;
						posAcc[pi] = vTopP;
						py = valToY(vTopP);
						pby = valToY(vBaseP);
					}
				} else {
					py = valToY(vRaw);
					pby = zeroY;
				}
				pts.push([px, py, pby]);
			}
		}
		ptsBySeries.push(pts);
		var gid = 'au-sg-' + (++statSvgSeq);
		var lg = document.createElementNS(NS, 'linearGradient');
		lg.setAttribute('id', gid);
		var topOp = data.stacked ? '0.32' : '0.22';
		if (hasNegVal && !hasPosVal) {
			lg.setAttribute('x1', '0'); lg.setAttribute('y1', '1'); lg.setAttribute('x2', '0'); lg.setAttribute('y2', '0');
			var sn1 = document.createElementNS(NS, 'stop'); sn1.setAttribute('offset', '0%'); sn1.setAttribute('stop-color', sr.color); sn1.setAttribute('stop-opacity', topOp);
			var sn2 = document.createElementNS(NS, 'stop'); sn2.setAttribute('offset', '100%'); sn2.setAttribute('stop-color', sr.color); sn2.setAttribute('stop-opacity', '0.02');
			lg.appendChild(sn1); lg.appendChild(sn2);
		} else if (hasPosVal && hasNegVal) {
			lg.setAttribute('x1', '0'); lg.setAttribute('y1', '0'); lg.setAttribute('x2', '0'); lg.setAttribute('y2', '1');
			var sm1 = document.createElementNS(NS, 'stop'); sm1.setAttribute('offset', '0%'); sm1.setAttribute('stop-color', sr.color); sm1.setAttribute('stop-opacity', topOp);
			var sm2 = document.createElementNS(NS, 'stop'); sm2.setAttribute('offset', '50%'); sm2.setAttribute('stop-color', sr.color); sm2.setAttribute('stop-opacity', '0.04');
			var sm3 = document.createElementNS(NS, 'stop'); sm3.setAttribute('offset', '100%'); sm3.setAttribute('stop-color', sr.color); sm3.setAttribute('stop-opacity', topOp);
			lg.appendChild(sm1); lg.appendChild(sm2); lg.appendChild(sm3);
		} else {
			lg.setAttribute('x1', '0'); lg.setAttribute('y1', '0'); lg.setAttribute('x2', '0'); lg.setAttribute('y2', '1');
			var st1 = document.createElementNS(NS, 'stop'); st1.setAttribute('offset', '0%'); st1.setAttribute('stop-color', sr.color); st1.setAttribute('stop-opacity', topOp);
			var st2 = document.createElementNS(NS, 'stop'); st2.setAttribute('offset', '100%'); st2.setAttribute('stop-color', sr.color); st2.setAttribute('stop-opacity', '0.02');
			lg.appendChild(st1); lg.appendChild(st2);
		}
		defs.appendChild(lg);

		var areaD = buildAreaPath(pts);
		if (areaD) {
			var ap = document.createElementNS(NS, 'path');
			ap.setAttribute('d', areaD);
			ap.setAttribute('fill', 'url(#' + gid + ')');
			svgEl.appendChild(ap);
		}
		var lineD = buildSmoothPath(pts);
		if (lineD) {
			var lp = document.createElementNS(NS, 'path');
			lp.setAttribute('d', lineD);
			lp.setAttribute('fill', 'none');
			lp.setAttribute('stroke', sr.color);
			lp.setAttribute('stroke-width', '2');
			lp.setAttribute('stroke-linejoin', 'round');
			svgEl.appendChild(lp);
		}
	}

	var xhair = document.createElementNS(NS, 'line');
	xhair.setAttribute('class', 'au-stat-xhair');
	xhair.setAttribute('y1', padT);
	xhair.setAttribute('y2', baseY);
	svgEl.appendChild(xhair);
	var dots = activeSeries.map(function (sr) {
		var c = document.createElementNS(NS, 'circle');
		c.setAttribute('r', '4');
		c.setAttribute('fill', sr.color);
		c.setAttribute('stroke', '#fff');
		c.setAttribute('stroke-width', '1.8');
		c.style.opacity = '0';
		svgEl.appendChild(c);
		return c;
	});

	body.appendChild(svgEl);
	var tip = statEl('div', 'au-stat-tip');
	body.appendChild(tip);

	var updateHover = function (clientX) {
		var rect = svgEl.getBoundingClientRect();
		if (!(rect.width > 0)) return;
		var xRel = Math.max(padL, Math.min(W - padR, ((clientX - rect.left) / rect.width) * W));
		var idx = Math.round(((xRel - padL) / plotW) * (nPts - 1));
		idx = Math.max(0, Math.min(nPts - 1, idx));
		var snapX = padL + (plotW * idx) / (nPts - 1);
		xhair.setAttribute('x1', snapX.toFixed(1));
		xhair.setAttribute('x2', snapX.toFixed(1));
		xhair.classList.add('on');
		tip.innerHTML = '';
		tip.appendChild(statEl('div', 'au-stat-tip-time', fmtTimeTick(data.timestamps[idx], true)));
		for (var si = 0; si < activeSeries.length; si++) {
			var p = ptsBySeries[si][idx], c = dots[si];
			if (p) {
				c.setAttribute('cx', p[0].toFixed(1));
				c.setAttribute('cy', p[1].toFixed(1));
				c.style.opacity = '1';
			} else c.style.opacity = '0';
			var row = statEl('div', 'au-stat-tip-row');
			var kEl = statEl('span', 'au-stat-tip-k');
			var dot = statEl('span', 'au-stat-dot');
			dot.style.background = activeSeries[si].color;
			kEl.appendChild(dot);
			kEl.appendChild(document.createTextNode(activeSeries[si].name));
			row.appendChild(kEl);
			row.appendChild(statEl('strong', '', fmtAxisVal(activeSeries[si].values[idx], data.unit)));
			tip.appendChild(row);
		}
		tip.classList.add('on');
		var pxInBody = (snapX / W) * body.clientWidth;
		var tipW = tip.offsetWidth || 180;
		var left = (pxInBody + 16 + tipW > body.clientWidth) ? Math.max(8, pxInBody - tipW - 14) : (pxInBody + 14);
		tip.style.left = Math.round(left) + 'px';
	};
	var clearHover = function () {
		xhair.classList.remove('on');
		tip.classList.remove('on');
		for (var i = 0; i < dots.length; i++) dots[i].style.opacity = '0';
	};
	svgEl.addEventListener('mousemove', function (e) { updateHover(e.clientX); });
	svgEl.addEventListener('mouseleave', clearHover);
	svgEl.addEventListener('touchmove', function (e) { if (e.touches[0]) updateHover(e.touches[0].clientX); }, { passive: true });
	card.__auShowHoverAt = function (frac) {
		var rect = svgEl.getBoundingClientRect();
		var px = padL + plotW * Math.max(0, Math.min(1, frac));
		updateHover(rect.left + (px / W) * rect.width);
	};
	card.appendChild(body);

	var leg = statEl('div', 'au-stat-legend');
	data.series.forEach(function (sr) {
		var isOff = !!hiddenMap[sr.name];
		var item = statEl('button', 'au-stat-leg-item' + (isOff ? ' is-off' : ''));
		item.type = 'button';
		var d = statEl('span', 'au-stat-dot');
		d.style.background = sr.color;
		item.appendChild(d);
		item.appendChild(statEl('span', 'au-stat-leg-name', sr.name));
		item.appendChild(statEl('span', 'au-stat-leg-stat',
			(zh ? '最新 ' : 'Last ') + fmtAxisVal(sr.last, data.unit, true) +
			' · ' + (zh ? '均 ' : 'Avg ') + fmtAxisVal(sr.avg, data.unit, true) +
			' · ' + (zh ? '峰 ' : 'Max ') + fmtAxisVal(sr.max, data.unit, true)
		));
		item.addEventListener('click', function () {
			hiddenMap[sr.name] = !hiddenMap[sr.name];
			renderVectorChart(card, data, opts);
		});
		leg.appendChild(item);
	});
	card.appendChild(leg);
}
function shortenSpanLabel(txt, val) {
	var s = String(val || txt || '').trim();
	var m = s.match(/^(\d+)\s*(hour|h|day|d|week|w|month|m|year|y|min)/i);
	if (m) {
		var unit = m[2].charAt(0).toLowerCase();
		if (m[1] === '1' && unit === 'w') return '7d';
		if (m[1] === '24' && unit === 'h') return '24h';
		return m[1] + unit;
	}
	return String(txt || s).trim();
}
function renderLoadingCard(card, pluginKey, titleText, zh) {
	resetStatCard(card, 'is-loading');
	var hd = statHeader(pluginKey, titleText);
	hd.appendChild(statEl('span', 'au-stat-load-tag', zh ? '加载中…' : 'Loading…'));
	card.appendChild(hd);
	var body = statEl('div', 'au-stat-body');
	body.appendChild(statEl('div', 'au-stat-skel'));
	card.appendChild(body);
	var leg = statEl('div', 'au-stat-legend');
	leg.appendChild(statEl('span', 'au-stat-skel-pill'));
	leg.appendChild(statEl('span', 'au-stat-skel-pill'));
	card.appendChild(leg);
}
function renderEmptyCard(card, pluginKey, titleText, zh, opts) {
	var o = opts || {};
	resetStatCard(card, 'is-empty');
	card.classList.toggle('is-settled', !!o.settled);
	card.setAttribute('data-au-retryable', o.retryable ? '1' : '0');
	card.__auEmptyKey = o.key || '';

	var hd = statHeader(pluginKey, titleText, o.unit || '');
	var acts = statEl('div', 'au-stat-acts');
	var badge = statEl('span', 'au-stat-empty-badge');
	badge.innerHTML = '<span class="au-stat-empty-dot" aria-hidden="true"></span>' + (o.settled ? (zh ? '暂无数据' : 'No data') : (zh ? '采集中' : 'Collecting'));
	acts.appendChild(badge);
	hd.appendChild(acts);
	card.appendChild(hd);

	var body = statEl('div', 'au-stat-body au-stat-empty-body');
	body.innerHTML = '<svg class="au-stat-empty-svg" viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true">' +
		[24, 62, 100, 138].map(function (y) { return '<line class="au-stat-gridline" x1="12" y1="' + y + '" x2="588" y2="' + y + '"/>'; }).join('') +
		'<line class="au-stat-zeroline" x1="12" y1="164" x2="588" y2="164"/></svg>' +
		'<div class="au-stat-empty-overlay"><div class="au-stat-empty-title">' +
		(o.settled ? (zh ? '暂无采样数据' : 'No samples yet') : (zh ? '等待写入首批采样…' : 'Waiting for initial samples…')) +
		'</div><div class="au-stat-empty-desc">' +
		(o.settled ? (zh ? '请确认 collectd 已启用或点击刷新' : 'Check collectd or refresh') : (zh ? '重启后约 1–2 个周期自动切换图表' : 'Switches automatically once ready')) +
		'</div></div>';
	card.appendChild(body);

	if (o.retryable && o.onRefresh) {
		var foot = statEl('div', 'au-stat-legend au-stat-empty-foot');
		var retryBtn = statEl('button', 'au-stat-leg-item au-stat-empty-retry', zh ? '立即刷新' : 'Refresh');
		retryBtn.type = 'button';
		retryBtn.addEventListener('click', function (ev) { ev.stopPropagation(); o.onRefresh(); });
		foot.appendChild(retryBtn);
		card.appendChild(foot);
	}
}
function enhanceStatisticsGraphs(activeScope, resched, cardRo) {
	var page = document.body.getAttribute('data-page') || '';
	if (page.indexOf('admin-statistics-') !== 0) return;
	var host = document.getElementById('view') || activeScope;
	if (!host) return;
	if (host.getAttribute('data-au-stat-ready') !== '1') host.setAttribute('data-au-stat-ready', '1');
	var zh = isZhStats();

	var ctrl = activeScope.querySelector('p.controls') || activeScope.querySelector('.cbi-section > p:has(> select)');
	if (ctrl && !ctrl.querySelector('.au-stat-span-bar')) {
		var wraps = ctrl.querySelectorAll('.nowrap');
		for (var w = 0; w < wraps.length; w++) {
			var sel = wraps[w].querySelector('select'), btn = wraps[w].querySelector('.cbi-button, button');
			if (!sel) continue;
			var opts = Array.prototype.slice.call(sel.options || []);
			var isSpan = opts.length >= 3 && opts.some(function (op) { return /^(?:\d+\s*(?:min|hour|day|week|month|year)|1?[hdmwy])$/i.test((op.value || op.textContent || '').trim()); });
			if (isSpan) {
				var sbar = statEl('div', 'au-stat-span-bar');
				(function (targetSel, applyBtn) {
					opts.forEach(function (op) {
						var b = statEl('button', 'au-stat-span-btn' + (op.selected ? ' active' : ''), shortenSpanLabel(op.textContent, op.value));
						b.type = 'button';
						b.title = (op.textContent || op.value || '').trim();
						b.setAttribute('data-val', op.value);
						b.addEventListener('click', function () {
							targetSel.value = op.value;
							Array.prototype.forEach.call(sbar.children, function (x) { x.classList.toggle('active', x === b); });
							targetSel.dispatchEvent(new Event('change', { bubbles: true }));
							if (applyBtn) applyBtn.click();
						});
						sbar.appendChild(b);
					});
					targetSel.addEventListener('change', function () {
						Array.prototype.forEach.call(sbar.children, function (x) { x.classList.toggle('active', x.getAttribute('data-val') === targetSel.value); });
					});
				})(sel, btn);
				ctrl.appendChild(sbar);
			} else if (btn && !sel.__auAutoBound) {
				sel.__auAutoBound = true;
				(function (bRef) { sel.addEventListener('change', function () { bRef.click(); }); })(btn);
			}
		}
	}

	var ctrlVal = function (n) { var e = ctrl && ctrl.querySelector('select[data-name="' + n + '"]'); return e ? String(e.value || '') : ''; };
	var rVal = ctrlVal('refresh');
	var nativeAutoRefresh = !!(rVal && rVal !== '0');
	var targets = activeScope.querySelectorAll('[data-plugin] img, [data-tab] .center img, [data-name="graphs"] img, [data-au-rrd-json], [data-au-rrd-url]');
	var hasVector = false, hasPending = false, emptyTargets = [];
	for (var i = 0; i < targets.length; i++) {
		var t = targets[i], pPlug = t.closest ? t.closest('[data-plugin]') : null;
		var pluginKey = (pPlug && pPlug.getAttribute('data-plugin')) || 'other';
		var legCard = t.closest ? t.closest('.au-stat-card') : null;
		var prev = t.previousElementSibling;
		var prevCard = (prev && prev.classList && prev.classList.contains('au-stat-card') && prev.__auTarget === t) ? prev : null;
		var card = legCard || prevCard;
		var rawData = null, renderKey = null, urlPending = false;
		var hasExtData = (t.__auRrdData !== undefined && t.__auRrdData !== null);
		var isExtPending = hasExtData && typeof t.__auRrdData === 'object' && t.__auRrdData.error === 'pending';
		var jsonAttr = t.getAttribute('data-au-rrd-json');
		var urlAttr = (t.getAttribute('data-au-rrd-url') || '').trim();
		if (hasExtData) {
			clearUrlState(t);
			rawData = t.__auRrdData;
			renderKey = rawData;
		} else if (jsonAttr) {
			clearUrlState(t);
			try { rawData = JSON.parse(jsonAttr); } catch (_) { rawData = null; }
			renderKey = jsonAttr;
		} else if (urlAttr) {
			var st = t.__auUrlState || (t.__auUrlState = { url: '', gen: 0, status: 'idle', data: null, epoch: '' });
			var targetEpoch = statRefreshEpoch + ':' + (t.__auRefreshSeq || 0);
			var urlChanged = (st.url !== urlAttr);
			var needFetch = urlChanged || (st.status !== 'pending' && st.epoch !== targetEpoch);
			if (needFetch) {
				if (typeof window.fetch === 'function') {
					var reqGen = ++statGlobalGen;
					st.url = urlAttr;
					st.gen = reqGen;
					st.status = 'pending';
					st.data = null;
					st.epoch = targetEpoch;
					urlPending = true;
					(function (targetEl, u, gId, pKey) {
						startStatFetch(u).then(function (j) {
							if (!targetEl.isConnected) return;
							if (targetEl.__auRrdData !== undefined && targetEl.__auRrdData !== null) return;
							if (targetEl.getAttribute('data-au-rrd-json')) return;
							var curSt = targetEl.__auUrlState;
							if (!curSt || curSt.gen !== gId || curSt.url !== u) return;
							if ((targetEl.getAttribute('data-au-rrd-url') || '').trim() !== u) return;
							var okNorm = normalizeRrdData(j, pKey, '');
							if (okNorm) {
								curSt.status = 'ok';
								curSt.data = j;
							} else if (isEmptyRrdPayload(j)) {
								curSt.status = 'empty';
								curSt.data = j;
							} else {
								curSt.status = 'err';
								curSt.data = null;
							}
							resched();
						});
					})(t, urlAttr, reqGen, pluginKey);
				} else {
					st.url = urlAttr;
					st.gen = ++statGlobalGen;
					st.status = 'err';
					st.data = null;
					st.epoch = targetEpoch;
				}
			} else if (st.status === 'pending') {
				st.epoch = targetEpoch;
				urlPending = true;
			} else if (st.status === 'ok' || st.status === 'empty') {
				rawData = st.data;
				renderKey = st.data;
			}
		} else {
			clearUrlState(t, true);
		}
		var isVisibleTarget = !(t.closest && t.closest('[data-tab-active="false"]'));
		var norm = normalizeRrdData(rawData, pluginKey, resolveStatTitle(t, pluginKey, rawData, zh, pPlug));
		if (norm) {
			hasVector = true;
			card = mountStatCard(t, card, legCard, 'au-stat-card');
			t.hidden = true;
			if (cardRo && !card.__auRoObserved) {
				card.__auRoObserved = true;
				card.__auLastRoW = Math.round(card.clientWidth || 0);
				cardRo.observe(card);
			}
			var wantW = measureChartWidth(card, false);
			var widthChanged = wantW > 0 && (!card.__auRenderedW || Math.abs(wantW - card.__auRenderedW) >= 4);
			if (card.__auRenderedRef !== renderKey || widthChanged) {
				card.__auRenderedRef = renderKey;
				renderVectorChart(card, norm);
			} else if (card.classList.contains('is-refreshing')) {
				card.classList.remove('is-refreshing');
			}
			continue;
		}
		if (isExtPending || urlPending) {
			hasVector = true;
			if (isVisibleTarget) hasPending = true;
			if (card && !card.classList.contains('is-legacy') && !card.classList.contains('is-loading')) {
				if (card.__auRrdRendered && !card.classList.contains('is-empty')) {
					var pendW = measureChartWidth(card, false);
					if (pendW > 0 && (!card.__auRenderedW || Math.abs(pendW - card.__auRenderedW) >= 4)) {
						renderVectorChart(card, card.__auRrdRendered);
					}
				}
				card.classList.add('is-refreshing');
				if (!t.hidden) t.hidden = true;
				continue;
			}
			card = mountStatCard(t, card, legCard, 'au-stat-card is-loading');
			t.hidden = true;
			var loadTtl = resolveStatTitle(t, pluginKey, rawData, zh, pPlug);
			if (!card.classList.contains('is-loading') || !card.querySelector('.au-stat-skel')) {
				renderLoadingCard(card, pluginKey, loadTtl, zh);
			}
			continue;
		}
		if (isEmptyRrdPayload(rawData)) {
			hasVector = true;
			card = mountStatCard(t, card, legCard, 'au-stat-card is-empty');
			t.hidden = true;
			var isRetryable = !!((hasExtData && rawData && rawData.error === 'no_data') || urlAttr);
			if (isRetryable && isVisibleTarget) emptyTargets.push(t);
			var settled = !isRetryable || (statWarmupTries >= STAT_WARMUP_DELAYS.length && !nativeAutoRefresh);
			var emptyTtl = resolveStatTitle(t, pluginKey, rawData, zh, pPlug);
			var emptyUnit = rawData && rawData.unit ? (rawData.unit === 'B' ? 'Bytes' : String(rawData.unit).trim()) : '';
			var emptyKey = emptyTtl + '|' + (settled ? '1' : '0') + '|' + (isRetryable ? '1' : '0') + '|' + emptyUnit;
			if (!card.classList.contains('is-empty') || card.__auEmptyKey !== emptyKey) {
				(function (scopeRef, targetRef) {
					renderEmptyCard(card, pluginKey, emptyTtl, zh, {
						settled: settled,
						retryable: isRetryable,
						unit: emptyUnit,
						key: emptyKey,
						onRefresh: function () { triggerStatRefresh(scopeRef, targetRef, resched, true); }
					});
				})(activeScope, t);
			} else {
				card.classList.remove('is-refreshing');
				card.classList.toggle('is-settled', settled);
			}
			continue;
		}
		if (t.tagName === 'IMG' && card && card.classList.contains('is-legacy')) {
			if (t.hidden) t.hidden = false;
			continue;
		}
		if (t.tagName === 'IMG' && (!card || !card.classList.contains('is-legacy'))) {
			t.hidden = false;
			if (!card) {
				card = statEl('div', 'au-stat-card is-legacy');
				t.parentNode.insertBefore(card, t);
			} else {
				resetStatCard(card, 'is-legacy');
			}
			card.__auTarget = t;
			var ttl = resolveStatTitle(t, pluginKey, rawData, zh, pPlug);
			var hd = statHeader(pluginKey, ttl);
			var acts = statEl('div', 'au-stat-acts');
			(function (im, titleText) {
				acts.appendChild(statActBtn(zh ? '放大查看' : 'Zoom', '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>', function () {
					if (im.src) openStatLightbox(im.src, titleText);
				}));
			})(t, ttl);
			hd.appendChild(acts);
			card.appendChild(hd);
			var clip = statEl('div', 'au-stat-img-clip');
			clip.appendChild(t);
			(function (im, titleText) {
				clip.addEventListener('click', function () { if (im.src) openStatLightbox(im.src, titleText); });
			})(t, ttl);
			card.appendChild(clip);
		}
	}

	statWarmupLastResched = resched;
	if (!statWarmupVisBound && typeof document.addEventListener === 'function') {
		statWarmupVisBound = true;
		document.addEventListener('visibilitychange', function () {
			if (!document.hidden && statWarmupPendingVis && statWarmupLastResched) {
				statWarmupPendingVis = false;
				statWarmupLastResched();
			}
		});
	}
	var firstPlug = emptyTargets[0] && emptyTargets[0].closest ? emptyTargets[0].closest('[data-plugin]') : null;
	var warmupKey = ctrlVal('host') + '|' + ctrlVal('timespan') + '|' + (firstPlug ? (firstPlug.getAttribute('data-plugin') + ':' + (firstPlug.getAttribute('data-plugin-instance') || '')) : '');
	if (warmupKey !== statWarmupKey) {
		clearTimeout(statWarmupTimer);
		statWarmupTimer = null;
		statWarmupTries = 0;
		statWarmupPendingVis = false;
		statWarmupKey = warmupKey;
	}
	if (!emptyTargets.length || nativeAutoRefresh) {
		clearTimeout(statWarmupTimer);
		statWarmupTimer = null;
		if (!emptyTargets.length) statWarmupTries = 0;
		statWarmupPendingVis = false;
	} else if (!hasPending && !statWarmupTimer && statWarmupTries < STAT_WARMUP_DELAYS.length) {
		var runWarmup = function () {
			statWarmupTimer = null;
			if ((document.body.getAttribute('data-page') || '').indexOf('admin-statistics-') !== 0) { statWarmupTries = 0; return; }
			if (document.hidden) { statWarmupPendingVis = true; return; }
			if (document.activeElement && /^(SELECT|INPUT|TEXTAREA)$/i.test(document.activeElement.tagName)) { statWarmupTimer = setTimeout(runWarmup, 3000); return; }
			var rNow = ctrlVal('refresh');
			if (rNow && rNow !== '0') return;
			var urlTgtCount = 0, wayBTgt = null;
			for (var u = 0; u < emptyTargets.length; u++) {
				var ut = emptyTargets[u];
				if (!ut || !ut.isConnected) continue;
				if ((ut.getAttribute('data-au-rrd-url') || '').trim()) { ut.__auRefreshSeq = (ut.__auRefreshSeq || 0) + 1; urlTgtCount++; }
				else if (!wayBTgt) wayBTgt = ut;
			}
			if (!urlTgtCount && !wayBTgt) return;
			statWarmupTries++;
			if (urlTgtCount && resched) resched();
			if (wayBTgt) triggerStatRefresh(activeScope, wayBTgt, resched, false);
		};
		statWarmupTimer = setTimeout(runWarmup, STAT_WARMUP_DELAYS[statWarmupTries]);
	}

	var savedCols = '';
	try { savedCols = sessionStorage.getItem('aurora.stat.cols') || ''; } catch (_) {}
	var cols = (savedCols === '1' || savedCols === '2') ? savedCols : (hasVector ? '2' : '1');
	if (host.getAttribute('data-au-stat-cols') !== cols) {
		host.setAttribute('data-au-stat-cols', cols);
		resched();
	}
	if (ctrl) {
		var sw = ctrl.querySelector('.au-stat-view-sw');
		if (!sw) {
			sw = statEl('div', 'au-stat-view-sw');
			var b1 = statEl('button', 'au-stat-view-btn', zh ? '单列大图' : '1-Col'); b1.type = 'button'; b1.setAttribute('data-cols', '1');
			var b2 = statEl('button', 'au-stat-view-btn', zh ? '双列' : '2-Col'); b2.type = 'button'; b2.setAttribute('data-cols', '2');
			var setCols = function (v) {
				host.setAttribute('data-au-stat-cols', v);
				b1.classList.toggle('active', v === '1');
				b2.classList.toggle('active', v === '2');
				try { sessionStorage.setItem('aurora.stat.cols', v); } catch (_) {}
				resched();
			};
			b1.addEventListener('click', function () { setCols('1'); });
			b2.addEventListener('click', function () { setCols('2'); });
			sw.appendChild(b1); sw.appendChild(b2);
			ctrl.appendChild(sw);
		}
		var sb1 = sw.querySelector('[data-cols="1"]'), sb2 = sw.querySelector('[data-cols="2"]');
		if (sb1) sb1.classList.toggle('active', cols === '1');
		if (sb2) sb2.classList.toggle('active', cols === '2');
	}
}
return baseclass.extend({
	__init__: function () {
		var view = document.getElementById('view');
		if (!view || typeof window.ResizeObserver !== 'function')
			return;
		if ((document.body.getAttribute('data-page') || '').indexOf('admin-statistics-') === 0)
			view.setAttribute('data-au-stat-ready', '1');
		var graphs = new Map();
		var frame = null;
		var update = function () {
			frame = null;
			var pending = [];
			var svgs = view.querySelectorAll('svg');
			for (var i = 0; i < svgs.length; i++) {
				var svg = svgs[i];
				if (graphs.has(svg) || svg.hasAttribute('viewBox'))
					continue;
				var width = 0;
				var lines = svg.querySelectorAll('polyline');
				for (var j = 0; j < lines.length; j++) {
					var pts = lines[j].points;
					if (!pts) continue;
					for (var k = 0; k < pts.numberOfItems; k++) {
						var px = pts.getItem(k).x;
						if (px > width) width = px;
					}
				}
				var height = svg.clientHeight;
				if (width <= 0 || !(height > 0))
					continue;
				pending.push({ svg: svg, width: width, height: height });
			}
			for (var p = 0; p < pending.length; p++) {
				graphs.set(pending[p].svg, pending[p].width);
				pending[p].svg.setAttribute('viewBox', '0 0 ' + pending[p].width + ' ' + pending[p].height);
				pending[p].svg.setAttribute('preserveAspectRatio', 'none');
			}
			var labels = [];
			graphs.forEach(function (width, svg) {
				if (!svg.isConnected) {
					graphs.delete(svg);
					return;
				}
				var bounds = svg.getBoundingClientRect();
				if (bounds.width <= 0)
					return;
				var ratio = bounds.width / width;
				var inverse = 1 / ratio;
				var texts = svg.querySelectorAll('text');
				for (var t = 0; t < texts.length; t++) {
					var x = parseFloat(texts[t].getAttribute('x')) || 0;
					labels.push({
						text: texts[t],
						bounds: bounds,
						ratio: ratio,
						inverse: inverse,
						offset: x * (1 - inverse),
						shift: 0
					});
				}
			});
			for (var a = 0; a < labels.length; a++) {
				labels[a].text.style.transformOrigin = '0 0';
				labels[a].text.style.transform = 'translateX(' + labels[a].offset + 'px) scaleX(' + labels[a].inverse + ')';
			}
			for (var b = 0; b < labels.length; b++) {
				var tb = labels[b].text.getBoundingClientRect();
				labels[b].shift = Math.max(0, labels[b].bounds.left + 4 - tb.left) -
					Math.max(0, tb.right - labels[b].bounds.right + 4);
			}
			for (var c = 0; c < labels.length; c++) {
				if (labels[c].shift) {
					labels[c].text.style.transform =
						'translateX(' + (labels[c].offset + labels[c].shift / labels[c].ratio) + 'px) scaleX(' + labels[c].inverse + ')';
				}
			}
		};
		var enhanceChannelAnalysis = function (activeScope) {
			var pg = window.__auroraPage || {};
			var net = window.__auroraNet || {};
			var tx = pg.tx || function (el) { return el ? (el.textContent || '').trim() : ''; };
			var sa = pg.sa || function (el, k, v) { if (el && el.getAttribute(k) !== v) el.setAttribute(k, v); };
			var mkEl = pg.mkEl || statEl;
			var resolveNet = net.resolve || function () { return { tone: 'emerald' }; };
			var rowSel = pg.ROW_SEL || '.tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder)';
			var chH2 = activeScope.querySelector('#view h2, .sb-scene.active h2, h2');
			var chSec = activeScope.querySelector('#view .cbi-section, .sb-scene.active .cbi-section, .cbi-section');
			if (chH2 && chSec && !chH2.parentElement.classList.contains('cbi-title-section')) {
				var scanWrap = chSec.firstElementChild;
				var scanBtn = scanWrap && !scanWrap.querySelector('ul.cbi-tabmenu, svg, .table') ? scanWrap.querySelector('button, .cbi-button') : null;
				if (scanBtn) {
					var tSec = mkEl('div', 'cbi-title-section');
					chH2.parentNode.insertBefore(tSec, chH2);
					chH2.classList.add('cbi-title-field');
					tSec.appendChild(chH2);
					var bWrap = mkEl('div', 'cbi-title-buttons');
					bWrap.appendChild(scanBtn);
					tSec.appendChild(bWrap);
					if (!tx(scanWrap) && !scanWrap.querySelector('button, input, select'))
						scanWrap.style.display = 'none';
				}
			}
			var chTabs = activeScope.querySelectorAll('ul.cbi-tabmenu > li > a');
			for (var ct = 0; ct < chTabs.length; ct++)
				sa(chTabs[ct], 'data-au-net-tone', resolveNet(chTabs[ct].textContent || '').tone);
			var chSvgs = activeScope.querySelectorAll('#channel_graph > svg, [data-tab] > div > svg');
			var mkSvgEl = function (tag, attrs) {
				var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
				if (attrs) Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
				return el;
			};
			var localColor = '';
			for (var sv = 0; sv < chSvgs.length; sv++) {
				var svgEl = chSvgs[sv];
				var defs = svgEl.querySelector('defs') || svgEl.insertBefore(mkSvgEl('defs'), svgEl.firstChild);
				var groups = svgEl.querySelectorAll(':scope > g');
				var lblItems = [];
				for (var gi = 0; gi < groups.length; gi++) {
					var g = groups[gi];
					var polys = g.querySelectorAll(':scope > polyline');
					if (!polys.length) continue;
					var outer = polys[0];
					var main = null;
					for (var pi = 1; pi < polys.length; pi++) {
						var pst = polys[pi].getAttribute('style') || '';
						if (polys[pi].getAttribute('data-au-ch-main') === '1' || pst.indexOf('GradientVerticalCenteredBlack') !== -1 || pst.indexOf('au-chg-') !== -1) {
							main = polys[pi];
							break;
						}
					}
					var gText = g.querySelector(':scope > text');
					var rawStyle = (outer.getAttribute('style') || '') + ';' + (gText ? (gText.getAttribute('style') || '') : '');
					var cm = rawStyle.match(/stroke:\s*(#[0-9a-f]{3,8}|rgb\([^)]+\)|hsl\([^)]+\))/i)
						|| rawStyle.match(/fill:\s*(#[0-9a-f]{6})(?:[0-9a-f]{2})?/i);
					var baseColor = cm ? cm[1] : '#4f6ef7';
					if (/^#[0-9a-f]{8}$/i.test(baseColor)) baseColor = baseColor.slice(0, 7);
					if (gText) {
						var gtTxt = tx(gText);
						var isLoc = /local interface|本地接口|本机/i.test(gtTxt);
						if (isLoc && !localColor) localColor = baseColor;
						lblItems.push({ el: gText, x: parseFloat(gText.getAttribute('x')) || 0, y: parseFloat(gText.getAttribute('y')) || 0, w: Math.max(28, gtTxt.length * 6.5), loc: isLoc });
					}
					outer.classList.toggle('au-ch-wing', !!main);
					outer.classList.toggle('au-ch-single', !main);
					if (outer.style.fill !== baseColor) outer.style.fill = baseColor;
					if (outer.style.stroke !== baseColor) outer.style.stroke = baseColor;
					if (main) {
						var safeKey = 'au-chg-' + sv + '-' + baseColor.replace(/[^a-z0-9]/gi, '').toLowerCase();
						if (!defs.querySelector('#' + safeKey)) {
							var lg = mkSvgEl('linearGradient', { id: safeKey, x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
							[['0%', '0'], ['22%', '0.24'], ['50%', '0.44'], ['78%', '0.24'], ['100%', '0']].forEach(function (st) {
								lg.appendChild(mkSvgEl('stop', { offset: st[0], 'stop-color': baseColor, 'stop-opacity': st[1] }));
							});
							defs.appendChild(lg);
						}
						main.setAttribute('data-au-ch-main', '1');
						var targetFill = 'url(#' + safeKey + ')';
						if (main.style.fill !== targetFill) main.style.fill = targetFill;
						main.style.stroke = 'none';
						var pts = [];
						if (main.points && main.points.numberOfItems >= 4) {
							for (var pIdx = 0; pIdx < main.points.numberOfItems; pIdx++) {
								var spPt = main.points.getItem(pIdx);
								pts.push([ String(spPt.x), String(spPt.y) ]);
							}
						} else {
							var nums = (main.getAttribute('points') || '').match(/-?\d+(?:\.\d+)?/g) || [];
							for (var ni = 0; ni + 1 < nums.length; ni += 2)
								pts.push([ nums[ni], nums[ni + 1] ]);
						}
						if (pts.length >= 4) {
							var cap = g.querySelector(':scope > line.au-ch-cap') || g.appendChild(mkSvgEl('line', { class: 'au-ch-cap' }));
							if (cap.getAttribute('x1') !== pts[1][0] || cap.getAttribute('y1') !== pts[1][1] || cap.getAttribute('x2') !== pts[2][0]) {
								sa(cap, 'x1', pts[1][0]); sa(cap, 'y1', pts[1][1]); sa(cap, 'x2', pts[2][0]); sa(cap, 'y2', pts[2][1]);
							}
							cap.style.stroke = baseColor;
						}
						if (gText && gText.nextSibling) g.appendChild(gText);
					}
				}
				if (lblItems.length > 10) {
					lblItems.sort(function (a, b) { return (b.loc ? 1 : 0) - (a.loc ? 1 : 0) || a.y - b.y; });
					var placed = [];
					for (var li = 0; li < lblItems.length; li++) {
						var it = lblItems[li], clash = false;
						for (var pj = 0; pj < placed.length; pj++) {
							var pb = placed[pj];
							if (it.x < pb.x + pb.w + 4 && it.x + it.w + 4 > pb.x && Math.abs(it.y - pb.y) < 14) { clash = true; break; }
						}
						it.el.classList.toggle('au-ch-lbl-muted', !it.loc && clash);
						if (!clash || it.loc) placed.push(it);
					}
				}
			}
			var chRows = activeScope.querySelectorAll('.table ' + rowSel + ', .table tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder)');
			for (var cr = 0; cr < chRows.length; cr++) {
				var ctds = chRows[cr].querySelectorAll(':scope > .td, :scope > td');
				if (ctds.length < 4) continue;
				var ssidTxt = tx(ctds[1]);
				if (/local interface|本地接口|本机/i.test(ssidTxt)) {
					chRows[cr].setAttribute('data-au-ch-local', '1');
					if (!ctds[1].querySelector('.au-ch-dot') && ssidTxt.indexOf('\u2b24') === -1) {
						var ldot = mkEl('span', 'au-ch-dot');
						ldot.setAttribute('aria-hidden', 'true');
						ldot.style.background = localColor || 'var(--au-err)';
						ctds[1].insertBefore(ldot, ctds[1].firstChild);
					}
				}
				if (!ctds[2].querySelector('.au-ch-pill')) {
					var chVal = tx(ctds[2]);
					if (/^\d{1,3}$/.test(chVal)) {
						ctds[2].textContent = '';
						ctds[2].appendChild(mkEl('span', 'au-ch-pill', 'CH ' + chVal));
					}
				}
				if (!ctds[3].querySelector('.au-ch-pill')) {
					var bwTxt = tx(ctds[3]);
					var bwm = bwTxt.match(/^(\d+(?:\+\d+)?)\s*MHz(?:\s*\(.*\))?$/i);
					if (bwm) {
						ctds[3].textContent = '';
						var bwp = mkEl('span', 'au-ch-pill', bwm[1] + ' MHz');
						var bwNum = bwm[1].indexOf('+') !== -1 ? 160 : parseInt(bwm[1], 10);
						bwp.setAttribute('data-au-bw', bwNum >= 160 ? '160' : (bwNum >= 80 ? '80' : (bwNum >= 40 ? '40' : '20')));
						if (bwTxt.length > bwp.textContent.length) bwp.setAttribute('title', bwTxt);
						ctds[3].appendChild(bwp);
					}
				}
			}
		};
		var enhanceRealtime = function () {
			var page = document.body.getAttribute('data-page') || '';
			var activeScope = view.querySelector(':scope > .sb-scene.active') || view;
			if (page.indexOf('admin-statistics-') === 0) {
				enhanceStatisticsGraphs(activeScope, schedule, cardRo);
			}
			if (page === 'admin-status-channel_analysis') {
				enhanceChannelAnalysis(activeScope);
				return;
			}
			if (page.indexOf('admin-status-realtime') !== 0)
				return;
			var tabs = activeScope.querySelectorAll('ul.cbi-tabmenu > li > a');
			for (var i = 0; i < tabs.length; i++) {
				var a = tabs[i];
				var txt = (a.textContent || '').trim();
				if (!txt || !window.__auroraNet || typeof window.__auroraNet.resolve !== 'function')
					continue;
				var id = window.__auroraNet.resolve(txt);
				if (a.getAttribute('data-au-net-tone') !== id.tone)
					a.setAttribute('data-au-net-tone', id.tone);
			}
			var tables = activeScope.querySelectorAll('.table');
			for (var t = 0; t < tables.length; t++) {
				if (tables[t].querySelector('strong[style*="border-bottom"]')) {
					tables[t].classList.add('au-rt-stats');
					var brs = tables[t].querySelectorAll('.td br');
					for (var br = 0; br < brs.length; br++)
						brs[br].replaceWith(' ');
				}
			}
			if (page === 'admin-status-realtime-connections') {
				var connTbl = activeScope.querySelector('#connections');
				if (connTbl && !connTbl.previousElementSibling?.classList?.contains('au-tbl-search') && !activeScope.querySelector('#settings-row input, input[id*="filter"], input[name*="filter"]')) {
					var isZh = isZhStats();
					var sbar = document.createElement('div');
					sbar.className = 'au-tbl-search';
					var sinp = document.createElement('input');
					sinp.type = 'search';
					sinp.className = 'cbi-input-text au-tbl-search-inp';
					sinp.placeholder = isZh ? '按 IP、端口或协议筛选连接…' : 'Filter connections by IP, port or protocol…';
					var scnt = document.createElement('span');
					scnt.className = 'au-tbl-search-cnt';
					sbar.appendChild(sinp);
					sbar.appendChild(scnt);
					connTbl.parentNode.insertBefore(sbar, connTbl);
					sinp.addEventListener('input', function () {
						connTbl.setAttribute('data-au-q', (sinp.value || '').trim().toLowerCase());
						schedule();
					});
				}
				var q = connTbl ? (connTbl.getAttribute('data-au-q') || '') : '';
				var shown = 0;
				var rows = activeScope.querySelectorAll('#connections .tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder)');
				for (var r = 0; r < rows.length; r++) {
					var row = rows[r];
					var tds = row.querySelectorAll(':scope > .td');
					if (tds.length < 2) continue;
					for (var c = 0; c < 2; c++) {
						var td = tds[c];
						if (td.querySelector('.au-proto-pill, button, input, select')) continue;
						var val = (td.textContent || '').trim();
						var ok = c === 0
							? /^ipv[46]$/i.test(val)
							: /^(tcp|udp|icmpv?6?|gre|esp|ah|sctp|udplite|igmp|other|\d+)$/i.test(val);
						if (!ok) continue;
						var low = val.toLowerCase();
						var kind = low === 'tcp' ? 'tcp'
							: (low === 'udp' ? 'udp'
							: (low.indexOf('icmp') === 0 ? 'icmp'
							: (low === 'ipv6' ? 'ipv6' : 'other')));
						td.textContent = '';
						var pill = document.createElement('span');
						pill.className = 'au-proto-pill';
						pill.setAttribute('data-au-proto', kind);
						pill.textContent = val;
						td.appendChild(pill);
					}
					var hit = !q || (row.textContent || '').toLowerCase().indexOf(q) !== -1;
					row.classList.toggle('au-row-hidden', !hit);
					if (hit) shown++;
				}
				var cntEl = connTbl && connTbl.previousElementSibling ? connTbl.previousElementSibling.querySelector('.au-tbl-search-cnt') : null;
				var cntTxt = q ? (shown + ' / ' + rows.length) : String(rows.length);
				if (cntEl && cntEl.textContent !== cntTxt) cntEl.textContent = cntTxt;
			}
		};
		var obs = null;
		var obsOpts = {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: [ 'data-tab-active', 'hidden', 'points', 'data-au-rrd-url', 'data-au-rrd-json' ]
		};
		var schedule = function () {
			if (frame === null) {
				frame = requestAnimationFrame(function () {
					if (obs) obs.disconnect();
					try {
						update();
						enhanceRealtime();
					} finally {
						if (obs) {
						obs.observe(view, obsOpts);
						if (document.body) obs.observe(document.body, { attributes: true, attributeFilter: ['data-page'] });
					}
					}
				});
			}
		};
		var cardRo = new ResizeObserver(function (entries) {
			var need = false;
			for (var i = 0; i < entries.length; i++) {
				var el = entries[i].target;
				if (!el.isConnected) { cardRo.unobserve(el); continue; }
				var rw = Math.round(entries[i].contentRect ? entries[i].contentRect.width : el.clientWidth);
				if (rw > 0 && Math.abs(rw - (el.__auLastRoW || 0)) >= 4) {
					el.__auLastRoW = rw;
					need = true;
				}
			}
			if (need) schedule();
		});
		new ResizeObserver(schedule).observe(view);
		if (typeof MutationObserver === 'function') {
			obs = new MutationObserver(schedule);
			obs.observe(view, obsOpts);
			if (document.body) obs.observe(document.body, { attributes: true, attributeFilter: ['data-page'] });
		}
		window.addEventListener('aurora:rrd-data', function (ev) {
			var d = ev && ev.detail;
			if (d && d.target && d.target.nodeType === 1) {
				d.target.__auRefreshSeq = (d.target.__auRefreshSeq || 0) + 1;
			} else {
				statRefreshEpoch++;
			}
			schedule();
		});
		schedule();
	}
});
