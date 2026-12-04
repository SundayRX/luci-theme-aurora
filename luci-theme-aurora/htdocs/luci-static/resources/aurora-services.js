'use strict';
'require baseclass';
/* Aurora Services Pages Enhancer — Copyright (C) 2026 SundayRX — Apache-2.0 */
function pg() { return window.__auroraPage || {}; }
function netApi() { return window.__auroraNet || {}; }
function tx(el) { return el ? (el.textContent || '').trim() : ''; }
function sa(el, k, v) { if (el && el.getAttribute(k) !== v) el.setAttribute(k, v); }
function mkEl(tag, cls, txt) {
	var el = document.createElement(tag);
	if (cls) el.className = cls;
	if (txt != null) el.textContent = txt;
	return el;
}
function isZhDoc() { return pg().isZhDoc ? pg().isZhDoc() : false; }
function resolveNet(rawText) { return netApi().resolve ? netApi().resolve(rawText) : { tone: 'emerald', tag: 'LAN', icon: 'lan' }; }
function syncChip(host, id) {
	if (netApi().syncChip) return netApi().syncChip(host, id);
	if (!host || !id) return;
	var ch = host.querySelector(':scope > .au-net-chip'), t = id.tone || 'emerald', g = id.tag || 'LAN';
	if (!ch) { ch = mkEl('span', 'au-net-chip', g); ch.setAttribute('data-au-net-tone', t); host.insertBefore(ch, host.firstChild); }
	else if (ch.getAttribute('data-au-net-tone') !== t || ch.textContent !== g) { ch.setAttribute('data-au-net-tone', t); ch.textContent = g; }
}
function macNetStore(updates, opts) { return netApi().macStore ? netApi().macStore(updates, opts) : {}; }
function resolveWifiBand(wn, wdev) {
	var band = (wn && wn.iwinfo && wn.iwinfo.band) ||
		(wdev && typeof wdev.get === 'function' ? wdev.get('band') : '') ||
		(wdev && typeof wdev.getOption === 'function' ? wdev.getOption('band') : '') || '';
	var api = netApi(), ifn = wn && wn.getIfname ? wn.getIfname() : '';
	var bm = api.classifyBand ? api.classifyBand({
		freq: wn && typeof wn.getFrequency === 'function' ? wn.getFrequency() : null,
		band: band,
		name: ifn
	}) : null;
	return bm ? { tone: bm.tone, tag: bm.short, icon: 'wifi' }
		: resolveNet([ ifn, wn && wn.getSSID ? wn.getSSID() : '' ].join(' '));
}

var nlbwWifiLookupState = 'idle';
var nlbwWifiLookupTs = 0;
var nlbwLiveWifiMacs = null;
var lastNlbwPage = '';
var nlbwDetailBound = false;
var nlbwDetailCloseTimer = null;
var NLBW_OK_TTL = 300000;
var NLBW_ERR_RETRY = 15000;
var NLBW_PAL = '4f6ef7,6d87ff,8da2ff 0ea5e9,38bdf8,7dd3fc 10b981,34d399,6ee7b7 8b5cf6,a78bfa,c4b5fd f59e0b,fbbf24,fcd34d f43f5e,fb7185,fda4af 14b8a6,2dd4bf,5eead4 3b82f6,60a5fa,93c5fd fb923c,fdba74,fed7aa ec4899,f472b6,f9a8d4 6366f1,818cf8,a5b4fc 64748b,94a3b8,cbd5e1'.split(' ');
var nlbwCharts = [];
var nlbwChartWatchInit = false;
var nlbwThemeObs = null;

