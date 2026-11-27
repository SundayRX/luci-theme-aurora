'use strict';
'require baseclass';
/* Aurora Network Enhancer — Copyright (C) 2026 SundayRX — Apache-2.0 */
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
function hasNetIcons() { return !!netApi().icons; }
function netIco(k) { var m = netApi().icons; return (m && (m[k] || m.other)) || '<circle cx="12" cy="12" r="9"/>'; }
function resolveNet(rawText) { return netApi().resolve ? netApi().resolve(rawText) : { tone: 'emerald', tag: 'LAN', icon: 'lan' }; }
function ownText(el) { return netApi().ownText ? netApi().ownText(el) : tx(el); }
function syncHost(host, id) { return netApi().syncHost ? netApi().syncHost(host, id) : null; }
function macNetStore(updates, opts) { return netApi().macStore ? netApi().macStore(updates, opts) : {}; }
function icoMap() { return pg().ICO || {}; }
function isZhDoc() { return pg().isZhDoc ? pg().isZhDoc() : false; }
function attachHeadIcon(el, body) { if (pg().attachHeadIcon) pg().attachHeadIcon(el, body); }
function elevateSectionAdd(sec) { if (pg().elevateSectionAdd) pg().elevateSectionAdd(sec); }
function elevateAll(scope) { if (pg().elevateAll) pg().elevateAll(scope); }
function attachTableSearch(tbl, ph, minRows) { if (pg().attachTableSearch) pg().attachTableSearch(tbl, ph, minRows); }
function foldMultiInstanceCreate(sec, isZh) { if (pg().foldMultiInstanceCreate) pg().foldMultiInstanceCreate(sec, isZh); }
function decorateDeviceBadge(badge) { if (pg().decorateDeviceBadge) pg().decorateDeviceBadge(badge); }
function formatDeviceHtml(devName) {
	if (pg().formatDeviceHtml) return pg().formatDeviceHtml(devName);
	var safe = String(devName || '').trim();
	return '<span>' + safe.replace(/</g, '&lt;') + '</span>';
}
function enhanceWirelessUI(root) {
	var scope = root || document;
	var ssidBandMap = {};
	var wifiTable = scope.querySelector('#cbi-wireless .table, #cbi-wireless-wifi-device .table');
	if (wifiTable) {
		if (netApi().refreshWifi) netApi().refreshWifi();
		var rowHost = (wifiTable.tBodies && wifiTable.tBodies[0]) || wifiTable;
		var directRows = rowHost.querySelectorAll(':scope > .tr.cbi-section-table-row');
		if (directRows.length) {
			var curCard = null;
			var curGrid = null;
			for (var r = 0; r < directRows.length; r++) {
				var dr = directRows[r];
				if (dr.querySelector('.cbi-button-add')) {
					curCard = mkEl('div', 'au-radio-card');
					curGrid = mkEl('div', 'au-ssid-grid');
					rowHost.insertBefore(curCard, dr);
					dr.classList.add('au-radio-head-row');
					curCard.appendChild(dr);
					curCard.appendChild(curGrid);
				} else {
					var targetGrid = curGrid;
					if (!targetGrid) {
						var prev = dr.previousElementSibling;
						while (prev && !prev.classList.contains('au-radio-card')) prev = prev.previousElementSibling;
						targetGrid = prev && prev.querySelector(':scope > .au-ssid-grid');
					}
					if (targetGrid) {
						dr.classList.add('au-ssid-card');
						targetGrid.appendChild(dr);
					}
				}
			}
			wifiTable.classList.add('au-wifi-bento');
		}
		var radioCards = rowHost.querySelectorAll(':scope > .au-radio-card');
		for (var c = 0; c < radioCards.length; c++) {
			var rc = radioCards[c];
			var headRow = rc.querySelector(':scope > .au-radio-head-row');
			var rBadge = headRow ? headRow.querySelector('.td:first-child .ifacebadge') : null;
			var rInfo = headRow ? headRow.querySelector('.td:nth-child(2)') : null;
			var radioName = rBadge ? (rBadge.getAttribute('data-au-raw-radio') || tx(rBadge)) : '';
			if (rBadge && radioName && !rBadge.getAttribute('data-au-raw-radio')) rBadge.setAttribute('data-au-raw-radio', radioName);
			var rInfoTxt = rInfo ? (rInfo.textContent || '') : '';
			var rTxt = (radioName + ' ' + rInfoTxt).trim();
			var wMeta = netApi().wifiMeta ? netApi().wifiMeta(radioName, rInfoTxt, '') : null;
			var bandObj = (wMeta && wMeta.band) || null;
			var bandId = bandObj
				? { tone: bandObj.tone, tag: bandObj.short, label: bandObj.label, icon: 'wifi' }
				: resolveNet(rTxt);
			if (bandId.icon !== 'wifi') {
				var fbTag = c === 0 ? '2.4G' : (c === 1 ? '5G' : '6G');
				var fbLbl = c === 0 ? '2.4 GHz' : (c === 1 ? '5 GHz' : '6 GHz');
				bandId = { tone: c === 0 ? 'amber' : (c === 1 ? 'indigo' : 'violet'), tag: fbTag, label: fbLbl, icon: 'wifi' };
			}
			var bandLabel = bandId.label || (/^(2\.4G|5G|6G)$/i.test(bandId.tag) ? (bandId.tag.replace(/G$/i, '') + ' GHz') : '');
			var rDisabled = !!(headRow && (headRow.querySelector('img[src*="disabled"]') || /not active|wireless is disabled|radio is disabled|设备未激活|无线已禁用/i.test(rTxt)));
			var rState = rDisabled ? 'disabled' : 'active';
			sa(rc, 'data-au-net-tone', bandId.tone);
			sa(rc, 'data-au-wifi-state', rState);
			if (headRow) {
				headRow.setAttribute('data-au-wifi-role', 'radio');
				headRow.setAttribute('data-au-wifi-state', rState);
				headRow.setAttribute('data-au-net-tone', bandId.tone);
				var firstTd = headRow.querySelector(':scope > .td:first-child');
				var rico = firstTd && firstTd.querySelector('.au-radio-ico');
				if (firstTd && (!rico || (rico.getAttribute('data-au-ico-fb') === '1' && hasNetIcons()))) {
					if (!rico) {
						rico = mkIco('au-radio-ico', 18, 2, netIco('wifi'));
						firstTd.insertBefore(rico, firstTd.firstChild);
					} else {
						rico.innerHTML = svgIcon(18, 2, netIco('wifi'));
					}
					if (hasNetIcons()) rico.removeAttribute('data-au-ico-fb');
					else rico.setAttribute('data-au-ico-fb', '1');
				}
				if (firstTd) {
					var bPill = firstTd.querySelector(':scope > .au-radio-band-pill');
					if (bandLabel) {
						if (!bPill) {
							bPill = mkEl('span', 'au-radio-band-pill', bandLabel);
							var refNode = (rBadge && rBadge.parentNode === firstTd) ? rBadge : (rico && rico.parentNode === firstTd ? rico.nextSibling : firstTd.firstChild);
							firstTd.insertBefore(bPill, refNode);
						} else if (bPill.textContent !== bandLabel) {
							bPill.textContent = bandLabel;
						}
						sa(bPill, 'data-au-net-tone', bandId.tone);
					} else if (bPill) {
						bPill.remove();
					}
					if (rBadge && !rBadge.classList.contains('au-radio-hw-badge')) rBadge.classList.add('au-radio-hw-badge');
				}
			}
			var apCards = rc.querySelectorAll('.au-ssid-card');
			for (var a = 0; a < apCards.length; a++) {
				var ap = apCards[a];
				var aBadge = ap.querySelector('.td:first-child .ifacebadge');
				var aInfo = ap.querySelector('.td:nth-child(2)');
				var aBtn = ap.querySelector('.enable-disable, .td.cbi-section-actions button');
				var aBadgeTxt = tx(aBadge);
				var aInfoTxt = aInfo ? (aInfo.textContent || '') : '';
				var aBtnTxt = tx(aBtn);
				var isEnable = /^\s*(enable|启用)\s*$/i.test(aBtnTxt);
				var aDisabled = !!ap.querySelector('img[src*="disabled"]') ||
					/^\s*(disabled|已禁用)\s*$/i.test(aBadgeTxt) ||
					/wireless is disabled|无线已禁用/i.test(aInfoTxt) ||
					isEnable;
				ap.setAttribute('data-au-wifi-role', 'ap');
				ap.setAttribute('data-au-wifi-state', aDisabled ? 'disabled' : 'active');
				ap.setAttribute('data-au-net-tone', aDisabled ? 'muted' : bandId.tone);
				if (aBtn) {
					var act = isEnable ? 'enable' : (/^\s*(disable|禁用)\s*$/i.test(aBtnTxt) ? 'disable' : '');
					if (act) aBtn.setAttribute('data-au-action', act);
				}
				var sm = aInfoTxt.match(/SSID:\s*([^\s·|]+)/i);
				if (sm && sm[1]) ssidBandMap[sm[1].toLowerCase()] = bandId;
			}
		}
	}
	var staRows = scope.querySelectorAll('#wifi_assoclist_table .tr:not(.table-titles):not(.placeholder)');
	var staMacCache = {};
	for (var s = 0; s < staRows.length; s++) {
		var tds = staRows[s].querySelectorAll(':scope > .td, :scope > td');
		if (tds.length >= 3) {
			var netTxt = tx(tds[0]), macRaw = tx(tds[1]).toLowerCase();
			var qm = netTxt.match(/"([^"]+)"/);
			var netId = (qm && ssidBandMap[qm[1].toLowerCase()]) || resolveNet(netTxt);
			if (/^[0-9a-f]{2}(?::[0-9a-f]{2}){5}$/.test(macRaw))
				staMacCache[macRaw] = { tone: netId.tone, tag: netId.tag, src: 'wifi' };
			sa(tds[0].querySelector('.ifacebadge'), 'data-au-net-tone', netId.tone);
			syncHost(tds[2], netId);
		}
	}
	if (scope.querySelector('#wifi_assoclist_table')) macNetStore(staMacCache, { replaceWifi: true });
}
function parseBridgeMembers(boxBody, devName) {
	var members = [], seen = {};
	if (!boxBody) return members;
	var imgs = boxBody.querySelectorAll('img');
	for (var i = 0; i < imgs.length; i++) {
		var img = imgs[i];
		if (img.closest('.cbi-tooltip')) continue;
		var src = (img.getAttribute('src') || '').toLowerCase();
		var tipWrap = img.closest('.cbi-tooltip-container');
		var tipNode = tipWrap ? tipWrap.querySelector('.cbi-tooltip') : null;
		var title = (img.getAttribute('title') || img.getAttribute('alt') || '').trim();
		var meta = title || tx(tipNode);
		if (src.indexOf('bridge') !== -1 || /网桥|bridge/i.test(meta)) continue;
		var isWifi = src.indexOf('wifi') !== -1 || /无线|wireless|wifi/i.test(meta);
		var isDown = src.indexOf('disabled') !== -1;
		var name = '', stList = tipNode ? tipNode.querySelectorAll('strong') : [];
		for (var si = 0; si < stList.length; si++) {
			var sk = tx(stList[si]), sv = stList[si].nextSibling ? String(stList[si].nextSibling.nodeValue || '').trim() : '';
			if (!name && /^(?:设备|device)\s*[:：]?$/i.test(sk) && sv) name = sv.split(/\s/)[0];
			if (/^(?:已连接|connected)\s*[:：]?$/i.test(sk) && /^(?:否|no|false)$/i.test(sv)) isDown = true;
		}
		if (!name && title) {
			var pm = title.match(/\(([^()]+)\)\s*$/), qm = title.match(/["“]([^"”]+)["”]/);
			name = (isWifi && pm ? pm[1] : (qm ? qm[1] : (pm ? pm[1] : title.split(/[:：]/).pop()))).trim();
		}
		if (!name || seen[name] || (devName && name === devName)) continue;
		seen[name] = 1;
		var isOpt = !isWifi && !!(netApi().isOptical && netApi().isOptical(name + ' ' + meta));
		members.push({ name: name, title: title || name, kind: isWifi ? 'wifi' : (isOpt ? 'optical' : 'lan'), tone: isDown ? 'muted' : resolveNet(name + ' ' + meta).tone, down: isDown });
	}
	return members;
}
function enhanceInterfacesUI(scope) {
	var api = netApi();
	var ifaceRows = scope.querySelectorAll('#cbi-network-interface .tr.cbi-section-table-row');
	for (var i = 0; i < ifaceRows.length; i++) {
		var row = ifaceRows[i];
		var head = row.querySelector('.ifacebox-head');
		var name = tx(head);
		var statusTd = row.querySelector(':scope > .td:nth-child(2)');
		var statusText = statusTd ? (statusTd.textContent || '') : '';
		var isVirtual = /虚拟动态|virtual\s+dynamic|alias\s+interface|别名接口/i.test(statusText);
		var isDown = !isVirtual && /接口已禁用|链路状态\s*[:：]\s*未连接|未连接|已禁用|已停止|device not present|not present|not connected|interface is disabled|interface is down/i.test(statusText);
		var id = resolveNet(name);
		var tone = isDown ? 'muted' : id.tone;
		sa(row, 'data-au-net-tone', tone);
		var kindAttr = isVirtual ? 'virtual' : (isDown ? 'down' : '');
		if (kindAttr) sa(row, 'data-au-iface-kind', kindAttr);
		else if (row.hasAttribute('data-au-iface-kind')) row.removeAttribute('data-au-iface-kind');
		var box = row.querySelector('.ifacebox');
		var body = box ? box.querySelector('.ifacebox-body') : null;
		var ifaceIconKey = isVirtual ? 'virtual'
			: (id.icon === 'lan' ? 'subnet'
			: (/iptv|\btv\b|media/i.test(name) ? 'media'
			: (/guest|访客/i.test(name) ? 'guest'
			: (/iot|smart/i.test(name) ? 'iot'
			: (/^(lo|loopback)$/i.test(name) ? 'loopback' : id.icon)))));
		var ico = box && box.querySelector('.au-iface-ico');
		if (box && (!ico || (ico.getAttribute('data-au-ico-fb') === '1' && hasNetIcons()) || ico.getAttribute('data-au-ico-key') !== ifaceIconKey)) {
			if (!ico) {
				ico = mkIco('au-iface-ico', 18, 1.95, netIco(ifaceIconKey));
				box.insertBefore(ico, box.firstChild);
			} else {
				ico.innerHTML = svgIcon(18, 1.95, netIco(ifaceIconKey));
			}
			ico.setAttribute('data-au-ico-key', ifaceIconKey);
			if (hasNetIcons()) ico.removeAttribute('data-au-ico-fb');
			else ico.setAttribute('data-au-ico-fb', '1');
		}
		if (box && head) {
			var kindBadge = box.querySelector(':scope > .au-iface-kind-badge');
			var isZh = /[\u4e00-\u9fff]/.test(statusText);
			var kindLabel = isVirtual ? (isZh ? '虚拟动态' : 'Dynamic')
				: (isDown ? (/已禁用|disabled/i.test(statusText) ? (isZh ? '已禁用' : 'Disabled') : (isZh ? '未连接' : 'Down')) : '');
			if (kindLabel) {
				if (!kindBadge) {
					kindBadge = mkEl('span', 'au-iface-kind-badge');
					box.insertBefore(kindBadge, head.nextSibling);
				}
				if (kindBadge.textContent !== kindLabel) kindBadge.textContent = kindLabel;
			} else if (kindBadge) {
				kindBadge.remove();
			}
		}
		var rowDevName = '';
		if (box && body) {
			var devSmall = body.querySelector('small');
			var devName = devSmall ? tx(devSmall) : ownText(body).replace(/[()]/g, '').trim();
			rowDevName = devName;
			var isBridge = /^br-/i.test(devName) || !!body.querySelector('img[src*="bridge"]');
			var members = isBridge ? parseBridgeMembers(body, devName) : [];
			var isTunnel = !isBridge && (/^pppoe|^wg|^tun|^tap|^gre/i.test(devName) || !!body.querySelector('img[src*="tunnel"]'));
			var isVlan = !isBridge && !isTunnel && /^[a-zA-Z][a-zA-Z0-9_-]*\.\d{1,4}$/.test(devName);
			var isWifi = !isBridge && !isTunnel && !isVlan && (/^(?:rax|ra|wlan|phy\d|ath|wifi)/i.test(devName) || !!body.querySelector('img[src*="wifi"]'));
			var isAlias = !isBridge && !isTunnel && !isVlan && !isWifi && (/^@/.test(devName) || isVirtual || !!body.querySelector('img[src*="alias"]'));
			var isOptDev = !isBridge && !isTunnel && !isVlan && !isWifi && !isAlias && !!(api.isOptical && api.isOptical(devName));
			var devIconKey = isBridge ? 'bridge' : (isTunnel ? 'tunnel' : (isVlan ? 'vlan' : (isWifi ? 'wifi' : (isAlias ? 'virtual' : (isOptDev ? 'optical' : 'lan')))));
			var devIcon = netIco(devIconKey);
			var devPill = box.querySelector(':scope > .au-iface-dev-pill');
			if (devName && (!devPill || (devPill.getAttribute('data-au-ico-fb') === '1' && hasNetIcons()) || devPill.getAttribute('data-dev') !== devName || devPill.getAttribute('data-au-ico-key') !== devIconKey)) {
				if (!devPill) {
					devPill = mkEl('span', 'au-iface-dev-pill');
					box.appendChild(devPill);
				}
				devPill.setAttribute('data-dev', devName);
				devPill.setAttribute('data-au-ico-key', devIconKey);
				if (hasNetIcons()) devPill.removeAttribute('data-au-ico-fb');
				else devPill.setAttribute('data-au-ico-fb', '1');
				devPill.innerHTML = svgIcon(13, 2, devIcon) + formatDeviceHtml(devName);
			}
			if (devName && !body.classList.contains('au-iface-body-upgraded'))
				body.classList.add('au-iface-body-upgraded');
			var firstTd = row.querySelector(':scope > .td:first-child');
			if (firstTd && members.length > 0) {
				var sig = (hasNetIcons() ? '1|' : '0|') + members.map(function (m) { return m.name + ':' + m.kind + ':' + m.tone + ':' + (m.down ? '0' : '1'); }).join('|');
				var strip = firstTd.querySelector(':scope > .au-bridge-strip');
				if (!strip || strip.getAttribute('data-sig') !== sig) {
					if (!strip) {
						strip = mkEl('div', 'au-bridge-strip');
						firstTd.appendChild(strip);
					}
					strip.setAttribute('data-sig', sig);
					strip.textContent = '';
					for (var m = 0; m < members.length; m++) {
						var mem = members[m];
						var chip = mkEl('span', 'au-bridge-port' + (mem.down ? ' is-down' : ''));
						chip.setAttribute('data-au-net-tone', mem.tone);
						chip.title = mem.title;
						chip.innerHTML = svgIcon(12, 2, netIco(mem.kind === 'wifi' ? 'wifi' : (mem.kind === 'optical' ? 'optical' : 'lan'))) + formatDeviceHtml(mem.name);
						strip.appendChild(chip);
					}
				}
			} else if (firstTd) {
				var staleStrip = firstTd.querySelector(':scope > .au-bridge-strip');
				if (staleStrip) staleStrip.remove();
			}
		}
		row.__auOrd = api.netRank ? api.netRank(name, rowDevName, /6$/.test(name)) : 700;
		if (statusTd && api.polishKV)
			api.polishKV(statusTd);
	}
	if (ifaceRows.length > 1 && api.reorder)
		api.reorder(ifaceRows, function (r) { return r.__auOrd; }, false);
	var devBadges = scope.querySelectorAll('#cbi-network-device .ifacebadge, [data-tab="device"] .table .ifacebadge, [data-tab="devices"] .table .ifacebadge');
	for (var d = 0; d < devBadges.length; d++) {
		var db = devBadges[d];
		var rawDev = db.getAttribute('data-au-dev') || ownText(db);
		if (rawDev && !db.getAttribute('data-au-dev')) db.setAttribute('data-au-dev', rawDev);
		sa(db, 'data-au-net-tone', resolveNet(rawDev).tone);
		decorateDeviceBadge(db);
	}
	var devRows = scope.querySelectorAll('#cbi-network-device .tr.cbi-section-table-row, [data-tab="device"] .table .tr.cbi-section-table-row, [data-tab="devices"] .table .tr.cbi-section-table-row');
	for (var dr = 0; dr < devRows.length; dr++) {
		var typeTd = devRows[dr].querySelector(':scope > .td:nth-child(2)');
		if (typeTd && !typeTd.querySelector('.au-dev-type-pill, input, select, button')) {
			var tTxt = tx(typeTd);
			if (tTxt && tTxt.length <= 24) {
				var tk = /bridge|网桥/i.test(tTxt) ? 'bridge' : (/tunnel|隧道/i.test(tTxt) ? 'tunnel' : (/vlan/i.test(tTxt) ? 'vlan' : 'net'));
				typeTd.textContent = '';
				var tp = mkEl('span', 'au-dev-type-pill', tTxt);
				tp.setAttribute('data-au-dev-type', tk);
				typeTd.appendChild(tp);
			}
		}
	}
	if (devRows.length > 1 && api.netRank && api.reorder) {
		api.reorder(devRows, function (r) {
			var db = r.querySelector('.ifacebadge');
			var dv = db ? (db.getAttribute('data-au-dev') || ownText(db)) : '';
			return api.netRank(dv, dv, false);
		}, true);
	}
	var devSecs = scope.querySelectorAll('#cbi-network-device, [data-tab="device"] .cbi-section, [data-tab="device"].cbi-section, [data-tab="devices"] .cbi-section, [data-tab="devices"].cbi-section');
	for (var ds = 0; ds < devSecs.length; ds++) elevateSectionAdd(devSecs[ds]);
}
function enhanceDnsWorkbench(scope) {
	var isZh = isZhDoc(), ICO = icoMap();
	var DNS_TABS = [
		[ /doh|encrypt|加密/, (ICO.shield || '') + '<path d="M9 12l2 2 4-4"/>', '', '' ],
		[ /general|gen\b|常规/, ICO.sliders || '', '管理本地 DNS 重定向、内网域名后缀与静态地址映射。', 'Manage local DNS hijacking, domain suffix and static address mappings.' ],
		[ /cache|缓存/, ICO.zap || '', '配置额外缓存的 DNS 资源记录类型以加速重复域名解析。', 'Configure additional DNS resource record types cached locally.' ],
		[ /device|port|端口/, netIco('lan'), '绑定 DNS 监听接口、排除外网接口及入站/出站查询端口。', 'Bind listening interfaces, excluded interfaces and DNS server ports.' ],
		[ /record|记录/, '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8m-8 4h5"/>', '自定义本地 A/AAAA 主机名、SRV、MX、CNAME 与任意 RR 记录。', 'Manage custom Hostname, SRV, MX, CNAME and arbitrary RR entries.', 1 ],
		[ /dnssec/, ICO.lock || '', '启用上游 DNSSEC 签名校验以防 DNS 响应被篡改。', 'Validate DNSSEC signatures on upstream replies.', 1 ],
		[ /filter|筛选/, ICO.filter || '', '配置重绑定保护、IPv6 AAAA / RR 记录过滤与域名白名单。', 'Configure rebind protection, AAAA/RR filtering and allowlists.' ],
		[ /forward|转发/, '<path d="M15 14l5-5-5-5M4 20v-7a4 4 0 0 1 4-4h12"/>', '按域名或全局指定上游 DNS 转发服务器及 EDNS 子网选项。', 'Route domain queries to specific upstream resolvers and configure ECS.' ],
		[ /limit|限制/, ICO.gauge || '', '调节 EDNS0 包长、并发查询上限、缓存条目数及 TTL 边界。', 'Tune EDNS0 packet size, concurrent queries, cache size and TTL bounds.' ],
		[ /log|日志/, '<path d="M4 6h16M4 12h16M4 18h10"/>', '将 DNS 查询写入系统日志以便排查解析异常。', 'Record DNS queries to syslog for troubleshooting.' ],
		[ /file|resolv|hosts/, '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>', '指定上游 resolv 解析文件与额外的静态 hosts 映射表。', 'Configure upstream resolv.conf and additional hosts files.' ],
		[ /ipset|ip 集/, netIco('other'), '将指定域名的解析结果自动写入防火墙 fw4 IP 集合。', 'Populate firewall4 IP sets dynamically from DNS lookup results.' ]
	];
	var metaFor = function (key, label) {
		var s = (key + ' ' + label).toLowerCase();
		for (var i = 0; i < DNS_TABS.length; i++) {
			var d = DNS_TABS[i];
			if (d[0].test(s)) return { ico: d[1], sub: isZh ? d[2] : d[3], sep: !!d[4] };
		}
		return { ico: ICO.sliders || '', sub: '' };
	};
	var secs = scope.querySelectorAll('.cbi-section');
	for (var t = 0; t < secs.length; t++) {
		var sec = secs[t];
		if (sec.closest('[data-tab], .modal')) continue;
		var menu = sec.querySelector(':scope > ul.cbi-tabmenu') || sec.querySelector(':scope > .cbi-section-node-tabbed > ul.cbi-tabmenu');
		if (!menu) continue;
		var paneHost = sec.querySelector(':scope > .cbi-section-node-tabbed') || sec;
		var items = menu.querySelectorAll(':scope > li');
		for (var i = 0; i < items.length; i++) {
			var li = items[i];
			var a = li.querySelector(':scope > a');
			if (!a) continue;
			var key = li.getAttribute('data-tab') || '';
			var txt = tx(a);
			var m = metaFor(key, txt);
			if (m.sep && i > 0) li.setAttribute('data-au-dns-sep', '1');
			if (!a.querySelector('.au-tab-ico'))
				a.insertBefore(mkIco('au-tab-ico', 15, 1.85, m.ico), a.firstChild);
			var pane = paneHost.querySelector(':scope > [data-tab="' + key + '"]');
			if (pane) {
				if (pane.querySelector('h3')) {
					pane.setAttribute('data-au-custom-pane', '1');
				} else if (!pane.querySelector(':scope > .au-pane-head')) {
					var hd = mkEl('div', 'au-pane-head');
					hd.innerHTML = '<span class="au-pane-head-ico" aria-hidden="true">' + svgIcon(18, 1.9, m.ico) + '</span>'
						+ '<div class="au-pane-head-body"><h4 class="au-pane-head-title"></h4>'
						+ (m.sub ? '<p class="au-pane-head-sub"></p>' : '') + '</div>';
					hd.querySelector('.au-pane-head-title').textContent = txt;
					if (m.sub) hd.querySelector('.au-pane-head-sub').textContent = m.sub;
					pane.insertBefore(hd, pane.firstChild);
				}
			}
		}
		foldMultiInstanceCreate(sec, isZh);
	}
}
function enhanceDhcpConsole(scope) {
	var isZh = isZhDoc(), pApi = pg();
	var rowSel = pApi.ROW_SEL || '.tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder)';
	var topMenu = scope.querySelector('.cbi-map > ul.cbi-tabmenu, .cbi-section > ul.cbi-tabmenu, [data-tab-group="dhcp"] > ul.cbi-tabmenu');
	if (topMenu) {
		var tItems = topMenu.querySelectorAll(':scope > li > a');
		for (var ti = 0; ti < tItems.length; ti++) {
			var ta = tItems[ti];
			if (ta.querySelector('.au-tab-ico')) continue;
			var tt = (ta.textContent || '').toLowerCase();
			var path = /lease|租约/.test(tt)
				? '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/>'
				: (/odhcpd/.test(tt) ? netIco('wan') : netIco('subnet'));
			ta.insertBefore(mkIco('au-tab-ico', 15, 1.85, path), ta.firstChild);
		}
	}
	var dhcpSecs = scope.querySelectorAll('.cbi-section');
	for (var ds0 = 0; ds0 < dhcpSecs.length; ds0++) foldMultiInstanceCreate(dhcpSecs[ds0], isZh);
	var leasesRoot = scope.querySelector('#cbi-dhcp-__leases__, div[data-tab="__leases__"], div[data-tab="leases"]');
	if (!leasesRoot) return;
	var outerSec = leasesRoot.classList.contains('cbi-section') ? leasesRoot : leasesRoot.querySelector(':scope > .cbi-section');
	if (outerSec) outerSec.setAttribute('data-au-dhcp-leases', '1');
	var staticTbl = leasesRoot.querySelector('#cbi-dhcp-host .table, [data-au-static-leases] .table');
	var v4Tbl = leasesRoot.querySelector('#lease_status_table');
	var v6Tbl = leasesRoot.querySelector('#lease6_status_table');
	var setupCard = function (tbl, title, tone, opts) {
		if (!tbl) return 0;
		var card = tbl.closest('.au-dhcp-card') || tbl.closest('.cbi-value') || tbl.closest('#cbi-dhcp-host') || tbl.parentNode;
		if (card) card.classList.add('au-dhcp-card');
		var rows = tbl.querySelectorAll(rowSel), count = rows.length;
		var head = card ? card.querySelector(':scope > .au-dhcp-card-head') : null;
		if (card && !head) {
			head = mkEl('div', 'au-dhcp-card-head');
			var left = mkEl('div', 'au-dhcp-card-title-wrap'), pill = mkEl('span', 'au-dhcp-count-pill');
			if (tone) pill.setAttribute('data-tone', tone);
			left.appendChild(mkEl('h4', 'au-dhcp-card-title', title)); left.appendChild(pill);
			var descr = opts && opts.foldDescr ? card.querySelector('.cbi-section-descr') : null;
			head.appendChild(left);
			card.insertBefore(head, card.firstChild);
			if (descr && tx(descr).length > 40) {
				descr.classList.add('au-dhcp-descr-hidden');
				descr.setAttribute('data-au-help-done', '1');
				if (window.__auroraHelp && window.__auroraHelp.create) {
					left.appendChild(window.__auroraHelp.create(title, descr, { wide: true }));
				} else {
					var hwrap = mkEl('span', 'au-help au-auto-help');
					var hbtn = mkBtn('au-help-dot', '?');
					hbtn.setAttribute('aria-label', isZh ? '显示说明' : 'Show help');
					hbtn.setAttribute('aria-expanded', 'false');
					var hpop = mkEl('span', 'au-help-pop au-help-pop-wide');
					hpop.setAttribute('role', 'tooltip');
					hpop.appendChild(mkEl('span', 'au-help-pop-title', title)).style.display = 'block';
					for (var di = 0; di < descr.childNodes.length; di++) {
						if (descr.childNodes[di].nodeName !== 'SCRIPT')
							hpop.appendChild(descr.childNodes[di].cloneNode(true));
					}
					hwrap.appendChild(hbtn);
					hwrap.appendChild(hpop);
					hbtn.addEventListener('click', function (ev) {
						ev.preventDefault(); ev.stopPropagation();
						var open = !hwrap.classList.contains('au-open');
						hwrap.classList.toggle('au-open', open);
						hbtn.setAttribute('aria-expanded', String(open));
					});
					left.appendChild(hwrap);
				}
			}
			var createBar = opts && opts.elevateAdd ? card.querySelector('.cbi-section-create') : null;
			var realAdd = createBar ? createBar.querySelector('button, .cbi-button') : null;
			if (createBar && realAdd && pApi.mkAddProxy) {
				createBar.classList.add('au-dhcp-create-hidden');
				head.appendChild(pApi.mkAddProxy(realAdd, 'au-dhcp-add-proxy', tx(realAdd) || (isZh ? '添加' : 'Add')));
			}
		}
		if (head) {
			var pEl = head.querySelector('.au-dhcp-count-pill'); if (pEl) pEl.textContent = String(count);
			var existProxy = head.querySelector('.au-dhcp-add-proxy'), existReal = card ? card.querySelector('.cbi-section-create button, .cbi-section-create .cbi-button') : null;
			if (existProxy && existReal) existProxy.disabled = !!existReal.disabled;
		}
		var thRow = tbl.querySelector('.tr.table-titles, .tr.cbi-section-table-titles');
		var ths = thRow ? thRow.querySelectorAll(':scope > .th, :scope > th') : [];
		var colMap = { host: -1, ip: -1, mac: -1, ttl: -1, duid: -1, iaid: -1, iface: -1 };
		for (var hi = 0; hi < ths.length; hi++) {
			var ht = tx(ths[hi]).toLowerCase();
			if (/接口|interface/.test(ht)) colMap.iface = hi;
			else if (/主机名|hostname/.test(ht)) colMap.host = hi;
			else if (/ipv4|ipv6|address|地址/.test(ht) && !/mac/.test(ht)) colMap.ip = hi;
			else if (/mac/.test(ht)) colMap.mac = hi;
			else if (/duid/.test(ht) && !/iaid/.test(ht)) colMap.duid = hi;
			else if (/iaid|身份关联/.test(ht)) colMap.iaid = hi;
			else if (/剩余|remaining|租约时间|lease time/.test(ht)) colMap.ttl = hi;
		}
		var checkEmptyCol = function (idx) {
			if (idx < 0 || !rows.length) return false;
			for (var r = 0; r < rows.length; r++) {
				var cs = rows[r].querySelectorAll(':scope > .td, :scope > td'), v = tx(cs[idx]);
				if (v && v !== '-' && v !== '—') return false;
			}
			return true;
		};
		var emptyCols = [];
		if (opts && opts.hideEmptyMeta) {
			if (checkEmptyCol(colMap.duid)) emptyCols.push(colMap.duid);
			if (checkEmptyCol(colMap.iaid)) emptyCols.push(colMap.iaid);
		}
		for (var ec = 0; ec < ths.length; ec++) {
			if (emptyCols.indexOf(ec) !== -1) ths[ec].setAttribute('data-au-col-empty', '1');
			else ths[ec].removeAttribute('data-au-col-empty');
		}
		for (var r = 0; r < rows.length; r++) {
			var tds = rows[r].querySelectorAll(':scope > .td, :scope > td');
			for (var ci = 0; ci < tds.length; ci++) {
				if (emptyCols.indexOf(ci) !== -1) tds[ci].setAttribute('data-au-col-empty', '1');
				else tds[ci].removeAttribute('data-au-col-empty');
			}
			if (colMap.host >= 0 && tds[colMap.host] && !tds[colMap.host].querySelector('.au-host-cell, input, select')) {
				var rawH = tx(tds[colMap.host]), hm = rawH.match(/^(.+?)\s*\(([^)]+)\)$/);
				var mainH = hm ? hm[1].trim() : rawH, subH = hm ? hm[2].trim() : '', isAnon = !mainH || mainH === '-' || mainH === '?';
				var wrap = mkEl('span', 'au-host-cell');
				wrap.appendChild(mkEl('span', 'au-host-ava' + (isAnon ? ' is-anon' : ''), isAnon ? '?' : mainH.charAt(0)));
				wrap.appendChild(mkEl('span', 'au-host-name' + (isAnon ? ' is-anon' : ''), isAnon ? (isZh ? '未命名设备' : 'Unnamed') : mainH));
				if (subH && subH.toLowerCase() !== mainH.toLowerCase())
					wrap.appendChild(mkEl('span', 'au-host-fqdn', subH.indexOf(mainH + '.') === 0 ? subH.slice(mainH.length) : subH));
				tds[colMap.host].textContent = ''; tds[colMap.host].appendChild(wrap);
			}
			if (colMap.ip >= 0 && tds[colMap.ip] && !tds[colMap.ip].querySelector('.au-ip-chip, input, select')) {
				var rawIp = tx(tds[colMap.ip]);
				if (rawIp && rawIp !== '-' && /[.:]/.test(rawIp)) {
					var parts = rawIp.split(/\s+/).filter(Boolean);
					tds[colMap.ip].textContent = '';
					for (var ipi = 0; ipi < parts.length; ipi++) {
						var chip = mkBtn('au-ip-chip', parts[ipi]);
						chip.title = isZh ? '点击复制 IP 地址' : 'Click to copy IP';
						(function (btn, val) { btn.addEventListener('click', function () { if (pApi.copyTextBrief) pApi.copyTextBrief(btn, val, val); }); })(chip, parts[ipi]);
						tds[colMap.ip].appendChild(chip);
					}
				}
			}
			if (colMap.mac >= 0 && tds[colMap.mac] && !tds[colMap.mac].querySelector('.au-mac-wrap, input, select')) {
				var rawM = tx(tds[colMap.mac]);
				if (rawM && rawM !== '-') {
					var mm = rawM.match(/^([0-9a-f:*]{11,20})\s*\(([^)]+)\)$/i), mWrap = mkEl('span', 'au-mac-wrap');
					mWrap.appendChild(mkEl('span', '', mm ? mm[1] : rawM));
					if (mm && mm[2]) mWrap.appendChild(mkEl('span', 'au-mac-vendor', mm[2]));
					tds[colMap.mac].textContent = ''; tds[colMap.mac].appendChild(mWrap);
				}
			}
			if (colMap.ttl >= 0 && tds[colMap.ttl] && !tds[colMap.ttl].querySelector('input, select')) {
				var ttlEl = tds[colMap.ttl].querySelector('.au-lease-ttl');
				var rawT = tx(ttlEl || tds[colMap.ttl]);
				if (rawT && rawT !== '-') {
					var isPerm = /unlimited|infinite|永久|无限/i.test(rawT);
					var tk = isPerm ? 'perm' : (/expired|已过期/i.test(rawT) ? 'exp' : (/^(?:0h\s*)?\d{1,2}m|\b\d{1,2}s$/i.test(rawT) && !/[1-9]\d*h|d|天|小时/i.test(rawT) ? 'low' : 'ok'));
					var lblT = isPerm ? (isZh ? '∞ 永久' : '∞ Unlimited') : rawT;
					if (ttlEl) {
						if (ttlEl.textContent !== lblT) ttlEl.textContent = lblT;
						sa(ttlEl, 'data-au-ttl', tk);
					} else {
						var ttl = mkEl('span', 'au-lease-ttl', lblT);
						ttl.setAttribute('data-au-ttl', tk);
						tds[colMap.ttl].textContent = ''; tds[colMap.ttl].appendChild(ttl);
					}
				}
			}
		}
		if (opts && opts.sortByBand && rows.length > 1) {
			var apiL = netApi(), macMap = macNetStore();
			if (apiL.leaseRank && apiL.reorder) {
				apiL.reorder(rows, function (row) {
					var cs = row.querySelectorAll(':scope > .td, :scope > td'), mac = '';
					if (colMap.mac >= 0 && cs[colMap.mac]) {
						var mm0 = tx(cs[colMap.mac]).match(/([0-9a-f]{2}(?::[0-9a-f]{2}){5})/i);
						if (mm0) mac = mm0[1].toLowerCase();
					}
					if (!mac) {
						for (var ci = 0; ci < cs.length; ci++) {
							var mm1 = tx(cs[ci]).match(/([0-9a-f]{2}(?::[0-9a-f]{2}){5})/i);
							if (mm1) { mac = mm1[1].toLowerCase(); break; }
						}
					}
					var rec = mac && macMap[mac];
					return apiL.leaseRank(rec && rec.tag ? rec.tag : 'LAN');
				}, true);
			}
		}
		return count;
	};
	var staticCnt = setupCard(staticTbl, isZh ? '静态租约' : 'Static Leases', '', { foldDescr: true, elevateAdd: true });
	var v4Cnt = setupCard(v4Tbl, isZh ? '已分配的 DHCPv4 租约' : 'Active DHCPv4 Leases', 'ok', { hideEmptyMeta: true, sortByBand: true });
	var v6Cnt = setupCard(v6Tbl, isZh ? '已分配的 DHCPv6 租约' : 'Active DHCPv6 Leases', 'cyan', { hideEmptyMeta: true, sortByBand: true });
	var heroHost = leasesRoot.querySelector(':scope > .cbi-section-node') || leasesRoot;
	var hero = heroHost.querySelector(':scope > .au-dhcp-hero');
	var applyFilter = function (q) {
		var needle = (q || '').trim().toLowerCase(), allRows = leasesRoot.querySelectorAll('.table ' + rowSel);
		for (var i = 0; i < allRows.length; i++) {
			if (!needle || (allRows[i].textContent || '').toLowerCase().indexOf(needle) !== -1) allRows[i].removeAttribute('data-au-search-hide');
			else allRows[i].setAttribute('data-au-search-hide', '1');
		}
	};
	if (!hero) {
		var kpiHtml = function (tone, lbl, key, sub) {
			return '<div class="au-dhcp-kpi" data-tone="' + tone + '"><span class="au-dhcp-kpi-lbl"><i class="au-dhcp-kpi-dot"></i>' + lbl + '</span><span class="au-dhcp-kpi-val" data-kpi="' + key + '">0</span><span class="au-dhcp-kpi-sub">' + sub + '</span></div>';
		};
		hero = mkEl('div', 'au-dhcp-hero');
		hero.innerHTML =
			kpiHtml('ok', isZh ? '活跃 DHCPv4' : 'Active DHCPv4', 'v4', isZh ? '当前在线分配设备' : 'Active IPv4 clients')
			+ kpiHtml('cyan', isZh ? '活跃 DHCPv6' : 'Active DHCPv6', 'v6', isZh ? 'IPv6 地址租约' : 'Active IPv6 leases')
			+ kpiHtml('indigo', isZh ? '静态 IP 绑定' : 'Static Leases', 'st', isZh ? '已固定分配规则' : 'Pinned reservations')
			+ '<div class="au-dhcp-search-box"><span class="au-dhcp-kpi-lbl">' + (isZh ? '客户端快速检索' : 'Quick Client Filter') + '</span><div class="au-dhcp-search-wrap"><span class="au-dhcp-search-ico">' + svgIcon(14, 2, '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>') + '</span><input type="text" class="au-dhcp-search-input" placeholder="' + (isZh ? '搜索主机名 / IP / MAC...' : 'Filter host / IP / MAC...') + '" /><button type="button" class="au-dhcp-search-clear" title="' + (isZh ? '清除' : 'Clear') + '">×</button></div></div>';
		var sInput = hero.querySelector('.au-dhcp-search-input'), sClr = hero.querySelector('.au-dhcp-search-clear');
		sInput.addEventListener('input', function () { sClr.classList.toggle('is-show', !!sInput.value); applyFilter(sInput.value); });
		sClr.addEventListener('click', function () { sInput.value = ''; sClr.classList.remove('is-show'); applyFilter(''); sInput.focus(); });
		heroHost.insertBefore(hero, heroHost.firstChild);
	}
	var kMap = { v4: v4Cnt, v6: v6Cnt, st: staticCnt };
	Object.keys(kMap).forEach(function (k) { var el = hero.querySelector('[data-kpi="' + k + '"]'); if (el && el.textContent !== String(kMap[k])) el.textContent = String(kMap[k]); });
	var activeInp = hero.querySelector('.au-dhcp-search-input');
	if (activeInp && activeInp.value) applyFilter(activeInp.value);
}
function enhanceDiagnostics(scope) {
	var outBox = scope.querySelector('#command-output');
	var ta = outBox ? outBox.querySelector('textarea') : null;
	if (!outBox || !ta) return;
	var isZh = isZhDoc(), pApi = pg();
	var head = outBox.querySelector(':scope > .au-diag-head');
	var busy = !!scope.querySelector('.diag-action .cbi-button[disabled]');
	if (!head) {
		head = mkEl('div', 'au-diag-head');
		var st = mkEl('span', 'au-diag-status');
		st.innerHTML = '<i class="au-diag-dot" aria-hidden="true"></i><span class="au-diag-st-txt"></span>';
		var acts = mkEl('div', 'au-diag-acts');
		var btnCopy = mkBtn('cbi-button cbi-button-neutral', isZh ? '复制输出' : 'Copy');
		if (pApi.bindCopyAction) pApi.bindCopyAction(btnCopy, function () { return ta.value || ta.textContent || ''; }, isZh);
		var btnClr = mkBtn('cbi-button cbi-button-neutral', isZh ? '清空' : 'Clear');
		btnClr.addEventListener('click', function () { ta.textContent = ''; });
		acts.appendChild(btnCopy); acts.appendChild(btnClr);
		head.appendChild(st); head.appendChild(acts);
		outBox.insertBefore(head, ta);
	}
	head.classList.toggle('is-busy', busy);
	var stTxt = head.querySelector('.au-diag-st-txt');
	if (stTxt) stTxt.textContent = busy ? (isZh ? '正在执行诊断命令…' : 'Running command…') : (isZh ? '诊断终端输出 · 就绪' : 'Diagnostic Console · Ready');
}
function enhanceNetworkRoutes(scope) {
	var ICO = icoMap();
	var tabItems = scope.querySelectorAll('ul.cbi-tabmenu > li > a');
	for (var i = 0; i < tabItems.length; i++) {
		var a = tabItems[i];
		if (a.querySelector('.au-tab-ico')) continue;
		var ico = /rule|规则/.test(tx(a).toLowerCase()) ? (ICO.filter || '') : (ICO.routes || '');
		a.insertBefore(mkIco('au-tab-ico', 14, 2, ico), a.firstChild);
	}
	elevateAll(scope);
}
function enhanceFirewallUI(scope, page) {
	var isZhFw = isZhDoc(), ICO = icoMap();
	if (page === 'admin-network-firewall-zones') {
		var fwDefs = scope.querySelectorAll('#cbi-firewall-defaults');
		attachHeadIcon(fwDefs[0] && fwDefs[0].querySelector(':scope > h3'), ICO.shield || '');
		attachHeadIcon(fwDefs[1] && fwDefs[1].querySelector(':scope > h3'), ICO.zap || '');
		attachHeadIcon(scope.querySelector('#cbi-firewall-zone h3'), ICO.routes || '');
	}
	var fwSels = scope.querySelectorAll('#cbi-firewall-defaults select, #cbi-firewall-zone select');
	var syncFwPol = function (s) {
		var opt = s.options && s.selectedIndex >= 0 ? s.options[s.selectedIndex] : null;
		var txt = ((s.value || '') + ' ' + (opt ? opt.textContent : '')).trim();
		var p = /\baccept\b|接受/i.test(txt) ? 'accept' : (/\breject\b|拒绝/i.test(txt) ? 'reject' : (/\bdrop\b|丢弃/i.test(txt) ? 'drop' : ''));
		if (p) sa(s, 'data-au-fw-pol', p);
		else if (s.hasAttribute('data-au-fw-pol')) s.removeAttribute('data-au-fw-pol');
	};
	for (var si = 0; si < fwSels.length; si++) {
		syncFwPol(fwSels[si]);
		if (!fwSels[si].__auPolBound) {
			fwSels[si].__auPolBound = 1;
			fwSels[si].addEventListener('change', function () { syncFwPol(this); });
		}
	}
	var fwSecs = scope.querySelectorAll('.cbi-section');
	for (var fs = 0; fs < fwSecs.length; fs++) {
		var fsec = fwSecs[fs];
		var fTxt = tx(fsec);
		if (!fsec.querySelector('.table, .cbi-value, button, input, select') && /firewall4|nftables|iptables/i.test(fTxt) && fTxt.length < 120) {
			fsec.classList.add('au-fw4-banner');
		} else {
			elevateSectionAdd(fsec);
		}
	}
	var ruleCells = scope.querySelectorAll('.table .tr:not(.table-titles):not(.cbi-section-table-titles) > .td:nth-child(3)');
	for (var r = 0; r < ruleCells.length; r++) {
		var rc = ruleCells[r];
		if (rc.querySelector('select, input, button')) continue;
		var rtxt = tx(rc);
		var act = /accept|接受|允许/i.test(rtxt) ? 'accept'
			: (/reject|拒绝/i.test(rtxt) ? 'reject'
			: (/drop|丢弃/i.test(rtxt) ? 'drop' : ''));
		if (act) sa(rc, 'data-au-fw-act', act);
	}
	if (page === 'admin-network-firewall-rules') {
		var fwTbl = scope.querySelector('.cbi-tblsection .table, .cbi-section .table');
		if (fwTbl) attachTableSearch(fwTbl, isZhFw ? '按规则名、端口或协议筛选…' : 'Filter traffic rules…', 6);
	}
}
function runNetworkPages(root) {
	var page = document.body ? (document.body.getAttribute('data-page') || '') : '';
	var scope = (root || document).querySelector('#view .sb-scene.active') || (root || document);
	if (page === 'admin-network-wireless')
		enhanceWirelessUI(scope);
	else if (page === 'admin-network-network')
		enhanceInterfacesUI(scope);
	if (/^admin-network-routes|^admin-network-dhcp|^admin-network-dns/.test(page)) {
		var badges = scope.querySelectorAll('.table .ifacebadge, .cbi-dropdown .ifacebadge');
		for (var b = 0; b < badges.length; b++) {
			var bd = badges[b];
			var bt = bd.getAttribute('data-au-dev') || ownText(bd);
			if (bt && !bd.getAttribute('data-au-dev')) bd.setAttribute('data-au-dev', bt);
			var btClean = bt.replace(/^\(([^()]+)\)$/, '$1').trim();
			sa(bd, 'data-au-net-tone', /^(lo|loopback|-)$/i.test(btClean) ? 'muted' : resolveNet(btClean).tone);
			decorateDeviceBadge(bd);
		}
	}
	if (page.indexOf('admin-network-firewall') === 0) enhanceFirewallUI(scope, page);
	if (page === 'admin-network-diagnostics') enhanceDiagnostics(scope);
	if (page.indexOf('admin-network-dns') === 0) enhanceDnsWorkbench(scope);
	if (page.indexOf('admin-network-dhcp') === 0) enhanceDhcpConsole(scope);
	if (page.indexOf('admin-network-routes') === 0) enhanceNetworkRoutes(scope);
	if (page === 'admin-network-eqos') {
		elevateAll(scope);
		attachHeadIcon(scope.querySelector('#cbi-eqos-device h3'), icoMap().gauge || '');
	}
}
return baseclass.extend({
	__init__: function () {
		if (pg().observePage) pg().observePage(runNetworkPages);
		else runNetworkPages(document);
	}
});
