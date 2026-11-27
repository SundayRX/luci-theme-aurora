'use strict';
'require baseclass';
/* Aurora Status Pages Enhancer — Copyright (C) 2026 SundayRX — Apache-2.0 */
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
function mkBtn(cls, txt) { var b = mkEl('button', cls, txt); b.type = 'button'; return b; }
function enhanceStatusRoutes(scope) {
	var pApi = pg(), net = netApi();
	var isZhR = pApi.isZhDoc ? pApi.isZhDoc() : false;
	var rowSel = pApi.ROW_SEL || '.tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder)';
	var ownText = net.ownText || tx;
	var resolveNet = net.resolve || function () { return { tone: 'emerald' }; };
	var badges = scope.querySelectorAll('.table .ifacebadge, .cbi-dropdown .ifacebadge');
	for (var b = 0; b < badges.length; b++) {
		var bd = badges[b];
		var bt = bd.getAttribute('data-au-dev') || ownText(bd);
		if (bt && !bd.getAttribute('data-au-dev')) bd.setAttribute('data-au-dev', bt);
		var btClean = bt.replace(/^\(([^()]+)\)$/, '$1').trim();
		sa(bd, 'data-au-net-tone', /^(lo|loopback|-)$/i.test(btClean) ? 'muted' : resolveNet(btClean).tone);
		if (pApi.decorateDeviceBadge) pApi.decorateDeviceBadge(bd);
	}
	var rTbls = scope.querySelectorAll('.table');
	for (var rt = 0; rt < rTbls.length; rt++) {
		if (pApi.attachTableSearch) pApi.attachTableSearch(rTbls[rt], isZhR ? '按 IP、MAC、网关或接口筛选…' : 'Filter by IP, MAC, gateway or interface…', 6);
		var rRows = rTbls[rt].querySelectorAll(rowSel);
		for (var rr = 0; rr < rRows.length; rr++) {
			var tdsR = rRows[rr].querySelectorAll(':scope > .td');
			if (tdsR.length < 6) continue;
			var lastTd = tdsR[tdsR.length - 1];
			if (lastTd && !lastTd.querySelector('.au-route-proto, .au-route-tbl, .ifacebadge, button')) {
				var ltxt = tx(lastTd);
				if (/^(static|kernel|dhcp|ra|boot|bird|bgp|ospf|babel|redirect)$/i.test(ltxt)) {
					var rp = mkEl('span', 'au-route-proto', ltxt);
					rp.setAttribute('data-au-rp', /^static$/i.test(ltxt) ? 'static' : (/^(dhcp|ra|bird|bgp|ospf|babel)$/i.test(ltxt) ? 'dyn' : 'sys'));
					lastTd.textContent = ''; lastTd.appendChild(rp);
				} else if (/^(main|local|default|\d{1,4})$/i.test(ltxt)) {
					lastTd.textContent = ''; lastTd.appendChild(mkEl('span', 'au-route-tbl', ltxt));
				}
			}
			var prevTd = tdsR[tdsR.length - 2];
			if (prevTd && tdsR.length === 7 && !prevTd.querySelector('.au-route-tbl, .ifacebadge, button')) {
				var ptxt = tx(prevTd);
				if (/^(main|local|default|\d{1,4})$/i.test(ptxt)) {
					prevTd.textContent = ''; prevTd.appendChild(mkEl('span', 'au-route-tbl', ptxt));
				}
			}
		}
	}
}
function enhanceProcesses(scope) {
	var pApi = pg();
	var isZh = pApi.isZhDoc ? pApi.isZhDoc() : false;
	var pTbl = scope.querySelector('.table');
	if (pTbl) {
		if (pApi.attachTableSearch) pApi.attachTableSearch(pTbl, isZh ? '按 PID、用户或命令筛选进程…' : 'Filter processes by PID, user or command…', 6);
		var pBar = pTbl.previousElementSibling, prevP = pBar && pBar.classList.contains('au-tbl-search') ? pBar.previousElementSibling : null;
		if (prevP && prevP.tagName === 'P' && prevP.querySelector('button') && !prevP.querySelector('input, select, table')) {
			while (prevP.firstChild) pBar.appendChild(prevP.firstChild);
			prevP.style.display = 'none';
		}
	}
	var pBtns = scope.querySelectorAll('.table .td.cbi-section-actions button, .table .td:last-child button');
	for (var p = 0; p < pBtns.length; p++) {
		var pb = pBtns[p], pt = tx(pb);
		var sig = /hang|hup|挂起/i.test(pt) ? 'hup'
			: (/term|关闭|终止/i.test(pt) && !/kill|强制/i.test(pt) ? 'term'
			: (/kill|强制/i.test(pt) ? 'kill' : ''));
		if (sig) sa(pb, 'data-au-sig', sig);
	}
}
function enhanceLogs(scope) {
	var pApi = pg();
	var isZh = pApi.isZhDoc ? pApi.isZhDoc() : false;
	var ta = scope.querySelector('#syslog');
	if (!ta || !ta.parentNode || ta.getAttribute('data-au-log-init')) return;
	ta.setAttribute('data-au-log-init', '1');
	var activeLvl = 'all', rawMode = false;
	var head = mkEl('div', 'au-log-head'), chipsWrap = mkEl('div', 'au-log-filters-bar'), actWrap = mkEl('div', 'au-log-head-actions');
	var seg = mkEl('div', 'au-log-mode-seg');
	var btnRich = mkBtn('au-log-mode-btn is-active', isZh ? '彩色视图' : 'Rich');
	var btnRaw = mkBtn('au-log-mode-btn', isZh ? '原始文本' : 'Raw');
	seg.appendChild(btnRich); seg.appendChild(btnRaw);
	var copyBtn = mkBtn('cbi-button cbi-button-neutral au-log-copy', isZh ? '复制日志' : 'Copy');
	if (pApi.bindCopyAction) pApi.bindCopyAction(copyBtn, function () { return ta.value || ''; }, isZh);
	actWrap.appendChild(seg); actWrap.appendChild(copyBtn);
	head.appendChild(chipsWrap); head.appendChild(actWrap);
	var viewer = mkEl('div', 'au-log-viewer');
	viewer.setAttribute('role', 'log');
	ta.parentNode.insertBefore(head, ta);
	ta.parentNode.insertBefore(viewer, ta);
	ta.classList.add('au-log-raw-hidden');
	var splitSrc = function (text) {
		var m = text.match(/^([^\s=:][^=]{0,46}?):\s+(.+)$/);
		if (!m) return { src: '', msg: text };
		var c = m[1].trim();
		return (/^(?:[0-9a-f]{2}:){2,}[0-9a-f]{2}$/i.test(c) || /^\d{1,2}:\d{2}/.test(c))
			? { src: '', msg: text } : { src: c + ':', msg: m[2] };
	};
	var parseLine = function (line) {
		var ts = '', lvl = 'info', lvlTag = 'INFO', src = '', msg = line;
		var sm = line.match(/^\[([^\]]+)\]\s+([a-z0-9_-]+)\.([a-z]+):?\s*(.*)$/i)
			|| line.match(/^([A-Z][a-z]{2}\s+\w+\s+\d+\s+[\d:]+\s+\d{4})\s+([a-z0-9_-]+)\.([a-z]+):?\s*(.*)$/i);
		if (sm) {
			ts = '[' + sm[1] + ']';
			var rawSev = sm[3].toLowerCase();
			lvl = /emerg|alert|crit|err/.test(rawSev) ? 'err' : (/warn/.test(rawSev) ? 'warn' : (/notice/.test(rawSev) ? 'notice' : 'info'));
			lvlTag = sm[2] + '.' + rawSev;
			msg = sm[4] || '';
			var kt = msg.match(/^\[\s*([\d.]+)\]\s*(.*)$/);
			if (kt) { ts += ' [' + kt[1] + ']'; msg = kt[2] || ''; }
			var sp = splitSrc(msg); src = sp.src; msg = sp.msg;
		} else {
			var km = line.match(/^\[\s*([\d.]+)\]\s*(.*)$/);
			if (km) {
				ts = '[' + km[1] + ']';
				var kp = splitSrc(km[2] || ''); src = kp.src; msg = kp.msg;
				if (/\b(err|error|fail|failed|panic|oops|bug|fault|timeout|excess|corrupt)\b/i.test(line)) { lvl = 'err'; lvlTag = 'ERR'; }
				else if (/\b(warn|warning|link is down|disabled|blocking|dropped|reset)\b/i.test(line)) { lvl = 'warn'; lvlTag = 'WARN'; }
				else if (/\b(link is up|forwarding|ready|completed|registered)\b/i.test(line)) { lvl = 'ok'; lvlTag = 'UP'; }
				else { lvl = 'info'; lvlTag = 'KERN'; }
			}
		}
		return { ts: ts, lvl: lvl, lvlTag: lvlTag, src: src, msg: msg };
	};
	var displayLimit = 1000;
	var renderLogs = function () {
		var raw = (ta.value || '').replace(/\r\n/g, '\n');
		var lines = raw.trim() ? raw.split('\n').filter(function (l) { return l.trim() !== ''; }) : [];
		var parsed = [], counts = { all: 0, err: 0, warn: 0, info: 0 };
		for (var idx = 0; idx < lines.length; idx++) {
			var p = parseLine(lines[idx]);
			if (p.ts && !p.src && !p.msg.trim()) continue;
			p.ln = parsed.length + 1;
			parsed.push(p); counts.all++;
			counts[p.lvl === 'err' ? 'err' : (p.lvl === 'warn' ? 'warn' : 'info')]++;
		}
		chipsWrap.textContent = '';
		var specs = [
			[ 'all', (isZh ? '全部 ' : 'All ') + counts.all, 0 ],
			[ 'err', (isZh ? '错误 ' : 'Error ') + counts.err, 1 ],
			[ 'warn', (isZh ? '警告 ' : 'Warn ') + counts.warn, 1 ],
			[ 'info', (isZh ? '常规 ' : 'Info ') + counts.info, 0 ]
		];
		for (var s = 0; s < specs.length; s++) {
			var spKey = specs[s][0];
			if (specs[s][2] && !counts[spKey]) continue;
			var cbtn = mkBtn('au-log-chip' + (activeLvl === spKey ? ' is-active' : ''), specs[s][1]);
			cbtn.setAttribute('data-lvl', spKey);
			(function (k) { cbtn.addEventListener('click', function () { activeLvl = (activeLvl === k && k !== 'all') ? 'all' : k; displayLimit = 1000; renderLogs(); }); })(spKey);
			chipsWrap.appendChild(cbtn);
		}
		var matched = parsed.filter(function (it) {
			return activeLvl === 'all' || (activeLvl === 'info' ? (it.lvl !== 'err' && it.lvl !== 'warn') : it.lvl === activeLvl);
		});
		var showCount = Math.min(matched.length, displayLimit);
		var frag = document.createDocumentFragment();
		for (var r = 0; r < showCount; r++) {
			var item = matched[r], row = mkEl('div', 'au-log-row');
			row.setAttribute('data-lvl', item.lvl);
			row.appendChild(mkEl('span', 'au-log-ln', String(item.ln)));
			if (item.ts) row.appendChild(mkEl('span', 'au-log-ts', item.ts));
			var lvlEl = mkEl('span', 'au-log-lvl', item.lvlTag);
			lvlEl.setAttribute('data-lvl', item.lvl);
			row.appendChild(lvlEl);
			if (item.src) row.appendChild(mkEl('span', 'au-log-src', item.src));
			row.appendChild(mkEl('span', 'au-log-msg', item.msg));
			frag.appendChild(row);
		}
		if (matched.length > showCount) {
			var moreBar = mkEl('div', 'au-log-more');
			moreBar.appendChild(mkEl('span', '', isZh ? ('当前显示前 ' + showCount + ' / 共 ' + matched.length + ' 行') : ('Showing ' + showCount + ' / ' + matched.length + ' lines')));
			var btnMore = mkBtn('cbi-button cbi-button-neutral', isZh ? '加载更多 (+1000)' : 'Load +1000');
			btnMore.addEventListener('click', function () { displayLimit += 1000; renderLogs(); });
			var btnAll = mkBtn('cbi-button cbi-button-neutral', isZh ? '显示全部' : 'Show all');
			btnAll.addEventListener('click', function () { displayLimit = matched.length; renderLogs(); });
			moreBar.appendChild(btnMore); moreBar.appendChild(btnAll);
			frag.appendChild(moreBar);
		}
		viewer.textContent = ''; viewer.appendChild(frag);
	};
	var setMode = function (isRaw) {
		rawMode = !!isRaw;
		btnRich.classList.toggle('is-active', !rawMode);
		btnRaw.classList.toggle('is-active', rawMode);
		viewer.style.display = rawMode ? 'none' : '';
		ta.classList.toggle('au-log-raw-hidden', !rawMode);
	};
	btnRich.addEventListener('click', function () { setMode(false); });
	btnRaw.addEventListener('click', function () { setMode(true); });
	try {
		var desc = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
		if (desc && desc.get && desc.set) {
			Object.defineProperty(ta, 'value', {
				configurable: true,
				get: function () { return desc.get.call(this); },
				set: function (v) { desc.set.call(this, v); renderLogs(); }
			});
		}
	} catch (e) {}
	var container = ta.closest('#content_syslog') || ta.parentNode;
	if (container) {
		container.addEventListener('click', function (ev) {
			var b = ev.target && ev.target.closest ? ev.target.closest('button, .cbi-button') : null;
			if (!b || b.closest('.au-log-head') || b.closest('.au-log-more')) return;
			var bid = b.id || '';
			var bt = (b.textContent || '').trim();
			if (bid === 'scrollUpButton' || /顶部|top|head/i.test(bt)) viewer.scrollTo({ top: 0, behavior: 'smooth' });
			else if (bid === 'scrollDownButton' || /底部|bottom|tail/i.test(bt)) viewer.scrollTo({ top: viewer.scrollHeight, behavior: 'smooth' });
		});
	}
	renderLogs();
}
function enhanceNftables(scope) {
	var pApi = pg();
	var isZhNft = pApi.isZhDoc ? pApi.isZhDoc() : false;
	var hooks = scope.querySelectorAll('.nft-chain-hook');
	for (var h = 0; h < hooks.length; h++) {
		var ht = (hooks[h].textContent || '').toLowerCase();
		var pol = /\bdrop\b|丢弃/.test(ht) ? 'drop' : (/\baccept\b|接受/.test(ht) ? 'accept' : (/\breject\b|拒绝/.test(ht) ? 'reject' : ''));
		if (pol) sa(hooks[h], 'data-au-nft-policy', pol);
	}
	var isNftEmptyRow = function (tr) {
		if (tr.classList.contains('placeholder')) return true;
		var cells = tr.querySelectorAll(':scope > .td, :scope > td');
		if (cells.length !== 1) return false;
		var td = cells[0];
		return (parseInt(td.getAttribute('colspan') || '0', 10) > 1) ||
			td.classList.contains('center') ||
			!!td.querySelector(':scope > em:only-child');
	};
	var allNftRows = scope.querySelectorAll('.nft-rules .tr:not(.table-titles)');
	for (var nr0 = 0; nr0 < allNftRows.length; nr0++) {
		var r0 = allNftRows[nr0];
		if (isNftEmptyRow(r0)) r0.setAttribute('data-au-nft-empty-row', '1');
		else r0.removeAttribute('data-au-nft-empty-row');
	}
	var nftAct = function (t) {
		return /jump|goto|跳转|continue\s+in|在\s*.+\s*继续/i.test(t) ? 'jump'
			: (/drop|丢弃/i.test(t) ? 'drop'
			: (/reject|reset|拒绝|重置/i.test(t) ? 'reject'
			: (/accept|接受/i.test(t) ? 'accept' : '')));
	};
	var actCells = scope.querySelectorAll('.nft-rules .tr:not(.table-titles):not([data-au-nft-empty-row="1"]) > .td:last-child');
	for (var a = 0; a < actCells.length; a++) {
		var ab = actCells[a].querySelectorAll('.ifacebadge'), listA = ab.length ? ab : [ actCells[a] ];
		for (var bi = 0; bi < listA.length; bi++) {
			var va = nftAct(tx(listA[bi]));
			if (va) sa(listA[bi], 'data-au-fw-act', va);
		}
	}
	var nftChains = scope.querySelectorAll('.nft-chain');
	if (nftChains.length >= 2) {
		var emptyCnt = 0;
		for (var nc = 0; nc < nftChains.length; nc++) {
			var realRows = nftChains[nc].querySelectorAll('.nft-rules .tr:not(.table-titles):not(.placeholder):not([data-au-nft-empty-row="1"])');
			var isEmpty = realRows.length === 0;
			nftChains[nc].setAttribute('data-au-nft-empty', isEmpty ? '1' : '0');
			if (isEmpty) emptyCnt++;
		}
		var nftBar = scope.querySelector('.au-nft-bar');
		var applyNftFilter = function () {
			var b = scope.querySelector('.au-nft-bar');
			if (!b) return;
			var q = ((b.querySelector('.au-tbl-search-inp') || {}).value || '').trim().toLowerCase();
			var hideEmpty = b.getAttribute('data-au-hide-empty') === '1';
			var all = scope.querySelectorAll('.nft-chain');
			var shown = 0;
			for (var j = 0; j < all.length; j++) {
				var c = all[j];
				var emp = c.getAttribute('data-au-nft-empty') === '1';
				var hit = (!hideEmpty || !emp) && (!q || (c.textContent || '').toLowerCase().indexOf(q) !== -1);
				c.classList.toggle('au-nft-hidden', !hit);
				if (hit) shown++;
			}
			var cnt = b.querySelector('.au-nft-cnt');
			if (cnt) cnt.textContent = isZhNft ? ('显示 ' + shown + ' / ' + all.length + ' 条链') : (shown + ' / ' + all.length + ' chains');
		};
		if (!nftBar) {
			var firstChain = nftChains[0];
			var mountAnchor = firstChain.closest('.nft-table') || firstChain;
			nftBar = mkEl('div', 'au-nft-bar');
			nftBar.setAttribute('data-au-hide-empty', '0');
			var nInp = mkEl('input', 'cbi-input-text au-tbl-search-inp');
			nInp.type = 'search';
			nInp.placeholder = isZhNft ? '按链名、端口、接口或规则筛选…' : 'Filter chains, ports, interfaces or rules…';
			var nTog = mkBtn('au-nft-toggle', (isZhNft ? '隐藏空链' : 'Hide empty') + (emptyCnt ? (' (' + emptyCnt + ')') : ''));
			var nCnt = mkEl('span', 'au-nft-cnt');
			nftBar.appendChild(nInp);
			if (emptyCnt > 0) nftBar.appendChild(nTog);
			nftBar.appendChild(nCnt);
			mountAnchor.parentNode.insertBefore(nftBar, mountAnchor);
			nInp.addEventListener('input', applyNftFilter);
			nTog.addEventListener('click', function () {
				var next = nftBar.getAttribute('data-au-hide-empty') === '1' ? '0' : '1';
				nftBar.setAttribute('data-au-hide-empty', next);
				nTog.classList.toggle('is-active', next === '1');
				applyNftFilter();
			});
		}
		applyNftFilter();
	}
}
function runStatusPages(root) {
	var page = document.body ? (document.body.getAttribute('data-page') || '') : '';
	var scope = (root || document).querySelector('#view .sb-scene.active') || (root || document);
	if (page.indexOf('admin-status-routes') === 0) enhanceStatusRoutes(scope);
	else if (page === 'admin-status-processes') enhanceProcesses(scope);
	else if (page.indexOf('admin-status-logs') === 0) enhanceLogs(scope);
	else if (page === 'admin-status-nftables') enhanceNftables(scope);
}
return baseclass.extend({
	__init__: function () {
		if (pg().observePage) pg().observePage(runStatusPages);
		else runStatusPages(document);
	}
});