function resetNlbw(p) {
	lastNlbwPage = p || '';
	nlbwWifiLookupState = 'idle';
	nlbwWifiLookupTs = 0;
	nlbwLiveWifiMacs = null;
}
function repositionNlbwDetail(tooltip, anchor) {
	if (!tooltip) return;
	var page = document.body ? (document.body.getAttribute('data-page') || '') : '';
	if (page.indexOf('admin-services-nlbw') !== 0 || !tooltip.querySelector(':scope > .head')) {
		tooltip.classList.remove('au-nlbw-detail');
		return;
	}
	tooltip.classList.add('au-nlbw-detail');
	var head = tooltip.querySelector(':scope > .head');
	if (head) {
		var kpis = head.querySelectorAll('.kpi > ul > li');
		var visKpis = 0;
		for (var i = 0; i < kpis.length; i++) {
			if (kpis[i].style.display && kpis[i].style.display !== 'none') visKpis++;
		}
		head.classList.toggle('is-no-kpi', visKpis === 0);
	}
	var directTbl = tooltip.querySelector(':scope > .table');
	if (directTbl) {
		var wrap = mkEl('div', 'au-nlbw-dtbl-wrap');
		tooltip.insertBefore(wrap, directTbl);
		wrap.appendChild(directTbl);
	}
	var docEl = document.documentElement;
	var vw = window.innerWidth || (docEl && docEl.clientWidth) || 1024;
	var vh = window.innerHeight || (docEl && docEl.clientHeight) || 768;
	var pad = 16;
	var tw = tooltip.offsetWidth || Math.min(650, vw - pad * 2);
	var th = tooltip.offsetHeight || 320;
	var left = Math.max(pad, Math.round((vw - tw) / 2));
	var top = pad;
	if (anchor && typeof anchor.getBoundingClientRect === 'function') {
		var ar = anchor.getBoundingClientRect();
		if (ar.right + tw <= vw - pad)
			left = Math.max(pad, ar.right - 2);
		else if (ar.left - tw >= pad)
			left = Math.min(vw - tw - pad, ar.left - tw + 2);
		else
			left = Math.max(pad, Math.round((vw - tw) / 2));
		top = Math.max(pad, Math.min(vh - th - pad, ar.top - 24));
	}
	tooltip.style.left = Math.round(left) + 'px';
	tooltip.style.top = Math.round(top) + 'px';
}
function bindNlbwDetailTooltip() {
	if (nlbwDetailBound) return;
	nlbwDetailBound = true;
	document.addEventListener('tooltip-open', function (ev) {
		if (nlbwDetailCloseTimer) {
			clearTimeout(nlbwDetailCloseTimer);
			nlbwDetailCloseTimer = null;
		}
		var tip = ev.target;
		var anchor = ev.detail && ev.detail.target;
		Promise.resolve().then(function () { repositionNlbwDetail(tip, anchor); });
		requestAnimationFrame(function () { repositionNlbwDetail(tip, anchor); });
	});
	document.addEventListener('tooltip-close', function (ev) {
		var tip = ev.target;
		if (nlbwDetailCloseTimer) clearTimeout(nlbwDetailCloseTimer);
		nlbwDetailCloseTimer = setTimeout(function () {
			if (tip) tip.classList.remove('au-nlbw-detail');
		}, 260);
	});
}
function nlbwColorAt(i, dark, isEmpty) {
	if (isEmpty) return dark ? ['#273145', '#334155'] : ['#e2e8f0', '#cbd5e1'];
	var c = NLBW_PAL[i % NLBW_PAL.length].split(',');
	return dark ? ['#' + c[1], '#' + c[2]] : ['#' + c[0], '#' + c[1]];
}
function tagNlbwLabel(lbl, color) {
	if (!Array.isArray(lbl)) return;
	try {
		Object.defineProperty(lbl, '__auColor', { value: color, writable: true, configurable: true });
	} catch (_) { lbl.__auColor = color; }
}
function isNlbwEmpty(list, key) {
	return list.length === 1 && String((list[0] && list[0][key]) || '').toLowerCase() === '#cccccc';
}
function isNlbwDark() {
	return !!(document.documentElement && document.documentElement.classList.contains('au-dark'));
}
function clearNlbwRowHi() {
	var old = document.querySelectorAll('[data-au-pie-hi="1"]');
	for (var i = 0; i < old.length; i++) {
		old[i].removeAttribute('data-au-pie-hi');
		old[i].style.removeProperty('--au-row-hi');
	}
}
function resolveNlbwSliceColor(tooltip) {
	if (!tooltip) return '#4f6ef7';
	if (Array.isArray(tooltip.text) && tooltip.text.__auColor) return tooltip.text.__auColor;
	var cvs = tooltip.chart && tooltip.chart.canvas;
	var inst = cvs && cvs.__auChart;
	if (inst && Array.isArray(inst.segments)) {
		for (var i = 0; i < inst.segments.length; i++) {
			if (inst.segments[i].label === tooltip.text && inst.segments[i].fillColor)
				return inst.segments[i].fillColor;
		}
	}
	return '#4f6ef7';
}
function formatNlbwTooltip(tipEl, tooltip) {
	if (!tipEl) return;
	tipEl.className = 'au-pie-tip ' + (tooltip.yAlign || 'above');
	var isArr = Array.isArray(tooltip.text);
	var rawStr = String(isArr ? tooltip.text[0] : (tooltip.text || '')).trim();
	var cellEl = isArr && tooltip.text[1] && tooltip.text[1].nodeType === 1 ? tooltip.text[1] : null;
	var row = cellEl && cellEl.closest ? cellEl.closest('.tr, tr') : null;
	var sliceColor = resolveNlbwSliceColor(tooltip);
	clearNlbwRowHi();
	if (row) {
		row.style.backgroundColor = '';
		row.setAttribute('data-au-pie-hi', '1');
		row.style.setProperty('--au-row-hi', sliceColor);
		tipEl.row = row;
	}
	var m = rawStr.match(/^([\s\S]+?):\s+([^:]+)$/);
	var keyPart = m ? m[1].trim() : rawStr;
	var valPart = m ? m[2].trim() : '';
	var hostRaw = cellEl ? (cellEl.getAttribute('title') || cellEl.textContent || '').trim() : '';
	if (hostRaw === '-' || hostRaw === '其他' || /^other$/i.test(hostRaw)) hostRaw = '';
	var chipEl = row ? row.querySelector('.au-net-chip') : null;
	var netTag = chipEl ? (chipEl.textContent || '').trim() : '';
	var netTone = chipEl ? (chipEl.getAttribute('data-au-net-tone') || '') : '';

	tipEl.textContent = '';
	var hd = mkEl('div', 'au-pie-tip-hd');
	var sw = mkEl('span', 'au-pie-tip-sw');
	sw.style.background = sliceColor;
	hd.appendChild(sw);

	var title = mkEl('span', 'au-pie-tip-title');
	var primary = hostRaw || keyPart;
	var isMono = !hostRaw && /^[0-9a-f:.-]+$/i.test(primary);
	title.appendChild(mkEl('span', isMono ? 'au-pie-tip-name is-mono' : 'au-pie-tip-name', primary));
	if (netTag) {
		var tagEl = mkEl('span', 'au-pie-tip-tag', netTag);
		if (netTone) tagEl.setAttribute('data-au-net-tone', netTone);
		title.appendChild(tagEl);
	}
	hd.appendChild(title);
	var cu = netApi().cleanUnits;
	var cleanVal = valPart && cu ? cu(valPart) : valPart;
	if (cleanVal) hd.appendChild(mkEl('span', 'au-pie-tip-val', cleanVal));
	tipEl.appendChild(hd);
	if (hostRaw && keyPart && hostRaw !== keyPart) {
		tipEl.appendChild(mkEl('div', 'au-pie-tip-sub', keyPart));
	}
}
function wrapNlbwTooltipFn(fn) {
	if (typeof fn !== 'function' || fn.__auWrapped) return fn;
	var wrapped = function (tooltip) {
		fn.call(this, tooltip);
		var tipEl = document.getElementById('chartjs-tooltip');
		if (!tooltip) {
			clearNlbwRowHi();
			if (tipEl && tipEl.row) tipEl.row.style.backgroundColor = '';
			return;
		}
		formatNlbwTooltip(tipEl, tooltip);
	};
	wrapped.__auWrapped = true;
	return wrapped;
}
function nlbwStroke(dark) { return dark ? '#181f2e' : '#f8fafc'; }
function nlbwChartOpts(dark, many) {
	return { percentageInnerCutout: 62, segmentShowStroke: many, segmentStrokeWidth: 2, segmentStrokeColor: nlbwStroke(dark) };
}
function styleNlbwChartInstance(inst) {
	if (!inst || !Array.isArray(inst.segments)) return;
	var dark = isNlbwDark(), stroke = nlbwStroke(dark), showStroke = inst.segments.length > 1;
	if (inst.options) Object.assign(inst.options, nlbwChartOpts(dark, showStroke));
	if (inst.chart && inst.chart.width && inst.chart.height) {
		inst.outerRadius = (Math.min(inst.chart.width, inst.chart.height) - (showStroke ? 1 : 0)) / 2;
	}
	var innerR = inst.outerRadius ? (inst.outerRadius / 100) * 62 : 0;
	for (var i = 0; i < inst.segments.length; i++) {
		var seg = inst.segments[i];
		var ent = nlbwColorAt(i, dark, inst.__auIsEmpty);
		seg.fillColor = ent[0];
		seg.highlightColor = ent[1];
		seg.showStroke = showStroke;
		seg.strokeWidth = 2;
		seg.strokeColor = stroke;
		if (inst.outerRadius) {
			seg.outerRadius = inst.outerRadius;
			seg.innerRadius = innerR;
		}
		if (typeof seg.save === 'function') {
			seg.save();
		} else if (seg._saved) {
			seg._saved.fillColor = ent[0];
			seg._saved.strokeColor = stroke;
		}
		tagNlbwLabel(seg.label, ent[0]);
	}
	if (typeof inst.draw === 'function') inst.draw(1);
	else if (typeof inst.update === 'function') inst.update();
}
function registerNlbwChart(inst, canvas) {
	if (!inst || !canvas) return;
	nlbwCharts = nlbwCharts.filter(function (r) { return r && document.body.contains(r.canvas) && r.inst !== inst && r.canvas !== canvas; });
	nlbwCharts.push({ inst: inst, canvas: canvas });
}
function rethemeNlbwCharts() {
	nlbwCharts = nlbwCharts.filter(function (r) { return r && document.body.contains(r.canvas); });
	nlbwCharts.forEach(function (r) { styleNlbwChartInstance(r.inst); });
}
function wrapDoughnutOn(ChartLib) {
	if (!ChartLib || !ChartLib.prototype || !ChartLib.prototype.Doughnut || ChartLib.prototype.Doughnut.__auWrapped) return;
	var origDoughnut = ChartLib.prototype.Doughnut;
	var wrappedDoughnut = function (data, opts) {
		var dark = isNlbwDark();
		var styled = [];
		var list = Array.isArray(data) ? data : [];
		var isPlaceholder = isNlbwEmpty(list, 'color');
		for (var i = 0; i < list.length; i++) {
			var item = list[i] || {};
			var copy = Object.assign({}, item);
			var ent = nlbwColorAt(i, dark, isPlaceholder);
			copy.color = ent[0];
			copy.highlight = ent[1];
			if (Array.isArray(item.label)) {
				var lblCopy = item.label.slice();
				tagNlbwLabel(lblCopy, ent[0]);
				copy.label = lblCopy;
			}
			styled.push(copy);
		}
		var nextOpts = Object.assign({}, opts, nlbwChartOpts(dark, list.length > 1), {
			animationSteps: 28,
			animationEasing: 'easeOutQuart'
		});
		var inst = origDoughnut.call(this, styled, nextOpts);
		if (inst) {
			inst.__auIsEmpty = isPlaceholder;
			inst.__auStyled = true;
			if (this && this.canvas) {
				this.canvas.__auChart = inst;
				registerNlbwChart(inst, this.canvas);
			}
		}
		return inst;
	};
	wrappedDoughnut.__auWrapped = true;
	ChartLib.prototype.Doughnut = wrappedDoughnut;
}
function patchChartLib(ChartLib) {
	if (!ChartLib) return;
	var gDef = ChartLib.defaults && ChartLib.defaults.global;
	if (gDef && !gDef.__auCustomTipHooked) {
		gDef.__auCustomTipHooked = true;
		var _curTip = typeof gDef.customTooltips === 'function' ? wrapNlbwTooltipFn(gDef.customTooltips) : gDef.customTooltips;
		try {
			Object.defineProperty(gDef, 'customTooltips', {
				configurable: true,
				enumerable: true,
				get: function () { return _curTip; },
				set: function (fn) { _curTip = wrapNlbwTooltipFn(fn); }
			});
		} catch (_) {
			if (typeof gDef.customTooltips === 'function') gDef.customTooltips = wrapNlbwTooltipFn(gDef.customTooltips);
		}
	}
	if (ChartLib.Type && typeof ChartLib.Type.extend === 'function' && !ChartLib.Type.extend.__auWrapped) {
		var origExtend = ChartLib.Type.extend;
		var wrappedExtend = function () {
			var res = origExtend.apply(this, arguments);
			wrapDoughnutOn(ChartLib);
			return res;
		};
		wrappedExtend.__auWrapped = true;
		ChartLib.Type.extend = wrappedExtend;
	}
	wrapDoughnutOn(ChartLib);
	if (ChartLib.instances) {
		for (var id in ChartLib.instances) {
			if (!Object.prototype.hasOwnProperty.call(ChartLib.instances, id)) continue;
			var ex = ChartLib.instances[id];
			if (!ex || ex.__auStyled || !Array.isArray(ex.segments) || !ex.segments.length) continue;
			ex.__auIsEmpty = isNlbwEmpty(ex.segments, 'fillColor');
			ex.__auStyled = true;
			if (ex.chart && ex.chart.canvas) {
				ex.chart.canvas.__auChart = ex;
				registerNlbwChart(ex, ex.chart.canvas);
			}
			styleNlbwChartInstance(ex);
		}
	}
}
function hookNlbwChart() {
	if (typeof window.Chart === 'function') patchChartLib(window.Chart);
	else if (!nlbwChartWatchInit) {
		nlbwChartWatchInit = true;
		var _chartVal = window.Chart;
		try {
			Object.defineProperty(window, 'Chart', {
				configurable: true,
				enumerable: true,
				get: function () { return _chartVal; },
				set: function (v) {
					_chartVal = v;
					if (typeof v === 'function') patchChartLib(v);
				}
			});
		} catch (_) {}
	}
	if (!nlbwThemeObs && typeof MutationObserver === 'function' && document.documentElement) {
		nlbwThemeObs = new MutationObserver(function () { rethemeNlbwCharts(); });
		nlbwThemeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
	}
}
function splitCellLines(cell) {
	var lines = [''];
	function walk(node) {
		for (var i = 0; i < node.childNodes.length; i++) {
			var ch = node.childNodes[i];
			if (ch.nodeType === 3) lines[lines.length - 1] += ch.nodeValue;
			else if (ch.nodeType === 1) {
				if (ch.tagName === 'BR') lines.push('');
				else walk(ch);
			}
		}
	}
	walk(cell);
	return lines.map(function (s) { return s.replace(/\s+/g, ' ').trim(); });
}
function enhanceDdnsTables(scope, pApi, rowSel, isZhS) {
	var tbls = scope.querySelectorAll('#cbi-ddns-service .table, .cbi-tblsection .table');
	var hHostTxt = isZhS ? '域名 / 解析 IP' : 'Domain / Registered IP';
	var hUpdTxt = isZhS ? '更新调度' : 'Update Schedule';
	var hActTxt = isZhS ? '操作' : 'Actions';
	var schedKeys = isZhS ? ['上次', '验证', '下次'] : ['Last', 'Check', 'Next'];
	for (var t = 0; t < tbls.length; t++) {
		var tbl = tbls[t];
		if (tbl.closest && tbl.closest('#modal_overlay')) continue;
		var hdr = tbl.querySelector(':scope > .tr.cbi-section-table-titles, :scope > .tr.table-titles, :scope > thead > .tr, :scope > tbody > .tr.cbi-section-table-titles, :scope > tbody > .tr.table-titles');
		var ths = hdr ? hdr.querySelectorAll(':scope > .th, :scope > th') : [];
		if (!tbl.querySelector('[data-name="_cfg_detail_ip"], [data-name="_cfg_update"]') && ths.length < 6) continue;
		if (!tbl.classList.contains('au-ddns-table')) tbl.classList.add('au-ddns-table');
		if (hdr) {
			var thHost = hdr.querySelector(':scope > .th[data-name="_cfg_detail_ip"]') || (ths.length >= 6 ? ths[2] : null);
			var thUpd = hdr.querySelector(':scope > .th[data-name="_cfg_update"]') || (ths.length >= 6 ? ths[4] : null);
			var thAct = hdr.querySelector(':scope > .th.cbi-section-actions') || (ths.length >= 6 ? ths[ths.length - 1] : null);
			if (thHost && (thHost.querySelector('br') || tx(thHost) !== hHostTxt)) thHost.textContent = hHostTxt;
			if (thUpd && (thUpd.querySelector('br') || tx(thUpd) !== hUpdTxt)) thUpd.textContent = hUpdTxt;
			if (thAct && tx(thAct) !== hActTxt) thAct.textContent = hActTxt;
		}
		var rows = tbl.querySelectorAll(rowSel);
		for (var r = 0; r < rows.length; r++) {
			var row = rows[r];
			if (row.classList && row.classList.contains('cbi-section-table-descr')) continue;
			var tds = row.querySelectorAll(':scope > .td, :scope > td');
			if (ths.length) {
				for (var ci = 0; ci < tds.length && ci < ths.length; ci++) {
					if (tds[ci].classList.contains('cbi-section-actions')) continue;
					var ct = tx(ths[ci]);
					if (ct) sa(tds[ci], 'data-title', ct);
				}
			}
			var stCell = row.querySelector(':scope > [data-name="_cfg_status"]') || tds[0];
			if (stCell && !stCell.querySelector(':scope > .au-ddns-st') && !stCell.querySelector('a, [id], input, select, button')) {
				var dt = tx(stCell);
				var pidM = dt.match(/^([\s\S]+?)\s*:\s*(\d+)\s*$/) || dt.match(/^(pid)\s*:?\s*(\d+)\s*$/i);
				var stLbl = pidM ? pidM[1].trim() : dt;
				if (/^pid$/i.test(stLbl)) stLbl = isZhS ? '运行中' : 'Running';
				var dSt = pApi.classifyServiceState ? pApi.classifyServiceState(stLbl, pApi.colorHintOf ? pApi.colorHintOf(stCell) : '') : null;
				if (!dSt && (pidM || /\bpid\b/i.test(dt))) dSt = 'on';
				if (dSt && pApi.makeSvcPill) {
					var stWrap = mkEl('div', 'au-ddns-st');
					stWrap.appendChild(pApi.makeSvcPill(stLbl, dSt === 'on'));
					if (pidM) stWrap.appendChild(mkEl('span', 'au-ddns-pid', 'PID ' + pidM[2]));
					stCell.textContent = '';
					stCell.appendChild(stWrap);
				}
			}
			var ipCell = row.querySelector(':scope > [data-name="_cfg_detail_ip"]') || (tds.length >= 6 ? tds[2] : null);
			if (ipCell && !ipCell.querySelector(':scope > .au-ddns-host-wrap') && !ipCell.querySelector('input, select, button')) {
				var ipLines = splitCellLines(ipCell);
				if (ipLines.length && (ipLines[0] || ipLines[1])) {
					var hostStr = ipLines[0] || '-';
					var ipStr = ipLines.length > 1 ? ipLines.slice(1).filter(Boolean).join(' · ') : '';
					var hw = mkEl('div', 'au-ddns-host-wrap');
					var hCls = 'au-ddns-host' + (/配置错误|configuration\s*error|\berror\b/i.test(hostStr) ? ' is-err' : (/^(?:-|无|无数据|未设置|no\s*data|not\s*set)$/i.test(hostStr) ? ' is-empty' : ''));
					hw.appendChild(mkEl('div', hCls, hostStr));
					if (ipStr) {
						var ipCls = 'au-ddns-ip' + (/配置错误|错误|失败|\berror\b|invalid|failed/i.test(ipStr) ? ' is-err' : (/^(?:-|无|无数据|未知|未注册|no\s*data|none|unknown|n\/a)$/i.test(ipStr) ? ' is-empty' : ''));
						hw.appendChild(mkEl('span', ipCls, ipStr));
					}
					ipCell.textContent = '';
					ipCell.appendChild(hw);
				}
			}
			var updCell = row.querySelector(':scope > [data-name="_cfg_update"]') || (tds.length >= 6 ? tds[4] : null);
			if (updCell && !updCell.querySelector(':scope > .au-ddns-sched') && !updCell.querySelector('input, select, button')) {
				var sLines = splitCellLines(updCell);
				if (sLines.length >= 2 || (sLines.length === 1 && sLines[0])) {
					var sched = mkEl('div', 'au-ddns-sched');
					for (var si = 0; si < sLines.length && si < 3; si++) {
						var sv = sLines[si].replace(/^\|\s*|\s*\|$/g, '').trim() || '-';
						var sRow = mkEl('div', 'au-ddns-sched-row');
						sRow.appendChild(mkEl('span', 'au-ddns-sched-k', schedKeys[si] || ''));
						var isMuted = /^(?:-|从未|无|无数据|禁用|已禁用|未知|已停止|未运行|未验证|never|unknown|disabled|stopped|none|n\/a|not\s+running)$/i.test(sv);
						sRow.appendChild(mkEl('span', isMuted ? 'au-ddns-sched-v is-muted' : 'au-ddns-sched-v', sv));
						sched.appendChild(sRow);
					}
					updCell.textContent = '';
					updCell.appendChild(sched);
				}
			}
		}
	}
}
function runServicesPages(root) {
	var page = document.body ? (document.body.getAttribute('data-page') || '') : '';
	var scope = (root || document).querySelector('#view .sb-scene.active') || (root || document);
	var pApi = pg(), ICO = pApi.ICO || {};
	var rowSel = pApi.ROW_SEL || '.tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder)';
	var isZhS = isZhDoc();

	if (page.indexOf('admin-services-nlbw') !== 0) {
		if (lastNlbwPage) resetNlbw('');
	} else {
		hookNlbwChart();
		bindNlbwDetailTooltip();
		var nowN = Date.now();
		if (lastNlbwPage !== page) {
			resetNlbw(page);
		} else if (nlbwWifiLookupState === 'ok' && (nowN - nlbwWifiLookupTs) > NLBW_OK_TTL) {
			nlbwWifiLookupState = 'idle';
			nlbwLiveWifiMacs = null;
		} else if (nlbwWifiLookupState === 'err' && (nowN - nlbwWifiLookupTs) > NLBW_ERR_RETRY) {
			nlbwWifiLookupState = 'idle';
		}
		var macNetMap = macNetStore();
		if (nlbwWifiLookupState === 'idle' && typeof L !== 'undefined' && L.require) {
			nlbwWifiLookupState = 'pending';
			nlbwWifiLookupTs = nowN;
			Promise.resolve(L.require('network')).then(function (net) {
				if (!net || !net.getWifiNetworks) { nlbwWifiLookupState = 'err'; nlbwWifiLookupTs = Date.now(); return; }
				return net.getWifiNetworks().then(function (wnets) {
					var hadErr = false;
					return Promise.all((wnets || []).map(function (wn) {
						if (!wn || !wn.getAssocList) return;
						var wdevP = typeof wn.getWifiDevice === 'function'
							? Promise.resolve(wn.getWifiDevice()).catch(function () { return null; })
							: Promise.resolve(null);
						return Promise.all([ wdevP, Promise.resolve(wn.getAssocList()) ]).then(function (pair) {
							return { id: resolveWifiBand(wn, pair[0]), ls: pair[1] || [] };
						}).catch(function () { hadErr = true; });
					})).then(function (grps) {
						var found = {};
						grps.forEach(function (g) {
							if (!g) return;
							g.ls.forEach(function (it) {
								var m = it && it.mac ? String(it.mac).toLowerCase() : '';
								if (/^[0-9a-f]{2}(?::[0-9a-f]{2}){5}$/.test(m))
									found[m] = { tone: g.id.tone, tag: g.id.tag, src: 'wifi' };
							});
						});
						nlbwLiveWifiMacs = hadErr ? null : found;
						nlbwWifiLookupState = hadErr ? 'err' : 'ok';
						nlbwWifiLookupTs = Date.now();
						macNetStore(found, { replaceWifi: !hadErr });
						if (document.body && (document.body.getAttribute('data-page') || '') === page) {
							runServicesPages(document);
						}
					});
				});
			}).catch(function () { nlbwWifiLookupState = 'err'; nlbwWifiLookupTs = Date.now(); });
		}
		var liveFresh = nlbwWifiLookupState === 'ok' && nlbwLiveWifiMacs && (Date.now() - nlbwWifiLookupTs) <= NLBW_OK_TTL;
		var nTbls = scope.querySelectorAll('.table');
		for (var nt = 0; nt < nTbls.length; nt++) {
			var nTbl = nTbls[nt], nId = (nTbl.id || '').toLowerCase();
			var nHdr0 = nTbl.querySelector(':scope > .tr.table-titles > .th:first-child, :scope > .tr.cbi-section-table-titles > .th:first-child, :scope > thead > tr > th:first-child');
			var canRestoreHost = nId === 'host-data' || nId === 'ipv6-data' || (nHdr0 && /^(?:host|hostname|主机|主机名|ip)/i.test(tx(nHdr0)));
			var nRows = nTbl.querySelectorAll(rowSel);
			for (var nr = 0; nr < nRows.length; nr++) {
				var ntds = nRows[nr].querySelectorAll(':scope > .td, :scope > td');
				if (ntds.length < 3) continue;
				if (canRestoreHost) {
					var tSpans = ntds[0].querySelectorAll('span[title], abbr[title]');
					for (var ts = 0; ts < tSpans.length; ts++) {
						var sp = tSpans[ts], full = (sp.getAttribute('title') || '').trim(), cur = (sp.textContent || '').trim();
						if (full && /(?:…|\.{3})$/.test(cur) && full.length > cur.length && full.indexOf(cur.replace(/(?:…|\.{3})$/, '')) === 0) {
							sp.textContent = full;
						}
					}
				}
				var macRaw = tx(ntds[1]);
				var macM = macRaw.match(/([0-9a-f]{2}(?::[0-9a-f]{2}){5})/i);
				var isOtherRow = /^(other|其他|未知|unknown|00:00:00:00:00:00)$/i.test(macRaw) ||
					(macM && macM[1] === '00:00:00:00:00:00');
				if (!macM && !isOtherRow) continue;
				var macKey = macM ? macM[1].toLowerCase() : '';
				var hostId;
				if (isOtherRow) {
					hostId = { tone: 'muted', tag: isZhS ? '其他' : 'Other' };
				} else if (liveFresh) {
					hostId = nlbwLiveWifiMacs[macKey] || { tone: 'emerald', tag: 'LAN' };
				} else if (macNetMap[macKey]) {
					hostId = macNetMap[macKey];
				} else {
					hostId = { tone: 'muted', tag: isZhS ? '未知' : 'Unknown' };
				}
				syncChip(ntds[0], hostId);
			}
			if (pApi.attachTableSearch) pApi.attachTableSearch(nTbls[nt], isZhS ? '按主机名、MAC、IP 或协议筛选…' : 'Filter by host, MAC, IP or protocol…', 6);
		}
		if (page === 'admin-services-nlbw-backup') {
			var view = scope.querySelector('#view') || scope;
			if (view && !view.querySelector('.au-nlbw-bgrid')) {
				var rawHeads = view.querySelectorAll('h5');
				if (rawHeads.length < 2) rawHeads = view.querySelectorAll(':scope > h3, :scope > div > h3, :scope > h4, :scope > div > h4');
				var heads = rawHeads.length ? Array.prototype.filter.call(rawHeads, function (h) { return h.parentNode === rawHeads[0].parentNode; }) : [];
				if (heads.length >= 2) {
					var grid = mkEl('div', 'au-nlbw-bgrid');
					heads[0].parentNode.insertBefore(grid, heads[0]);
					for (var hi = 0; hi < heads.length; hi++) {
						var card = mkEl('div', 'au-nlbw-bcard');
						var hEl = heads[hi];
						var nextP = hEl.nextElementSibling;
						card.appendChild(hEl);
						while (nextP && !/^H[1-6]$/.test(nextP.tagName) && !nextP.classList.contains('au-nlbw-bgrid')) {
							var move = nextP;
							nextP = nextP.nextElementSibling;
							card.appendChild(move);
						}
						grid.appendChild(card);
					}
				}
			}
		}
	}
	if (page.indexOf('admin-services-ddns') === 0) {
		if (pApi.elevateAll) pApi.elevateAll(scope);
		if (pApi.attachHeadIcon) pApi.attachHeadIcon(scope.querySelector('.cbi-tblsection h3'), ICO.routes || '');
		var dInfo = scope.querySelector('[data-tab="info"]:not(li)');
		if (dInfo) {
			var dEn = dInfo.querySelector('#cbi-ddns-global-_enabled .cbi-value-field > div:not(.cbi-value-description)');
			if (dEn && !dEn.classList.contains('au-svc-pill')) {
				var dEnTxt = tx(dEn);
				var dEnSt = /已停|未启用|disabled|inactive|stopped/i.test(dEnTxt) ? 'off' : (/已开启|自动运行|运行|enabled|active|running/i.test(dEnTxt) ? 'on' : '');
				if (dEnSt) { dEn.classList.add('au-svc-pill'); sa(dEn, 'data-au-svc', dEnSt); }
			}
			var dVer = dInfo.querySelector('#cbi-ddns-global-_version output');
			if (dVer) dVer.classList.add('au-ddns-code');
			var dListFld = dInfo.querySelector('#cbi-ddns-global-_services_list .cbi-value-field');
			if (dListFld && !dListFld.querySelector('.au-ddns-code')) {
				var dlOut = dListFld.querySelector('output');
				if (dlOut) dlOut.classList.add('au-ddns-code');
				else {
					for (var dc2 = 0; dc2 < dListFld.childNodes.length; dc2++) {
						var dn = dListFld.childNodes[dc2];
						if (dn.nodeType === 3 && dn.nodeValue.trim()) {
							dListFld.replaceChild(mkEl('span', 'au-ddns-code', dn.nodeValue.trim()), dn);
							break;
						}
					}
				}
			}
			var actRows = dInfo.querySelectorAll(':scope > .cbi-value[data-widget="CBI.ButtonValue"]');
			if (actRows.length) {
				var actBar = dInfo.querySelector(':scope > .au-ddns-acts') || dInfo.insertBefore(mkEl('div', 'au-ddns-acts'), actRows[0]);
				for (var ai = 0; ai < actRows.length; ai++) actBar.appendChild(actRows[ai]);
			}
		}
		enhanceDdnsTables(scope, pApi, rowSel, isZhS);
	}
	if (page.indexOf('admin-services-upnp') === 0) {
		if (pApi.elevateAll) pApi.elevateAll(scope);
		var uRows = scope.querySelectorAll('.table ' + rowSel);
		for (var ur = 0; ur < uRows.length; ur++) {
			var utds = uRows[ur].querySelectorAll(':scope > .td:not(.cbi-section-actions)');
			var actTd = utds.length >= 5 ? utds[4] : null;
			if (!actTd || actTd.querySelector('.au-svc-pill, a, [id], input, select, button') || !pApi.makeSvcPill) continue;
			var ut = tx(actTd);
			if (/^(allow|允许)$/i.test(ut)) {
				actTd.textContent = '';
				actTd.appendChild(pApi.makeSvcPill(ut, true));
			} else if (/^(deny|拒绝|禁止)$/i.test(ut)) {
				actTd.textContent = '';
				actTd.appendChild(pApi.makeSvcPill(ut, false));
			}
		}
	}
}
return baseclass.extend({
	__init__: function () {
		if (pg().observePage) pg().observePage(runServicesPages);
		else runServicesPages(document);
	}
});
