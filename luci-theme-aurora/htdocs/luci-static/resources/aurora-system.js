'use strict';
'require baseclass';
/* Aurora System Pages Enhancer — Copyright (C) 2026 SundayRX — Apache-2.0 */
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
function svgIcon(sz, sw, body) {
	return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
}
function mkIco(cls, sz, sw, body) {
	var el = mkEl('span', cls);
	el.setAttribute('aria-hidden', 'true');
	el.innerHTML = svgIcon(sz, sw, body);
	return el;
}
function netIco(k) { var m = netApi().icons; return (m && (m[k] || m.other)) || '<circle cx="12" cy="12" r="9"/>'; }
function icoMap() { return pg().ICO || {}; }
function flashIcons() { return pg().FLASH_ICONS || {}; }
function isZhDoc() { return pg().isZhDoc ? pg().isZhDoc() : false; }
function attachHeadIcon(el, body) { if (pg().attachHeadIcon) pg().attachHeadIcon(el, body); }
function elevateSectionAdd(sec) { if (pg().elevateSectionAdd) pg().elevateSectionAdd(sec); }
function elevateAll(scope) { if (pg().elevateAll) pg().elevateAll(scope); }
function attachTableSearch(tbl, ph, minRows) { if (pg().attachTableSearch) pg().attachTableSearch(tbl, ph, minRows); }
function classifyFlashKind(txt) {
	return /backup|备份/i.test(txt) ? 'backup'
		: (/restore|reset|恢复|重置/i.test(txt) ? 'restore'
		: (/mtd|partition|分区/i.test(txt) ? 'mtd'
		: (/flash|firmware|image|固件|刷写|更新/i.test(txt) ? 'firmware' : 'other')));
}
function attachFlashIcon(h3, kind) {
	if (!h3 || h3.querySelector('.au-flash-ico')) return;
	var icons = flashIcons();
	h3.insertBefore(mkIco('au-flash-ico', 16, 1.9, (kind === 'mtd' ? netIco('iot') : icons[kind]) || icons.other || ''), h3.firstChild);
}
function enhanceFlashBento(scope) {
	var nodes = scope.querySelectorAll('.cbi-section > .cbi-section-node');
	for (var n = 0; n < nodes.length; n++) {
		var node = nodes[n];
		if (node.classList.contains('au-flash-grid')) continue;
		var slots = node.querySelectorAll(':scope > .cbi-value');
		var cards = [];
		for (var si = 0; si < slots.length; si++) {
			var innerSec = slots[si].querySelector(':scope > .cbi-section');
			if (innerSec && innerSec.querySelector(':scope > h3'))
				cards.push({ slot: slots[si], sec: innerSec });
		}
		if (cards.length < 2) continue;
		for (var ci = 0; ci < cards.length; ci++) {
			var cObj = cards[ci];
			var h3 = cObj.sec.querySelector(':scope > h3');
			var kind25 = classifyFlashKind(tx(h3));
			cObj.slot.classList.add('au-flash-slot');
			cObj.sec.classList.add('au-flash-card');
			cObj.sec.setAttribute('data-au-flash-kind', kind25);
			attachFlashIcon(h3, kind25);
			var subVals = cObj.sec.querySelectorAll(':scope > .cbi-value, :scope > .cbi-section-node > .cbi-value');
			for (var vi = 0; vi < subVals.length; vi++) {
				if (subVals[vi].querySelector('.danger, .cbi-button-reset, .cbi-button-negative'))
					subVals[vi].classList.add('au-flash-danger-row');
			}
		}
		node.classList.add('au-flash-grid');
		if (node.parentElement) node.parentElement.classList.add('au-flash-grid-host');
	}
	var sections = scope.querySelectorAll('.cbi-section');
	for (var i = 0; i < sections.length; i++) {
		var sec = sections[i];
		if (sec.classList.contains('au-flash-grid') || sec.classList.contains('au-flash-grid-host')) continue;
		if (sec.querySelectorAll(':scope > h3').length < 2) continue;
		var children = Array.prototype.slice.call(sec.children);
		var currentCard = null;
		for (var c = 0; c < children.length; c++) {
			var el = children[c];
			if (el.tagName === 'H3') {
				var kind = classifyFlashKind(tx(el));
				currentCard = mkEl('div', 'au-flash-card');
				currentCard.setAttribute('data-au-flash-kind', kind);
				sec.insertBefore(currentCard, el);
				attachFlashIcon(el, kind);
				currentCard.appendChild(el);
			} else if (currentCard) {
				if (el.classList.contains('cbi-value') && el.querySelector('.danger, .cbi-button-reset'))
					el.classList.add('au-flash-danger-row');
				currentCard.appendChild(el);
			}
		}
		sec.classList.add('au-flash-grid');
	}
}
function enhanceRepoKeys(scope) {
	var isZh = isZhDoc(), pApi = pg();
	var rows = scope.querySelectorAll('.table .tr.cbi-section-table-row');
	for (var i = 0; i < rows.length; i++) {
		var row = rows[i];
		if (row.getAttribute('data-au-repokey-init') === '1') continue;
		var nameTd = row.querySelector(':scope > .td:nth-child(1)');
		var keyTd = row.querySelector(':scope > .td:nth-child(2)');
		var actTd = row.querySelector(':scope > .td.cbi-section-actions');
		var ta = keyTd ? keyTd.querySelector('textarea') : null;
		if (!nameTd || !keyTd || !ta) continue;
		row.setAttribute('data-au-repokey-init', '1');
		var rawKey = (ta.value || ta.textContent || '').trim();
		var isPem = /BEGIN\s+[A-Z ]*PUBLIC KEY/i.test(rawKey);
		var delBtn = actTd ? actTd.querySelector('button.remove, .cbi-button-negative') : null;
		var isProtected = !!(delBtn && delBtn.disabled);
		nameTd.appendChild(mkEl('span', 'au-repokey-pill', (isPem ? 'PEM' : 'USIGN') + (rawKey ? ' · ' + rawKey.length + ' B' : '')));
		if (isProtected) nameTd.appendChild(mkEl('span', 'au-repokey-pill is-protected', isZh ? '官方受保护' : 'Protected'));
		if (actTd) {
			var actWrap = actTd.querySelector('div') || actTd;
			var copyBtn = mkBtn('cbi-button cbi-button-neutral au-key-copy', isZh ? '复制' : 'Copy');
			if (pApi.bindCopyAction) pApi.bindCopyAction(copyBtn, rawKey, isZh);
			actWrap.insertBefore(copyBtn, actWrap.firstChild);
		}
		ta.classList.add('au-repokey-raw');
		var details = mkEl('details', 'au-key-details');
		details.appendChild(mkEl('summary', '', isZh ? '查看公钥内容' : 'View public key'));
		details.appendChild(mkEl('pre', '', rawKey));
		keyTd.appendChild(details);
	}
	var keyInput = scope.querySelector('#key-input');
	if (keyInput) {
		var dropNode = keyInput.closest('.cbi-section-node');
		if (dropNode && !dropNode.classList.contains('au-repokey-dropzone')) {
			dropNode.classList.add('au-repokey-dropzone');
			var addBtn = dropNode.querySelector('.right .cbi-button, button.cbi-button');
			if (addBtn) addBtn.classList.add('cbi-button-apply');
		}
	}
}
function enhanceMounts(scope) {
	var ICO = icoMap(), pApi = pg();
	var rowSel = pApi.ROW_SEL || '.tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder)';
	var MNT_ICONS = {
		global: ICO.sliders || '',
		mounted: '<rect x="2" y="13" width="20" height="8" rx="2"/><path d="M5.4 5.1 2 13h20l-3.4-7.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.8 1.1zM6 17h.01M10 17h.01"/>',
		points: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2zm-10-8v6m-3-3h6"/>',
		swap: '<rect x="2" y="6" width="20" height="10" rx="2"/><path d="M6 16v3m4-3v3m4-3v3m4-3v3M6 10h2m3 0h2m3 0h2"/>'
	};
	var secs = scope.querySelectorAll('.cbi-section');
	for (var i = 0; i < secs.length; i++) {
		var sec = secs[i];
		elevateSectionAdd(sec);
		var gNode = sec.querySelector(':scope > .cbi-section-node');
		if (gNode && gNode.querySelector(':scope > .cbi-value > .cbi-value-field > .cbi-checkbox'))
			gNode.classList.add('au-mnt-grid');
		var h3s = sec.querySelectorAll(':scope > h3, :scope > .au-sec-head-bar > h3, :scope > .cbi-section-node > h3');
		for (var hi = 0; hi < h3s.length; hi++) {
			var h3 = h3s[hi];
			if (!h3.querySelector('.au-sec-ico')) {
				var ht = tx(h3);
				var k = /swap|交换/i.test(ht) ? 'swap'
					: (/已挂载|mounted/i.test(ht) ? 'mounted'
					: (/全局|global/i.test(ht) ? 'global' : 'points'));
				h3.classList.add('au-sec-head-ico');
				h3.insertBefore(mkIco('au-sec-ico', 16, 1.9, MNT_ICONS[k]), h3.firstChild);
			}
		}
	}
	var rows = scope.querySelectorAll('.table ' + rowSel);
	for (var r = 0; r < rows.length; r++) {
		var tds = rows[r].querySelectorAll(':scope > .td, :scope > td');
		if (tds.length < 4) continue;
		var fsTd = tds[0];
		var mpTd = tds[1];
		if (!fsTd.querySelector('.au-mnt-dev, input, select, button')) {
			var ft = tx(fsTd);
			if (ft && ft.length <= 48 && /[/:]|tmpfs|overlay|ubi|mmc|sd[a-z]|nvme|mtd/i.test(ft)) {
				fsTd.textContent = '';
				fsTd.appendChild(mkEl('span', 'au-mnt-dev', ft));
			}
		}
		if (!mpTd.querySelector('.au-mnt-path, input, select, button')) {
			var mt = tx(mpTd);
			if (mt && mt.charAt(0) === '/' && mt.length <= 48) {
				mpTd.textContent = '';
				mpTd.appendChild(mkEl('span', 'au-mnt-path', mt));
			}
		}
		for (var c = 2; c < Math.min(tds.length, 4); c++) {
			var utd = tds[c];
			if (utd.querySelector('.au-mnt-usage, input, select, button')) continue;
			var ut = tx(utd);
			var pm = ut.match(/(\d+(?:\.\d+)?)\s*%/);
			if (!pm) continue;
			var pct = Math.max(0, Math.min(100, parseFloat(pm[1])));
			utd.textContent = '';
			var wrap = mkEl('div', 'au-mnt-usage');
			var bar = mkEl('span', 'au-mnt-bar');
			bar.setAttribute('data-au-lvl', pct >= 90 ? 'crit' : (pct >= 75 ? 'warn' : 'ok'));
			var fill = mkEl('i');
			fill.style.width = pct.toFixed(1) + '%';
			bar.appendChild(fill);
			var cleanMnt = netApi().cleanUnits;
			wrap.appendChild(mkEl('span', 'au-mnt-usage-txt', cleanMnt ? cleanMnt(ut) : ut));
			wrap.appendChild(bar);
			utd.appendChild(wrap);
		}
	}
}
function runSystemPages(root) {
	var page = document.body ? (document.body.getAttribute('data-page') || '') : '';
	var scope = (root || document).querySelector('#view .sb-scene.active') || (root || document);
	var pApi = pg(), ICO = icoMap();
	var rowSel = pApi.ROW_SEL || '.tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder)';
	if (page === 'admin-system-flash') {
		enhanceFlashBento(scope);
		return;
	}
	if (page === 'admin-system-reboot') {
		var rScope = scope.querySelector('#view > .sb-scene.active') || scope.querySelector('#view') || scope;
		var h2 = rScope.querySelector(':scope > h2, h2');
		if (h2 && !h2.querySelector('.au-reboot-ico'))
			h2.insertBefore(mkIco('au-reboot-ico', 20, 2.1, '<path d="M18.4 6.6a9 9 0 1 1-12.8 0M12 2v10"/>'), h2.firstChild);
		var btn = rScope.querySelector('.cbi-button-action.important, .cbi-button-action');
		if (btn && !btn.querySelector('.au-btn-ico'))
			btn.insertBefore(mkIco('au-btn-ico', 15, 2.2, '<path d="M23 4v6h-6M20.5 15a9 9 0 1 1-2.1-9.4L23 10"/>'), btn.firstChild);
	} else if (page === 'admin-system-package-manager' || page === 'admin-system-opkg') {
		var labels = scope.querySelectorAll('#packages .td:nth-child(2) .label');
		for (var i = 0; i < labels.length; i++) {
			if (!labels[i].querySelector('.au-pin-ico'))
				labels[i].insertBefore(mkIco('au-pin-ico', 10, 2.4, ICO.lock || ''), labels[i].firstChild);
		}
	} else if (page === 'admin-system-startup') {
		var sTbl = scope.querySelector('[data-tab="init"] .table, .table');
		if (sTbl) attachTableSearch(sTbl, isZhDoc() ? '按服务名或优先级筛选启动项…' : 'Filter init scripts…', 6);
	} else if (page === 'admin-system-admin-password') {
		var ph2 = (scope.querySelector('#view') || scope).querySelector('h2');
		if (ph2 && !ph2.querySelector('.au-sec-ico'))
			ph2.insertBefore(mkIco('au-sec-ico', 18, 2, (ICO.shield || '') + '<path d="M9 12l2 2 4-4"/>'), ph2.firstChild);
	} else if (page === 'admin-system-admin-dropbear' || page === 'admin-system-admin') {
		elevateAll(scope);
	} else if (page === 'admin-system-crontab') {
		var cta = (scope.querySelector('#view') || scope).querySelector('textarea');
		if (cta && cta.parentNode && !cta.parentNode.querySelector('.au-cron-hint')) {
			var hint = mkEl('div', 'au-cron-hint'), zhC = isZhDoc();
			hint.innerHTML = zhC
				? '<span>格式速查:</span><code>分(0-59)</code><code>时(0-23)</code><code>日(1-31)</code><code>月(1-12)</code><code>周(0-7)</code><code>命令</code>'
				: '<span>Format:</span><code>min(0-59)</code><code>hour(0-23)</code><code>day(1-31)</code><code>mon(1-12)</code><code>dow(0-7)</code><code>command</code>';
			var cpy = mkBtn('cbi-button cbi-button-neutral au-cron-copy', zhC ? '复制' : 'Copy');
			if (pApi.bindCopyAction) pApi.bindCopyAction(cpy, function () { return cta.value || ''; }, zhC);
			hint.appendChild(cpy);
			cta.parentNode.insertBefore(hint, cta);
		}
	} else if (page === 'admin-system-leds') {
		var lSecs = scope.querySelectorAll('.cbi-section');
		for (var ls = 0; ls < lSecs.length; ls++) {
			var lsec = lSecs[ls], lc = lsec.querySelector(':scope > .cbi-section-create');
			if (lc && lc.querySelector('.cbi-button-add, button') && !lc.querySelector('input[type="text"]') && !lsec.querySelector(':scope > h3, :scope > .au-sec-head-bar')) {
				var lh3 = mkEl('h3', 'au-sec-auto-h3', isZhDoc() ? 'LED 动作列表' : 'LED Actions');
				lsec.insertBefore(lh3, lsec.firstChild);
			}
		}
		elevateAll(scope);
		var lRows = scope.querySelectorAll('.table ' + rowSel);
		for (var l = 0; l < lRows.length; l++) {
			var ltds = lRows[l].querySelectorAll(':scope > .td');
			if (ltds.length >= 2 && !ltds[1].querySelector('.au-led-dev, input, select, button')) {
				var dv = tx(ltds[1]);
				if (dv && dv.length <= 36 && !/\s/.test(dv)) { ltds[1].textContent = ''; ltds[1].appendChild(mkEl('span', 'au-led-dev', dv)); }
			}
			var lc2 = ltds[2];
			if (!lc2 || lc2.querySelector('.au-led-trig, input, select, button, a, .cbi-button, .ifacebadge')) continue;
			var lt = tx(lc2);
			if (!lt || lt.length > 24 || /\s/.test(lt)) continue;
			lc2.textContent = '';
			var lp = mkEl('span', 'au-led-trig', lt);
			lp.setAttribute('data-au-led', /^none$|^无$/i.test(lt) ? 'none' : 'active');
			lc2.appendChild(lp);
		}
	} else if (page === 'admin-system-mounts') {
		enhanceMounts(scope);
	} else if (page === 'admin-system-admin-repokeys') {
		enhanceRepoKeys(scope);
	} else if (page === 'admin-system-ntpc') {
		elevateAll(scope);
		attachHeadIcon(scope.querySelector('#cbi-ntpclient-ntpclient > h3'), ICO.sliders || '');
		attachHeadIcon(scope.querySelector('#cbi-ntpclient-ntpdrift > h3'), ICO.gauge || '');
		attachHeadIcon(scope.querySelector('#cbi-ntpclient-ntpserver h3'), netIco('wan'));
		var stFld = scope.querySelector('[id$="-_status"] > .cbi-value-field');
		if (stFld && pApi.classifyServiceState && pApi.makeSvcPill) {
			var curSp = stFld.querySelector('.au-svc-pill');
			if (curSp) {
				var curSt = pApi.classifyServiceState(curSp.textContent, '') || 'off';
				sa(curSp, 'data-au-svc', curSt);
			} else {
				for (var sn = 0; sn < stFld.childNodes.length; sn++) {
					var sNode = stFld.childNodes[sn];
					if (sNode.nodeType === 3 && sNode.nodeValue.trim()) {
						var sTxt = sNode.nodeValue.trim();
						stFld.replaceChild(pApi.makeSvcPill(sTxt, pApi.classifyServiceState(sTxt, '') === 'on'), sNode);
						break;
					}
				}
			}
		}
		var tmFld = scope.querySelector('[id$="-_time"] > .cbi-value-field');
		if (tmFld && !tmFld.querySelector('.au-ntp-clock')) {
			for (var tn = 0; tn < tmFld.childNodes.length; tn++) {
				var tNode = tmFld.childNodes[tn];
				if (tNode.nodeType === 3 && tNode.nodeValue.trim()) {
					tmFld.replaceChild(mkEl('span', 'au-ntp-clock', tNode.nodeValue.trim()), tNode);
					break;
				}
			}
		}
	}
}
return baseclass.extend({
	__init__: function () {
		if (pg().observePage) pg().observePage(runSystemPages);
		else runSystemPages(document);
	}
});
