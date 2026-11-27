'use strict';
'require baseclass';
'require dom';
'require ui';

/**
 * Aurora UI-Kit — Theme-Decoupled OpenWrt LuCI Component Library
 * Copyright (C) 2026 SundayRX — Apache-2.0
 */

function getDefaultColumns() {
	return [
		{
			tone: 'blue',
			title: _('Include Scope'),
			emptyHint: _('Empty = keep all items'),
			buckets: [
				{ key: 'include_groups',   label: _('Group'),   short: _('Grp'), trim: true,  mono: false, placeholder: _('Add group and press Enter...') },
				{ key: 'include_keywords', label: _('Keyword'), short: _('Kw'),  trim: true,  mono: false, placeholder: _('Add keyword and press Enter...') },
				{ key: 'include_regex',    label: _('Regex'),   short: _('Re'),  trim: false, mono: true,  placeholder: _('Add regex pattern...') }
			]
		},
		{
			tone: 'red',
			title: _('Exclude Blacklist'),
			emptyHint: _('No exclusions configured'),
			buckets: [
				{ key: 'exclude_groups',   label: _('Group'),   short: _('Grp'), trim: true,  mono: false, placeholder: _('Exclude group and press Enter...') },
				{ key: 'exclude_keywords', label: _('Keyword'), short: _('Kw'),  trim: true,  mono: false, placeholder: _('Exclude keyword and press Enter...') },
				{ key: 'exclude_regex',    label: _('Regex'),   short: _('Re'),  trim: false, mono: true,  placeholder: _('Exclude regex...') }
			]
		},
		{
			tone: 'green',
			title: _('Force Include'),
			emptyHint: _('Overrides exclusions'),
			buckets: [
				{ key: 'force_include_keywords', label: _('Keyword'), short: _('Kw'), trim: true,  mono: false, placeholder: _('Force-include keyword...') },
				{ key: 'force_include_regex',    label: _('Regex'),   short: _('Re'), trim: false, mono: true,  placeholder: _('Force-include regex...') }
			]
		}
	];
}

function isDomNode(v) {
	return !!(v && ((typeof Node !== 'undefined' && v instanceof Node) ||
		(typeof dom !== 'undefined' && typeof dom.elem === 'function' && dom.elem(v))));
}

function appendText(target, str) {
	if (typeof document !== 'undefined' && typeof document.createTextNode === 'function')
		target.appendChild(document.createTextNode(str));
	else
		target.appendChild(str);
}

function focusEl(el) {
	if (el && !el.disabled && typeof el.focus === 'function')
		el.focus();
}

function clearNode(node) {
	if (!node) return;
	if (typeof dom !== 'undefined' && typeof dom.content === 'function')
		dom.content(node, []);
	else
		node.textContent = '';
}

function emitEvent(node, name, detail) {
	if (!node || typeof node.dispatchEvent !== 'function')
		return;
	var ev;
	if (typeof CustomEvent === 'function')
		ev = new CustomEvent(name, { bubbles: true, detail: detail });
	else if (typeof Event === 'function')
		ev = new Event(name, { bubbles: true });
	else
		ev = { type: name, bubbles: true, detail: detail };
	node.dispatchEvent(ev);
}

function appendContent(target, content) {
	if (content == null || content === false)
		return;
	if (Array.isArray(content)) {
		for (var i = 0; i < content.length; i++)
			appendContent(target, content[i]);
	} else if (isDomNode(content)) {
		target.appendChild(content);
	} else {
		appendText(target, String(content));
	}
}

function copyToClipboard(text, onDone, hostNode, canCopy) {
	var str = String(text == null ? '' : text);
	function allowed() {
		return typeof canCopy !== 'function' || !!canCopy();
	}
	if (!allowed())
		return;
	try {
		var secure = typeof window === 'undefined' || window.isSecureContext !== false;
		if (secure && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
			Promise.resolve(navigator.clipboard.writeText(str)).then(function () {
				if (!allowed())
					return;
				if (onDone) onDone(true);
			}, function () {
				if (!allowed())
					return;
				fallbackCopy(str, onDone, hostNode, canCopy);
			});
			return;
		}
	} catch (e) {}
	fallbackCopy(str, onDone, hostNode, canCopy);
}

function fallbackCopy(str, onDone, hostNode, canCopy) {
	if (typeof canCopy === 'function' && !canCopy())
		return;
	var ok = false;
	var host = (hostNode && typeof hostNode.appendChild === 'function') ? hostNode : (typeof document !== 'undefined' ? document.body : null);
	if (!host || typeof document === 'undefined') {
		if (onDone) onDone(false);
		return;
	}
	var ta = document.createElement('textarea');
	ta.value = str;
	ta.className = 'au-qr-copy-buf';
	ta.setAttribute('readonly', '');
	ta.setAttribute('tabindex', '-1');
	ta.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;padding:0;border:0;opacity:0;pointer-events:none;';
	host.appendChild(ta);
	try {
		ta.focus();
		ta.select();
		if (typeof ta.setSelectionRange === 'function')
			ta.setSelectionRange(0, str.length);
		ok = document.execCommand('copy') === true;
	} catch (e) {
		ok = false;
	} finally {
		if (ta.parentNode) ta.parentNode.removeChild(ta);
	}
	if (typeof canCopy === 'function' && !canCopy())
		return;
	if (onDone) onDone(ok);
}

function createCopySvg() {
	var ns = 'http://www.w3.org/2000/svg';
	var svg = document.createElementNS(ns, 'svg');
	var path = document.createElementNS(ns, 'path');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('aria-hidden', 'true');
	svg.setAttribute('focusable', 'false');
	path.setAttribute('d', 'M9 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Zm6-4V3a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h1');
	path.setAttribute('fill', 'none');
	path.setAttribute('stroke', 'currentColor');
	path.setAttribute('stroke-width', '1.7');
	path.setAttribute('stroke-linecap', 'round');
	path.setAttribute('stroke-linejoin', 'round');
	svg.appendChild(path);
	return svg;
}

function isNodeConnected(node) {
	return !!(node && typeof document !== 'undefined' && document.documentElement &&
		typeof document.documentElement.contains === 'function' && document.documentElement.contains(node));
}

function qrCountClass(n) {
	if (n <= 1) return 'is-count-1';
	if (n === 2) return 'is-count-2';
	if (n === 3) return 'is-count-3';
	return 'is-count-multi';
}

var searchSelectDismissBound = false;
function closeSearchSelects(except) {
	if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function')
		return;
	var openNodes = document.querySelectorAll('.au-sselect.is-open');
	for (var i = 0; i < openNodes.length; i++) {
		if (openNodes[i] !== except && typeof openNodes[i].close === 'function')
			openNodes[i].close();
	}
}

function bindSearchSelectDismissOnce() {
	if (searchSelectDismissBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function')
		return;
	searchSelectDismissBound = true;
	document.addEventListener('click', function (ev) {
		var owner = ev.target && typeof ev.target.closest === 'function' ? ev.target.closest('.au-sselect') : null;
		closeSearchSelects(owner || null);
	});
	document.addEventListener('keydown', function (ev) {
		if (ev.key === 'Escape')
			closeSearchSelects(null);
	});
}

function positionHelpPop(wrap) {
	if (!wrap || typeof wrap.querySelector !== 'function' || typeof wrap.getBoundingClientRect !== 'function')
		return;
	var pop = wrap.querySelector('.au-help-pop');
	if (!pop)
		return;
	var trigger = wrap.querySelector('.au-help-dot') || wrap;
	var rect = trigger.getBoundingClientRect();
	var docEl = typeof document !== 'undefined' ? document.documentElement : null;
	var vw = (typeof window !== 'undefined' && window.innerWidth) || (docEl && docEl.clientWidth) || 1024;
	var vh = (typeof window !== 'undefined' && window.innerHeight) || (docEl && docEl.clientHeight) || 768;
	pop.classList.remove('au-pop-right', 'au-pop-up');
	pop.classList.add('au-pop-fixed');
	var prevDisp = pop.style.display;
	var prevVis = pop.style.visibility;
	var needMeasure = !pop.offsetWidth || !pop.offsetHeight;
	if (needMeasure) {
		pop.style.visibility = 'hidden';
		pop.style.display = 'block';
	}
	var popW = pop.offsetWidth || 300;
	var popH = pop.offsetHeight || 160;
	if (needMeasure) {
		pop.style.display = prevDisp;
		pop.style.visibility = prevVis;
	}
	var pad = 12;
	var gap = 8;
	var left = Math.max(pad, Math.min(vw - popW - pad, rect.left));
	var canBelow = rect.bottom + gap + popH <= vh - pad;
	var canAbove = rect.top - gap - popH >= pad;
	var top;
	if (!canBelow && (canAbove || rect.top > vh - rect.bottom)) {
		pop.classList.add('au-pop-up');
		top = Math.max(pad, rect.top - gap - popH);
	} else {
		top = Math.min(vh - popH - pad, rect.bottom + gap);
	}
	top = Math.max(pad, Math.min(vh - popH - pad, top));
	pop.style.left = Math.round(left) + 'px';
	pop.style.top = Math.round(top) + 'px';
}

function closeOpenHelp(except) {
	if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function')
		return;
	var nodes = document.querySelectorAll('.au-help.au-open');
	for (var i = 0; i < nodes.length; i++) {
		if (nodes[i] !== except) {
			nodes[i].classList.remove('au-open');
			var btn = nodes[i].querySelector('.au-help-dot');
			if (btn) btn.setAttribute('aria-expanded', 'false');
		}
	}
}

function syncOpenHelpPositions() {
	if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function')
		return;
	var docEl = document.documentElement;
	var vh = (typeof window !== 'undefined' && window.innerHeight) || (docEl && docEl.clientHeight) || 768;
	var nodes = document.querySelectorAll('.au-help.au-open');
	for (var i = 0; i < nodes.length; i++) {
		var r = nodes[i].getBoundingClientRect();
		if (r.bottom < 0 || r.top > vh) {
			nodes[i].classList.remove('au-open');
			var btn = nodes[i].querySelector('.au-help-dot');
			if (btn) btn.setAttribute('aria-expanded', 'false');
		} else {
			positionHelpPop(nodes[i]);
		}
	}
}

var helpDismissBound = false;
function bindHelpDismissOnce() {
	if (helpDismissBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function')
		return;
	helpDismissBound = true;
	document.addEventListener('click', function (ev) {
		if (!ev.target || typeof ev.target.closest !== 'function' || !ev.target.closest('.au-help'))
			closeOpenHelp(null);
	});
	document.addEventListener('keydown', function (ev) {
		if (ev.key === 'Escape')
			closeOpenHelp(null);
	});
	if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
		window.addEventListener('scroll', syncOpenHelpPositions, { passive: true, capture: true });
		window.addEventListener('resize', syncOpenHelpPositions, { passive: true });
	}
}

function cloneFilterState(columns, raw, opts) {
	opts = opts || {};
	var parsed = {};
	if (typeof raw === 'string' && raw.trim()) {
		if (opts.strictParse) {
			parsed = JSON.parse(raw);
		} else {
			try { parsed = JSON.parse(raw) || {}; } catch (e) { parsed = {}; }
		}
	} else if (raw && typeof raw === 'object') {
		parsed = raw;
	} else if (opts.strictParse && raw != null && raw !== '') {
		throw new Error('Invalid filter object');
	}
	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
		if (opts.strictParse)
			throw new Error('Invalid filter object');
		parsed = {};
	}

	var values = {};
	var knownKeys = {};
	for (var c = 0; c < columns.length; c++) {
		var buckets = columns[c].buckets;
		for (var b = 0; b < buckets.length; b++) {
			var bkt = buckets[b];
			var k = bkt.key;
			knownKeys[k] = true;
			if (opts.strictParse && Object.prototype.hasOwnProperty.call(parsed, k) && !Array.isArray(parsed[k]))
				throw new Error('Invalid filter field');
			var arr = Array.isArray(parsed[k]) ? parsed[k] : [];
			var shouldTrim = bkt.trim !== false;
			values[k] = [];
			for (var i = 0; i < arr.length; i++) {
				var rawItem = arr[i] == null ? '' : String(arr[i]);
				var s = shouldTrim ? rawItem.trim() : rawItem;
				if ((shouldTrim ? s : (s.length > 0)) && (opts.allowDuplicates || values[k].indexOf(s) === -1))
					values[k].push(s);
			}
		}
	}

	var unknown = {};
	if (opts.preserveUnknown !== false) {
		var keys = Object.keys(parsed);
		for (var u = 0; u < keys.length; u++) {
			var uk = keys[u];
			if (!Object.prototype.hasOwnProperty.call(knownKeys, uk)) {
				try {
					unknown[uk] = parsed[uk] !== undefined ? JSON.parse(JSON.stringify(parsed[uk])) : undefined;
				} catch (e) {
					unknown[uk] = parsed[uk];
				}
			}
		}
	}
	return { values: values, unknown: unknown };
}

function serializeFilterState(columns, values, unknown, preserveUnknown) {
	var out = {};
	if (preserveUnknown !== false && unknown && typeof unknown === 'object') {
		var uKeys = Object.keys(unknown);
		for (var u = 0; u < uKeys.length; u++) {
			var uk = uKeys[u];
			if (unknown[uk] !== undefined)
				out[uk] = unknown[uk];
		}
	}
	for (var c = 0; c < columns.length; c++) {
		var buckets = columns[c].buckets;
		for (var b = 0; b < buckets.length; b++) {
			var k = buckets[b].key;
			if (Array.isArray(values[k]) && values[k].length > 0)
				out[k] = values[k].slice();
			else
				delete out[k];
		}
	}
	return JSON.stringify(out);
}

return baseclass.extend({
	apiVersion: 3,

	ensureStyles: function () {
		if (typeof document === 'undefined' || !document.head || typeof document.getElementById !== 'function')
			return;
		if (document.getElementById('aurora-ui-kit-css'))
			return;
		var href = (typeof L !== 'undefined' && typeof L.resource === 'function')
			? L.resource('aurora/ui-kit.css')
			: '/luci-static/resources/aurora/ui-kit.css';
		var link = document.createElement('link');
		link.id = 'aurora-ui-kit-css';
		link.rel = 'stylesheet';
		link.href = href;
		document.head.appendChild(link);
	},

	/* Tier 1 */

	createStatusPill: function (tone, label, opts) {
		this.ensureStyles();
		opts = opts || {};
		var t = tone || 'idle';
		var dot = E('span', { 'class': 'au-hero-pill-dot', 'aria-hidden': 'true' });
		var lbl = E('span', { 'class': 'au-hero-pill-label' });
		appendContent(lbl, label != null ? label : t);
		var cls = 'au-ui-kit au-hero-pill tone-' + t + (opts.pulse ? ' is-pulse' : '') + (opts.className ? ' ' + opts.className : '');
		var el = E('span', {
			'class': cls,
			'role': opts.role || null,
			'aria-live': opts.ariaLive || null
		}, [ dot, lbl ]);
		el.setState = function (nextTone, nextLabel, pulse) {
			var nt = nextTone || 'idle';
			var prev = el.className.split(/\s+/).filter(function (c) { return c && !/^tone-/.test(c) && c !== 'is-pulse'; });
			prev.push('tone-' + nt);
			if (pulse) prev.push('is-pulse');
			el.className = prev.join(' ');
			clearNode(lbl);
			appendContent(lbl, nextLabel != null ? nextLabel : nt);
			return el;
		};
		return el;
	},

	createActionBar: function (actions, opts) {
		this.ensureStyles();
		opts = opts || {};
		var align = opts.align || 'end';
		var nodes = [];
		if (Array.isArray(actions)) {
			for (var i = 0; i < actions.length; i++) {
				var act = actions[i];
				if (isDomNode(act)) {
					nodes.push(act);
				} else if (act) {
					var cls = 'cbi-button';
					if (act.primary) cls += ' cbi-button-apply';
					else if (act.danger) cls += ' cbi-button-negative';
					else if (act.positive) cls += ' cbi-button-positive';
					var b = E('button', {
						'type': 'button',
						'class': cls,
						'title': act.title || null,
						'disabled': act.disabled ? '' : null
					}, [ act.label || '' ]);
					if (typeof act.onClick === 'function')
						b.addEventListener('click', act.onClick);
					nodes.push(b);
				}
			}
		}
		return E('div', { 'class': 'au-ui-kit au-action-bar align-' + align + (opts.className ? ' ' + opts.className : '') }, nodes);
	},

	createCard: function (opts) {
		this.ensureStyles();
		opts = opts || {};
		var collapsible = !!opts.collapsible;
		var collapsed = collapsible && !!opts.collapsed;
		var children = [];

		var chev = collapsible
			? E('span', { 'class': 'au-wf-chev', 'aria-hidden': 'true' }, [ collapsed ? '▶' : '▼' ])
			: null;

		var hasHead = opts.icon || opts.title || opts.subtitle || opts.badge || (Array.isArray(opts.actions) && opts.actions.length) || collapsible;
		var bodyWrap = E('div', { 'class': 'au-card-body' + (collapsed ? ' collapsed' : '') });
		appendContent(bodyWrap, opts.body);

		if (hasHead) {
			var leftNodes = [];
			if (chev) leftNodes.push(chev);
			if (opts.icon) {
				var icoFrame = E('span', { 'class': 'au-icon-frame', 'aria-hidden': 'true' });
				appendContent(icoFrame, opts.icon);
				leftNodes.push(icoFrame);
			}
			var titleNodes = [];
			if (opts.title) {
				var titleEl = E('div', { 'class': 'au-card-title' });
				appendContent(titleEl, opts.title);
				titleNodes.push(titleEl);
			}
			if (opts.subtitle) {
				var subEl = E('div', { 'class': 'au-card-sub' });
				appendContent(subEl, opts.subtitle);
				titleNodes.push(subEl);
			}
			if (titleNodes.length)
				leftNodes.push(E('div', { 'class': 'au-card-titles' }, titleNodes));
			if (opts.badge) {
				if (isDomNode(opts.badge))
					leftNodes.push(opts.badge);
				else
					leftNodes.push(E('span', { 'class': 'au-wf-summary tone-' + (opts.badgeTone || 'idle') }, [ String(opts.badge) ]));
			}

			var headChildren = [ E('div', { 'class': 'au-card-head-left' }, leftNodes) ];
			if (Array.isArray(opts.actions) && opts.actions.length) {
				var actBar = this.createActionBar(opts.actions, { align: 'end' });
				actBar.addEventListener('click', function (ev) { ev.stopPropagation(); });
				headChildren.push(actBar);
			}

			var head = E('div', { 'class': 'au-card-head' + (collapsible ? ' is-collapsible' : '') }, headChildren);
			if (collapsible) {
				head.addEventListener('click', function () {
					collapsed = !collapsed;
					bodyWrap.classList.toggle('collapsed', collapsed);
					if (chev) chev.textContent = collapsed ? '▶' : '▼';
				});
			}
			children.push(head);
		}

		children.push(bodyWrap);

		if (opts.footer != null && opts.footer !== false) {
			var foot = E('div', { 'class': 'au-card-foot' });
			appendContent(foot, opts.footer);
			children.push(foot);
		}

		return E('section', { 'class': 'au-ui-kit au-card' + (opts.className ? ' ' + opts.className : '') }, children);
	},

	createMetricGrid: function (items, opts) {
		this.ensureStyles();
		opts = opts || {};
		var cols = Math.max(1, Math.min(4, Number(opts.columns) || (Array.isArray(items) && items.length > 0 && items.length < 4 ? items.length : 4)));
		var cards = [];
		if (Array.isArray(items)) {
			for (var i = 0; i < items.length; i++) {
				var item = items[i];
				var headEl = item.meta != null && item.meta !== ''
					? E('div', { 'class': 'au-kpi-head' }, [
						E('div', { 'class': 'au-kpi-label' }, [ item.label || '' ]),
						E('span', { 'class': 'au-kpi-meta' }, [ isDomNode(item.meta) ? item.meta : String(item.meta) ])
					])
					: E('div', { 'class': 'au-kpi-label' }, [ item.label || '' ]);
				var valCls = 'au-kpi-val' + (item.accent ? ' accent' : '') + (item.tone ? ' tone-' + item.tone : '');
				var valEl = E('span', { 'class': valCls });
				if (item.value == null) appendText(valEl, '—');
				else appendContent(valEl, item.value);
				var valRow = [ valEl ];
				if (item.unit)
					valRow.push(E('span', { 'class': 'au-kpi-unit' }, [ isDomNode(item.unit) ? item.unit : String(item.unit) ]));
				if (item.badge)
					valRow.push(isDomNode(item.badge) ? item.badge : E('span', { 'class': 'au-kpi-badge' + (item.badgeTone ? ' tone-' + item.badgeTone : '') }, [ String(item.badge) ]));
				var boxChildren = [ headEl, E('div', { 'class': 'au-kpi-val-row' }, valRow) ];
				if (item.sub != null && item.sub !== '' && item.sub !== false) {
					var subEl = E('div', { 'class': 'au-kpi-sub' });
					appendContent(subEl, item.sub);
					boxChildren.push(subEl);
				}
				cards.push(E('div', { 'class': 'au-kpi-box' }, boxChildren));
			}
		}
		return E('div', {
			'class': 'au-ui-kit au-metric-grid',
			'style': '--uk-metric-cols:' + cols
		}, cards);
	},

	createKeyValueList: function (rows, opts) {
		var kit = this;
		this.ensureStyles();
		opts = opts || {};
		var cols = Number(opts.columns) === 2 ? 2 : 1;
		var items = [];
		if (Array.isArray(rows)) {
			rows.forEach(function (row) {
				var valText = row.value != null ? String(row.value) : '—';
				var valEl = E('dd', { 'class': 'au-kv-v' + (row.mono ? ' is-mono' : '') }, [
					isDomNode(row.node) ? row.node : valText
				]);
				var valRow = [ valEl ];
				if (row.copyable && row.value != null && String(row.value).length) {
					var cpBtn = E('button', {
						'type': 'button',
						'class': 'au-kv-copy',
						'title': _('Copy')
					}, [ _('Copy') ]);
					cpBtn.addEventListener('click', function () {
						var wasConnected = isNodeConnected(cpBtn);
						var allowCopy = function () { return !wasConnected || isNodeConnected(cpBtn); };
						if (!allowCopy())
							return;
						copyToClipboard(valText, function (ok) {
							if (!allowCopy())
								return;
							if (ok) {
								cpBtn.textContent = _('Copied');
								cpBtn.classList.add('is-copied');
								kit.showToast(_('Copied'), 'ok', 1800);
								setTimeout(function () {
									cpBtn.textContent = _('Copy');
									cpBtn.classList.remove('is-copied');
								}, 1600);
							}
						}, null, allowCopy);
					});
					valRow.push(cpBtn);
				}
				var keyChildren = [ E('span', { 'class': 'au-kv-k-label' }, [ row.label || '' ]) ];
				if (row.sub != null && row.sub !== false && row.sub !== '') {
					var subK = E('span', { 'class': 'au-kv-sub' });
					appendContent(subK, row.sub);
					keyChildren.push(subK);
				}
				items.push(E('div', { 'class': 'au-kv-item' + (row.className ? ' ' + row.className : '') }, [
					E('dt', { 'class': 'au-kv-k' }, keyChildren),
					E('div', { 'class': 'au-kv-vwrap' }, valRow)
				]));
			});
		}
		return E('dl', {
			'class': 'au-ui-kit au-kv-list cols-' + cols + (opts.compact ? ' is-compact' : '') + (opts.align === 'between' ? ' is-between' : '') + (opts.className ? ' ' + opts.className : '')
		}, items);
	},

	createInlineAction: function (item) {
		this.ensureStyles();
		if (isDomNode(item))
			return item;
		item = item || {};
		var isLink = typeof item.href === 'string' && item.href.length > 0;
		var variant = item.variant === 'pill' ? ' is-pill' : '';
		var cls = 'au-inline-act' + variant + (item.className ? ' ' + item.className : '');
		var attrs = isLink
			? {
				'href': item.href,
				'target': item.target || null,
				'rel': item.rel || (item.target === '_blank' ? 'noopener noreferrer' : null),
				'class': cls,
				'title': item.title || null,
				'aria-label': item.ariaLabel || null
			}
			: {
				'type': 'button',
				'class': cls,
				'title': item.title || null,
				'aria-label': item.ariaLabel || null,
				'disabled': item.disabled ? '' : null
			};
		var node = E(isLink ? 'a' : 'button', attrs);
		var hasAffix = (item.prefix != null && item.prefix !== false) || (item.suffix != null && item.suffix !== false);
		var bodyTarget = hasAffix ? E('span', { 'class': 'au-inline-act-main' }) : node;
		if (item.prefix != null && item.prefix !== false)
			appendContent(node, item.prefix);
		if (item.content != null && item.content !== false) {
			appendContent(bodyTarget, item.content);
		} else {
			if (item.icon && item.iconPos !== 'end')
				appendContent(bodyTarget, item.icon);
			if (item.label != null && item.label !== false)
				appendContent(bodyTarget, String(item.label));
			if (item.icon && item.iconPos === 'end')
				appendContent(bodyTarget, item.icon);
		}
		if (hasAffix) node.appendChild(bodyTarget);
		if (item.suffix != null && item.suffix !== false)
			appendContent(node, item.suffix);
		if (typeof item.onClick === 'function')
			node.addEventListener('click', item.onClick);
		return node;
	},

	createInlineActions: function (items, opts) {
		var kit = this;
		this.ensureStyles();
		opts = opts || {};
		var alignCls = opts.align ? ' align-' + opts.align : '';
		var wrap = E('span', {
			'class': 'au-ui-kit au-inline-acts' + alignCls + (opts.className ? ' ' + opts.className : '')
		});
		function appendOne(item) {
			if (!item) return null;
			var spec = (!isDomNode(item) && opts.variant && !item.variant)
				? Object.assign({ variant: opts.variant }, item)
				: item;
			var el = kit.createInlineAction(spec);
			wrap.appendChild(el);
			return el;
		}
		if (Array.isArray(items)) {
			for (var i = 0; i < items.length; i++)
				appendOne(items[i]);
		}
		wrap.addAction = appendOne;
		return wrap;
	},

	createNotice: function (message, opts) {
		this.ensureStyles();
		opts = opts || {};
		var tone = opts.tone || 'info';
		var cls = 'au-ui-kit au-notice tone-' + tone +
			(opts.compact ? ' is-compact' : '') +
			(opts.accentBorder ? ' is-accent-border' : '') +
			(opts.className ? ' ' + opts.className : '');
		var el = E('div', {
			'class': cls,
			'role': opts.role || (tone === 'error' ? 'alert' : 'status'),
			'aria-live': opts.ariaLive || null,
			'hidden': opts.hidden ? '' : null
		});
		if (message != null && message !== false && message !== '')
			appendContent(el, message);
		el.setMessage = function (msg, nextTone) {
			if (nextTone) {
				var parts = el.className.split(/\s+/).filter(function (c) { return c && !/^tone-/.test(c); });
				parts.push('tone-' + nextTone);
				el.className = parts.join(' ');
			}
			clearNode(el);
			if (msg != null && msg !== false && msg !== '') {
				appendContent(el, msg);
				el.hidden = false;
			} else {
				el.hidden = true;
			}
			return el;
		};
		return el;
	},

	createSplitGrid: function (panels, opts) {
		this.ensureStyles();
		opts = opts || {};
		var cols = Math.max(1, Math.min(4, Number(opts.columns) || (Array.isArray(panels) && panels.length ? panels.length : 2)));
		var styleParts = ['--uk-split-cols:' + cols];
		if (opts.minWidth) styleParts.push('--uk-split-min:' + opts.minWidth);
		if (opts.gap) styleParts.push('--uk-split-gap:' + opts.gap);
		var grid = E('div', {
			'class': 'au-ui-kit au-split-grid' + (opts.className ? ' ' + opts.className : ''),
			'style': styleParts.join(';')
		});
		if (Array.isArray(panels)) {
			for (var i = 0; i < panels.length; i++)
				appendContent(grid, panels[i]);
		}
		return grid;
	},

	createFormField: function (opts) {
		this.ensureStyles();
		opts = opts || {};
		var tag = opts.tag === 'div' ? 'div' : 'label';
		var fieldEl = E(tag, {
			'class': 'au-ui-kit au-field' + (opts.className ? ' ' + opts.className : ''),
			'for': tag === 'label' && opts.forId ? opts.forId : null
		});
		if (opts.label != null && opts.label !== false && opts.label !== '') {
			var lblEl = E('span', { 'class': 'au-field-label' });
			appendContent(lblEl, opts.label);
			fieldEl.appendChild(lblEl);
		}
		if (opts.control != null && opts.control !== false)
			appendContent(fieldEl, opts.control);
		if (opts.hint != null && opts.hint !== false && opts.hint !== '') {
			var hintEl = E('p', { 'class': 'au-field-hint' });
			appendContent(hintEl, opts.hint);
			fieldEl.appendChild(hintEl);
		}
		return fieldEl;
	},

	createInlineInputRow: function (input, actions, opts) {
		this.ensureStyles();
		opts = opts || {};
		var row = E('div', { 'class': 'au-input-row' });
		if (input != null && input !== false)
			appendContent(row, input);
		if (Array.isArray(actions)) {
			for (var i = 0; i < actions.length; i++)
				appendContent(row, actions[i]);
		} else if (actions != null && actions !== false) {
			appendContent(row, actions);
		}
		var children = [ row ];
		if (opts.hint != null && opts.hint !== false && opts.hint !== '') {
			var hintEl = E('div', { 'class': 'au-field-hint' });
			appendContent(hintEl, opts.hint);
			children.push(hintEl);
		}
		return E('div', {
			'class': 'au-ui-kit au-input-wrap' + (opts.className ? ' ' + opts.className : ''),
			'style': opts.maxWidth ? ('max-width:' + opts.maxWidth) : null
		}, children);
	},

	createSearchSelect: function (opts) {
		this.ensureStyles();
		bindSearchSelectDismissOnce();
		opts = opts || {};
		var items = Array.isArray(opts.items) ? opts.items.slice() : [];
		var currentVal = opts.value != null ? String(opts.value) : '';
		var maxVisible = Math.max(1, Number(opts.maxVisible) || 60);

		var trigLead = E('span', { 'class': 'au-sselect-lead', 'aria-hidden': 'true' });
		var trigLabel = E('span', { 'class': 'au-sselect-label' });
		var trigCaret = E('span', { 'class': 'au-sselect-caret', 'aria-hidden': 'true' }, [ '▾' ]);
		var trigger = E('button', {
			'type': 'button',
			'class': 'au-sselect-trigger',
			'aria-haspopup': 'listbox',
			'aria-expanded': 'false',
			'aria-label': opts.ariaLabel || null
		}, [ trigLead, trigLabel, trigCaret ]);

		var searchInput = E('input', {
			'type': 'search',
			'class': 'au-sselect-search',
			'aria-label': opts.searchLabel || opts.placeholder || _('Search'),
			'placeholder': opts.placeholder || _('Search…')
		});
		var listEl = E('div', {
			'class': 'au-sselect-list',
			'role': 'listbox',
			'aria-label': opts.ariaLabel || null
		});
		var menuChildren = [ searchInput, listEl ];
		if (opts.footerHint) {
			var fHint = E('div', { 'class': 'au-field-hint' });
			appendContent(fHint, opts.footerHint);
			menuChildren.push(fHint);
		}
		var menu = E('div', { 'class': 'au-sselect-menu', 'hidden': '' }, menuChildren);
		var root = E('div', {
			'class': 'au-ui-kit au-sselect' + (opts.className ? ' ' + opts.className : '')
		}, [ trigger, menu ]);

		function findSelected() {
			for (var i = 0; i < items.length; i++) {
				if (String(items[i].value) === currentVal)
					return items[i];
			}
			return items[0] || null;
		}

		function syncTrigger() {
			var sel = findSelected();
			clearNode(trigLead);
			clearNode(trigLabel);
			if (sel) {
				if (sel.lead != null && sel.lead !== false)
					appendContent(trigLead, sel.lead);
				appendContent(trigLabel, sel.label != null ? String(sel.label) : String(sel.value));
			} else {
				appendText(trigLabel, opts.emptyLabel || _('Select…'));
			}
		}

		function renderOptions() {
			var q = (searchInput.value || '').trim();
			var matches = typeof opts.search === 'function'
				? opts.search(items, q)
				: items.filter(function (it) {
					if (!q) return true;
					var ql = q.toLowerCase();
					return String(it.label || '').toLowerCase().indexOf(ql) !== -1 ||
						String(it.sub || '').toLowerCase().indexOf(ql) !== -1 ||
						String(it.value || '').toLowerCase().indexOf(ql) !== -1;
				});
			clearNode(listEl);
			var slice = matches.slice(0, maxVisible);
			for (var i = 0; i < slice.length; i++) {
				(function (it) {
					var valStr = String(it.value);
					var isSel = valStr === currentVal;
					var leadEl = E('span', { 'class': 'au-sselect-lead', 'aria-hidden': 'true' });
					if (it.lead != null && it.lead !== false)
						appendContent(leadEl, it.lead);
					var mainEl = E('span', { 'class': 'au-sselect-main' }, [
						String(it.label != null ? it.label : valStr)
					]);
					if (it.sub)
						mainEl.appendChild(E('small', {}, [ String(it.sub) ]));
					var optBtn = E('button', {
						'type': 'button',
						'class': 'au-sselect-opt',
						'role': 'option',
						'aria-selected': String(isSel),
						'disabled': it.disabled ? '' : null
					}, [ leadEl, mainEl ]);
					if (it.meta != null && it.meta !== '')
						optBtn.appendChild(E('small', { 'class': 'au-sselect-meta' }, [ String(it.meta) ]));
					optBtn.addEventListener('click', function () {
						if (it.disabled) return;
						currentVal = valStr;
						syncTrigger();
						root.close();
						focusEl(trigger);
						if (typeof opts.onChange === 'function')
							opts.onChange(currentVal, it);
					});
					listEl.appendChild(optBtn);
				})(slice[i]);
			}
			if (matches.length > maxVisible) {
				listEl.appendChild(E('div', { 'class': 'au-field-hint' }, [
					opts.moreText || _('Type more characters to narrow the list.')
				]));
			}
			if (!matches.length) {
				listEl.appendChild(E('div', { 'class': 'au-field-hint' }, [
					opts.emptyText || _('No matching items')
				]));
			}
		}

		root.open = function () {
			closeSearchSelects(root);
			root.classList.add('is-open');
			menu.hidden = false;
			trigger.setAttribute('aria-expanded', 'true');
			renderOptions();
			focusEl(searchInput);
			return root;
		};
		root.close = function () {
			root.classList.remove('is-open');
			menu.hidden = true;
			trigger.setAttribute('aria-expanded', 'false');
			return root;
		};
		root.getValue = function () { return currentVal; };
		root.setValue = function (val) {
			currentVal = val != null ? String(val) : '';
			syncTrigger();
			if (!menu.hidden) renderOptions();
			return root;
		};
		root.setItems = function (nextItems) {
			items = Array.isArray(nextItems) ? nextItems.slice() : [];
			syncTrigger();
			if (!menu.hidden) renderOptions();
			return root;
		};

		trigger.addEventListener('click', function () {
			if (menu.hidden) root.open();
			else root.close();
		});
		searchInput.addEventListener('input', renderOptions);

		syncTrigger();
		return root;
	},

	createStatusBar: function (opts) {
		this.ensureStyles();
		opts = opts || {};
		var dotEl = E('span', { 'class': 'au-sbar-dot', 'aria-hidden': 'true' });
		var textEl = E('span', { 'class': 'au-sbar-text' });
		var metaEl = E('span', { 'class': 'au-sbar-meta' });
		var mainEl = E('div', { 'class': 'au-sbar-main' }, [ dotEl, textEl ]);
		var bar = E('div', {
			'class': 'au-ui-kit au-sbar tone-' + (opts.tone || 'idle') + (opts.className ? ' ' + opts.className : '')
		}, [ mainEl, metaEl ]);
		bar.setStatus = function (tone, text, meta) {
			var parts = bar.className.split(/\s+/).filter(function (c) { return c && !/^tone-/.test(c); });
			parts.push('tone-' + (tone || 'idle'));
			bar.className = parts.join(' ');
			clearNode(textEl);
			appendContent(textEl, text != null ? text : '');
			clearNode(metaEl);
			if (meta != null && meta !== false && meta !== '') {
				appendContent(metaEl, meta);
				metaEl.hidden = false;
			} else {
				metaEl.hidden = true;
			}
			return bar;
		};
		bar.setStatus(opts.tone || 'idle', opts.text || '', opts.meta);
		return bar;
	},

	createTagList: function (items, opts) {
		this.ensureStyles();
		opts = opts || {};
		var ul = E('ul', {
			'class': 'au-ui-kit au-tag-list' + (opts.className ? ' ' + opts.className : '')
		});
		if (Array.isArray(items)) {
			for (var i = 0; i < items.length; i++) {
				var it = items[i];
				var isObj = it && typeof it === 'object' && !isDomNode(it);
				var label = isObj ? it.label : it;
				var mono = isObj ? (it.mono !== undefined ? !!it.mono : !!opts.mono) : !!opts.mono;
				var tone = isObj ? (it.tone || opts.tone || '') : (opts.tone || '');
				var li = E('li', {
					'class': 'au-tag' + (mono ? ' is-mono' : '') + (tone ? ' tone-' + tone : '')
				});
				appendContent(li, label);
				ul.appendChild(li);
			}
		}
		return ul;
	},

	createDisclosure: function (opts) {
		this.ensureStyles();
		opts = opts || {};
		var body = E('div', { 'class': 'au-disc-body' });
		appendContent(body, opts.content);
		return E('details', {
			'class': 'au-ui-kit au-disc',
			'open': opts.open ? '' : null
		}, [
			E('summary', { 'class': 'au-disc-sum' }, [
				E('span', { 'class': 'au-disc-title' }, [ opts.summary || _('Details') ]),
				opts.badge ? E('span', { 'class': 'au-wf-summary tone-' + (opts.badgeTone || 'idle') }, [ String(opts.badge) ]) : ''
			]),
			body
		]);
	},

	createMasterDetail: function (opts) {
		this.ensureStyles();
		opts = opts || {};
		var items = Array.isArray(opts.items) ? opts.items : [];
		var selectedIdx = typeof opts.selectedIndex === 'number' ? opts.selectedIndex : 0;
		if (selectedIdx < 0 || selectedIdx >= items.length)
			selectedIdx = 0;

		var listCol = E('div', { 'class': 'au-md-list' });
		var detailCol = E('div', { 'class': 'au-md-detail' });
		var keyAttr = opts.itemKeyAttr || 'data-item-key';

		function updateDetail(idx) {
			clearNode(detailCol);
			var item = items[idx];
			if (!item) {
				detailCol.appendChild(E('div', { 'class': 'au-tfm-empty' }, [ opts.emptyText || _('No items available') ]));
				return;
			}
			if (typeof opts.renderDetail === 'function') {
				appendContent(detailCol, opts.renderDetail(item, idx));
			} else {
				detailCol.appendChild(E('div', { 'class': 'au-wf-detail-head' }, [
					E('span', { 'class': 'au-wf-detail-title' }, [ item.title || '' ]),
					item.statusLabel ? E('span', { 'class': 'au-wf-summary tone-' + (item.status || 'idle') }, [ item.statusLabel ]) : ''
				]));
				if (item.description || item.message)
					detailCol.appendChild(E('div', { 'class': 'au-md-desc' }, [ item.description || item.message ]));
			}
		}

		if (!items.length && opts.emptyListText) {
			listCol.appendChild(E('div', { 'class': 'au-tfm-empty' }, [ opts.emptyListText ]));
		} else {
			var lastGroup = '';
			items.forEach(function (it, idx) {
				if (it.group && it.group !== lastGroup) {
					lastGroup = it.group;
					listCol.appendChild(E('div', { 'class': 'au-wf-group' }, [ it.group ]));
				}
				var next = items[idx + 1];
				var hasNext = !!(next && ((!it.group && !next.group) || it.group === next.group));
				var subText = it.subtitle != null ? it.subtitle : it.meta;
				var btnAttrs = {
					'type': 'button',
					'class': 'au-wf-step st-' + (it.status || 'pending') + (hasNext ? ' has-next' : '') + (idx === selectedIdx ? ' selected' : ''),
					'aria-pressed': String(idx === selectedIdx)
				};
				if (it.key != null)
					btnAttrs[keyAttr] = String(it.key);
				var btnChildren = [
					E('span', { 'class': 'au-wf-step-num' }, [ it.badge || String(idx + 1) ]),
					E('span', { 'class': 'au-wf-step-info' }, [
						E('div', { 'class': 'au-wf-step-name' }, [ it.title || '' ]),
						subText ? E('div', { 'class': 'au-wf-step-meta' }, [ subText ]) : ''
					])
				];
				if (it.statusLabel || it.duration) {
					var rightChildren = [];
					if (it.statusLabel)
						rightChildren.push(E('span', { 'class': 'au-wf-step-badge st-' + (it.status || 'pending') }, [ it.statusLabel ]));
					if (it.duration)
						rightChildren.push(E('span', { 'class': 'au-wf-step-dur' }, [ it.duration ]));
					btnChildren.push(E('span', { 'class': 'au-wf-step-right' }, rightChildren));
				}
				var btn = E('button', btnAttrs, btnChildren);
				btn.addEventListener('click', function () {
					selectedIdx = idx;
					var all = listCol.querySelectorAll('.au-wf-step');
					for (var j = 0; j < all.length; j++) {
						all[j].classList.toggle('selected', j === idx);
						all[j].setAttribute('aria-pressed', String(j === idx));
					}
					updateDetail(idx);
					if (typeof opts.onSelect === 'function')
						opts.onSelect(idx, it);
				});
				listCol.appendChild(btn);
			});
		}
		updateDetail(selectedIdx);

		return E('div', { 'class': 'au-ui-kit au-md' }, [ listCol, detailCol ]);
	},

	createEmptyState: function (opts) {
		this.ensureStyles();
		opts = opts || {};
		var nodes = [
			E('div', { 'class': 'au-empty-title' }, [ opts.title || _('No items available') ])
		];
		if (opts.description)
			nodes.push(E('div', { 'class': 'au-empty-desc' }, [ opts.description ]));
		if (opts.action)
			nodes.push(this.createActionBar([ opts.action ], { align: 'center' }));
		return E('div', { 'class': 'au-ui-kit au-empty' }, nodes);
	},

	createHelpBadge: function (opts) {
		this.ensureStyles();
		bindHelpDismissOnce();
		opts = opts || {};

		var btn = E('button', {
			'type': 'button',
			'class': 'au-help-dot',
			'aria-label': opts.ariaLabel || _('Show help'),
			'aria-expanded': 'false'
		}, [ '?' ]);

		var bodyNodes = [];
		if (opts.title)
			bodyNodes.push(E('span', { 'class': 'au-help-pop-title', 'style': 'display:block' }, [ opts.title ]));

		if (Array.isArray(opts.lines)) {
			for (var i = 0; i < opts.lines.length; i++)
				bodyNodes.push(E('div', {}, [ opts.lines[i] ]));
		} else if (isDomNode(opts.content)) {
			bodyNodes.push(opts.content);
		} else if (opts.content != null) {
			bodyNodes.push(String(opts.content));
		}

		var pop = E('span', { 'class': 'au-help-pop', 'role': 'tooltip' }, bodyNodes);
		var wrap = E('span', { 'class': 'au-help au-ui-kit' }, [ btn, pop ]);

		pop.addEventListener('click', function (ev) {
			ev.stopPropagation();
		});
		wrap.addEventListener('mouseenter', function () { positionHelpPop(wrap); });
		btn.addEventListener('click', function (ev) {
			ev.preventDefault();
			ev.stopPropagation();
			var open = !wrap.classList.contains('au-open');
			closeOpenHelp(open ? wrap : null);
			wrap.classList.toggle('au-open', open);
			btn.setAttribute('aria-expanded', String(open));
			if (open) positionHelpPop(wrap);
		});

		return wrap;
	},

	/* Tier 2 */

	renderStatusHero: function (opts) {
		this.ensureStyles();
		opts = opts || {};

		var pill = this.createStatusPill(opts.status || 'idle', opts.statusLabel || opts.status || 'idle', { pulse: !!opts.pulse });
		var headingNodes = [];
		if (opts.title) {
			var titleEl = E('div', { 'class': 'au-hero-heading' });
			appendContent(titleEl, opts.title);
			headingNodes.push(titleEl);
		}
		if (opts.subtitleNode || opts.subtitle) {
			var subEl = E('div', { 'class': 'au-hero-sub' });
			appendContent(subEl, opts.subtitleNode || opts.subtitle);
			headingNodes.push(subEl);
		}
		var headingBlock = E('div', {}, headingNodes);

		var topChildren = [ E('div', { 'class': 'au-hero-title-group' }, [ pill, headingBlock ]) ];
		if (Array.isArray(opts.actions) && opts.actions.length) {
			var bar = this.createActionBar(opts.actions, { align: 'end' });
			bar.classList.add('au-hero-actions');
			topChildren.push(bar);
		}

		var children = [ E('div', { 'class': 'au-hero-top' }, topChildren) ];
		function buildAlert(al) {
			if (!al) return null;
			if (isDomNode(al)) return al;
			if (!al.text && !al.node) return null;
			var el = E('div', {
				'class': 'au-hero-alert tone-' + (al.tone || 'warn'),
				'role': al.role || 'status',
				'hidden': al.hidden ? '' : null
			});
			appendContent(el, al.node || al.text);
			return el;
		}
		var alNode;
		if (!opts.alertAfterKpis && (alNode = buildAlert(opts.alert)))
			children.push(alNode);

		if (Array.isArray(opts.kpis) && opts.kpis.length) {
			var grid = this.createMetricGrid(opts.kpis, { columns: opts.kpiColumns || 4 });
			grid.classList.add('au-hero-kpis');
			children.push(grid);
		}

		if (opts.alertAfterKpis && (alNode = buildAlert(opts.alert)))
			children.push(alNode);

		if (Array.isArray(opts.alerts)) {
			opts.alerts.forEach(function (al) {
				var n = buildAlert(al);
				if (n) children.push(n);
			});
		}

		var hero = E('section', { 'class': 'au-ui-kit au-hero' + (opts.className ? ' ' + opts.className : '') }, children);
		if (opts.extra != null && opts.extra !== false)
			appendContent(hero, opts.extra);
		return hero;
	},

	renderStepWorkflow: function (opts) {
		this.ensureStyles();
		opts = opts || {};

		var collapsed = !!opts.collapsed;
		var collapsible = opts.collapsible !== false;
		var steps = Array.isArray(opts.steps) ? opts.steps : [];

		var chev = E('span', { 'class': 'au-wf-chev' }, [ collapsed ? '▶' : '▼' ]);
		var hint = E('span', { 'class': 'au-wf-toggle-hint' }, [ collapsed ? _('Expand details') : _('Collapse') ]);

		var headLeft = [];
		if (collapsible) headLeft.push(chev);
		headLeft.push(E('span', { 'class': 'au-wf-title' }, [ opts.title || _('Workflow') ]));
		if (opts.badge) {
			if (isDomNode(opts.badge))
				headLeft.push(opts.badge);
			else
				headLeft.push(E('span', { 'class': 'au-wf-badge' }, [ String(opts.badge) ]));
		}
		if (opts.helpBadge) {
			var hb = isDomNode(opts.helpBadge) ? opts.helpBadge : this.createHelpBadge(opts.helpBadge);
			hb.addEventListener('click', function (ev) { ev.stopPropagation(); });
			headLeft.push(hb);
		}
		if (opts.summary) {
			if (isDomNode(opts.summary))
				headLeft.push(opts.summary);
			else
				headLeft.push(E('span', { 'class': 'au-wf-summary tone-' + (opts.summaryTone || 'idle') }, [ String(opts.summary) ]));
		}

		var head = E('div', { 'class': 'au-wf-head' + (collapsible ? ' is-collapsible' : '') }, [
			E('div', { 'class': 'au-wf-head-left' }, headLeft),
			collapsible ? hint : ''
		]);

		var body = E('div', { 'class': 'au-wf-body' + (collapsed ? ' collapsed' : '') });
		if (opts.notice) {
			if (isDomNode(opts.notice)) {
				body.appendChild(opts.notice);
			} else if (opts.notice.text) {
				body.appendChild(E('div', {
					'class': 'au-wf-notice tone-' + (opts.notice.tone || 'info'),
					'role': 'status'
				}, [ String(opts.notice.text) ]));
			}
		}

		var defaultDetail = function (st) {
			var nodes = [
				E('div', { 'class': 'au-wf-detail-head' }, [
					E('span', { 'class': 'au-wf-detail-title' }, [ st.title || '' ]),
					st.statusLabel ? E('span', { 'class': 'au-wf-summary tone-' + (st.status || 'idle') }, [ st.statusLabel ]) : ''
				])
			];
			if (st.subtitle || st.message)
				nodes.push(E('div', { 'class': 'au-md-desc' }, [ st.subtitle || st.message ]));
			if (Array.isArray(st.details) && st.details.length) {
				var kvNodes = [];
				for (var d = 0; d < st.details.length; d++) {
					kvNodes.push(E('div', { 'class': 'au-wf-kv' }, [
						E('div', { 'class': 'au-wf-k' }, [ st.details[d].label || '' ]),
						E('div', { 'class': 'au-wf-v' }, [ st.details[d].value != null ? String(st.details[d].value) : '—' ])
					]));
				}
				nodes.push(E('div', { 'class': 'au-wf-detail-list' }, kvNodes));
			}
			if (st.progress && typeof st.progress.percent === 'number') {
				var dpct = Math.max(0, Math.min(100, Math.round(st.progress.percent)));
				var dpChildren = [
					E('div', { 'class': 'au-wf-progress-meta' }, [
						E('strong', {}, [ st.progress.label || '' ]),
						E('span', {}, [ dpct + '%' ])
					]),
					E('div', { 'class': 'au-wf-track' }, [
						E('div', { 'class': 'au-wf-fill' + (st.status === 'partial' ? ' tone-warn' : ''), 'style': 'width:' + dpct + '%' })
					])
				];
				if (st.progress.detail)
					dpChildren.push(E('div', { 'class': 'au-wf-detail-prog-sub' }, [ st.progress.detail ]));
				if (st.progress.warn)
					dpChildren.push(E('div', { 'class': 'au-wf-detail-prog-warn' }, [ st.progress.warn ]));
				nodes.push(E('div', { 'class': 'au-wf-detail-progress' }, dpChildren));
			}
			if (st.diagnostic && (st.diagnostic.title || (Array.isArray(st.diagnostic.lines) && st.diagnostic.lines.length))) {
				var diagNodes = [];
				if (st.diagnostic.title)
					diagNodes.push(E('div', { 'class': 'au-wf-diag-title' }, [ st.diagnostic.title ]));
				if (Array.isArray(st.diagnostic.lines)) {
					for (var l = 0; l < st.diagnostic.lines.length; l++) {
						if (st.diagnostic.lines[l])
							diagNodes.push(E('p', { 'class': 'au-wf-diag-line' }, [ st.diagnostic.lines[l] ]));
					}
				}
				nodes.push(E('div', { 'class': 'au-wf-diag tone-' + (st.diagnostic.tone || 'warn') }, diagNodes));
			}
			if (st.checks && Array.isArray(st.checks.items) && st.checks.items.length) {
				var chkList = [];
				for (var c = 0; c < st.checks.items.length; c++)
					chkList.push(E('li', {}, [ st.checks.items[c] ]));
				if (st.checks.title)
					nodes.push(E('h5', { 'class': 'au-wf-checks-title' }, [ st.checks.title ]));
				nodes.push(E('ul', { 'class': 'au-wf-checks' }, chkList));
			}
			return nodes;
		};

		var md = this.createMasterDetail({
			items: steps,
			selectedIndex: opts.selectedIndex,
			itemKeyAttr: opts.itemKeyAttr,
			emptyListText: opts.emptyListText,
			emptyText: opts.emptyDetailText || opts.emptyText || _('No step selected'),
			onSelect: opts.onSelect,
			renderDetail: typeof opts.renderDetail === 'function' ? opts.renderDetail : defaultDetail
		});
		md.classList.add('au-wf-grid');
		body.appendChild(md);

		if (Array.isArray(opts.delivery) && opts.delivery.length) {
			var delivNodes = [];
			for (var m = 0; m < opts.delivery.length; m++) {
				var dm = opts.delivery[m];
				var textAttrs = { 'class': 'au-wf-deliv-text' };
				if (dm.stateAttr && dm.stateValue != null)
					textAttrs[dm.stateAttr] = String(dm.stateValue);
				var bodyNodes = [
					E('div', { 'class': 'au-wf-deliv-label' }, [ dm.label || '' ]),
					E('div', textAttrs, [ dm.text || '' ])
				];
				if (dm.hint)
					bodyNodes.push(E('div', { 'class': 'au-wf-deliv-hint' }, [ dm.hint ]));
				var cardBody = [];
				if (dm.icon != null) {
					cardBody.push(E('span', {
						'class': 'au-wf-deliv-icon tone-' + (dm.tone || 'idle'),
						'aria-hidden': 'true'
					}, [ String(dm.icon) ]));
				}
				cardBody.push(E('div', { 'class': 'au-wf-deliv-body' }, bodyNodes));
				delivNodes.push(E('div', { 'class': 'au-wf-deliv-card' }, cardBody));
			}
			body.appendChild(E('div', { 'class': 'au-wf-delivery' }, delivNodes));
		}

		var cardChildren = [ head ];
		if (opts.progress && typeof opts.progress.percent === 'number') {
			var pct = Math.max(0, Math.min(100, Math.round(opts.progress.percent)));
			cardChildren.push(E('div', { 'class': 'au-wf-progress' }, [
				E('div', { 'class': 'au-wf-progress-meta' }, [
					E('span', {}, [ opts.progress.label || '' ]),
					E('span', {}, [ pct + '%' ])
				]),
				E('div', { 'class': 'au-wf-track' }, [
					E('div', { 'class': 'au-wf-fill', 'style': 'width:' + pct + '%' })
				])
			]));
		}
		cardChildren.push(body);

		if (collapsible) {
			head.addEventListener('click', function () {
				collapsed = !collapsed;
				body.classList.toggle('collapsed', collapsed);
				chev.textContent = collapsed ? '▶' : '▼';
				hint.textContent = collapsed ? _('Expand details') : _('Collapse');
				if (typeof opts.onToggle === 'function')
					opts.onToggle(collapsed);
			});
		}

		return E('section', { 'class': 'au-ui-kit au-wf' + (opts.className ? ' ' + opts.className : '') }, cardChildren);
	},

	createTagFilterOption: function (form, config) {
		var kit = this;
		kit.ensureStyles();
		config = config || {};
		var columns = Array.isArray(config.columns) && config.columns.length
			? config.columns
			: getDefaultColumns();
		var colCountCss = Math.max(1, Math.min(4, columns.length));
		var parseOpts = {
			strictParse: !!config.strictParse,
			preserveUnknown: config.preserveUnknown !== false,
			allowDuplicates: !!config.allowDuplicates
		};

		var TagFilterElement = ui.AbstractElement.extend({
			__init__: function (value, options) {
				this.value = value;
				this.options = Object.assign({ optional: true }, options);
			},

			render: function () {
				var self = this;
				var cloned = cloneFilterState(columns, this.value, parseOpts);
				var collapsed = !!config.defaultCollapsed;
				var collapsible = config.collapsible !== false;

				this.state = cloned.values;
				this.unknownState = cloned.unknown;
				this._controls = {};
				this._columnsMeta = [];

				function isLocked() {
					return !!(self.options.disabled || self.options.readonly || (self.hiddenInput && self.hiddenInput.disabled));
				}
				this.isLocked = isLocked;

				this.hiddenInput = E('input', {
					'type': 'hidden',
					'name': this.options.name || this.options.id,
					'value': serializeFilterState(columns, this.state, this.unknownState, parseOpts.preserveUnknown),
					'disabled': (this.options.disabled || this.options.readonly) ? '' : null
				});

				var chev = collapsible ? E('span', { 'class': 'au-wf-chev' }, [ collapsed ? '▶' : '▼' ]) : null;
				var summaryBadge = E('span', { 'class': 'au-tfm-badge' });
				var errBox = E('div', { 'class': 'au-tfm-err', 'role': 'alert' });
				var body = E('div', {
					'class': 'au-tfm-body' + (collapsed ? ' collapsed' : ''),
					'style': '--uk-tfm-cols:' + colCountCss
				});
				var clearBtn;

				function setCollapsed(next) {
					if (!collapsible) return;
					collapsed = !!next;
					body.classList.toggle('collapsed', collapsed);
					if (chev) chev.textContent = collapsed ? '▶' : '▼';
				}
				self._setCollapsed = setCollapsed;

				function setError(msg) {
					errBox.textContent = msg || '';
					errBox.classList.toggle('show', !!msg);
				}
				self._setError = setError;

				function syncHidden() {
					var serialized = serializeFilterState(columns, self.state, self.unknownState, parseOpts.preserveUnknown);
					self.hiddenInput.value = serialized;
					emitEvent(self.hiddenInput, 'change');
					emitEvent(self.node, 'cbi-dynlist-change');
					if (typeof config.onChange === 'function')
						config.onChange(serialized, self.getState());
				}
				self._syncHidden = syncHidden;

				function updateSummary() {
					var total = 0;
					var counts = [];
					var parts = [];
					for (var c = 0; c < columns.length; c++) {
						var cnt = 0;
						for (var b = 0; b < columns[c].buckets.length; b++)
							cnt += (self.state[columns[c].buckets[b].key] || []).length;
						total += cnt;
						counts.push({ title: columns[c].title, count: cnt });
						parts.push(columns[c].title + ' ' + cnt);
					}
					if (typeof config.summaryFormatter === 'function') {
						summaryBadge.textContent = config.summaryFormatter(counts, total, columns, self.state);
					} else {
						summaryBadge.textContent = total
							? (_('Configured') + ' ' + total + ' · ' + parts.join(' / '))
							: (config.emptyLabel || _('Unfiltered (all matched)'));
					}
				}

				function findBucket(col, key) {
					return col.buckets.find(function (b) { return b.key === key; }) || col.buckets[0];
				}

				function renderColumns(focusHint) {
					updateSummary();
					var locked = isLocked();
					if (clearBtn) clearBtn.disabled = locked;
					self._columnsMeta.forEach(function (ctrl) {
						var col = ctrl.col;
						ctrl.sel.disabled = ctrl.inp.disabled = ctrl.addBtn.disabled = locked;
						clearNode(ctrl.chipsEl);
						var colCount = 0;
						var colDelBtns = [];
						col.buckets.forEach(function (bkt) {
							(self.state[bkt.key] || []).forEach(function (val, idx) {
								var chipPos = colCount++;
								var delBtn = E('button', {
									'type': 'button',
									'class': 'au-tfm-chip-del',
									'aria-label': _('Remove'),
									'disabled': locked ? '' : null
								}, [ '×' ]);
								delBtn.addEventListener('click', function () {
									if (isLocked()) return;
									self.state[bkt.key].splice(idx, 1);
									setError('');
									syncHidden();
									renderColumns({ colIdx: ctrl.colIdx, chipPos: chipPos });
								});
								colDelBtns.push(delBtn);
								ctrl.chipsEl.appendChild(E('span', { 'class': 'au-tfm-chip tone-' + (col.tone || 'blue') + (bkt.mono ? ' is-mono' : '') }, [
									E('span', { 'class': 'au-tfm-chip-kind' }, [ bkt.short || bkt.label ]),
									E('span', { 'class': 'au-tfm-chip-val', 'title': val }, [ val ]),
									delBtn
								]));
							});
						});
						if (!colCount)
							ctrl.chipsEl.appendChild(E('span', { 'class': 'au-tfm-empty' }, [ col.emptyHint || '' ]));
						ctrl.countEl.textContent = String(colCount);
						if (focusHint && focusHint.colIdx === ctrl.colIdx && !locked) {
							focusEl(colDelBtns.length ? colDelBtns[Math.min(focusHint.chipPos, colDelBtns.length - 1)] : ctrl.inp);
						}
					});
				}
				self._renderColumns = renderColumns;
				self._clearDraft = function (colIdx) {
					(self._columnsMeta || []).forEach(function (m) {
						if ((typeof colIdx !== 'number' || m.colIdx === colIdx) && m.inp)
							m.inp.value = '';
					});
				};

				var initLocked = isLocked();
				columns.forEach(function (col, colIdx) {
					var initBucket = col.buckets[0];
					var countEl = E('span', { 'class': 'au-tfm-col-count' }, [ '0' ]);
					var chipsEl = E('div', { 'class': 'au-tfm-chips' });
					var sel = E('select', { 'class': 'au-tfm-kind-sel', 'disabled': initLocked ? '' : null },
						col.buckets.map(function (bkt, idx) {
							return E('option', { 'value': bkt.key, 'selected': idx === 0 ? '' : null }, [ bkt.label ]);
						})
					);
					sel.value = initBucket.key;

					var inp = E('input', {
						'type': 'text',
						'class': 'au-tfm-input' + (initBucket.mono ? ' is-mono' : ''),
						'disabled': initLocked ? '' : null,
						'value': '',
						'placeholder': initBucket.placeholder || _('Press Enter to add...')
					});

					function syncInputMeta() {
						var b = findBucket(col, sel.value);
						inp.placeholder = b.placeholder || _('Press Enter to add...');
						inp.classList.toggle('is-mono', !!b.mono);
					}

					sel.addEventListener('change', syncInputMeta);

					function commitAdd() {
						if (isLocked()) return;
						var b = findBucket(col, sel.value);
						var key = b.key;
						var rawVal = inp.value == null ? '' : String(inp.value);
						var shouldTrim = b.trim !== false;
						if (rawVal === '')
							return;
						var val = shouldTrim ? rawVal.trim() : rawVal;
						if (typeof config.validateItem === 'function') {
							var check = config.validateItem(key, shouldTrim ? rawVal : val, self.state);
							if (check !== true) {
								setError(typeof check === 'string' ? check : _('Invalid filter rule'));
								return;
							}
						} else if (!val) {
							return;
						}
						setError('');
						if (parseOpts.allowDuplicates || self.state[key].indexOf(val) === -1)
							self.state[key].push(val);
						inp.value = '';
						syncHidden();
						renderColumns();
						if (!isLocked()) focusEl(inp);
					}

					inp.addEventListener('keydown', function (ev) {
						if (ev.key === 'Enter') {
							ev.preventDefault();
							commitAdd();
						}
					});

					var addBtn = E('button', {
						'type': 'button',
						'class': 'au-tfm-add-btn',
						'title': _('Add'),
						'disabled': initLocked ? '' : null
					}, [ '+' ]);
					addBtn.addEventListener('click', commitAdd);

					var ctrl = { colIdx: colIdx, col: col, sel: sel, inp: inp, addBtn: addBtn, countEl: countEl, chipsEl: chipsEl, syncInputMeta: syncInputMeta };
					self._columnsMeta.push(ctrl);
					col.buckets.forEach(function (b) { self._controls[b.key] = ctrl; });

					body.appendChild(E('div', { 'class': 'au-tfm-col tone-' + (col.tone || 'blue') }, [
						E('div', {}, [
							E('div', { 'class': 'au-tfm-col-head' }, [
								E('span', { 'class': 'au-tfm-col-title' }, [
									E('span', { 'class': 'au-tfm-dot', 'aria-hidden': 'true' }),
									col.title
								]),
								countEl
							]),
							chipsEl
						]),
						E('div', { 'class': 'au-tfm-add' }, [ sel, inp, addBtn ])
					]));
				});

				clearBtn = E('button', {
					'type': 'button',
					'class': 'au-tfm-clear',
					'disabled': initLocked ? '' : null
				}, [ config.clearLabel || _('Clear all') ]);
				clearBtn.addEventListener('click', function (ev) {
					ev.stopPropagation();
					if (isLocked()) return;
					self.state = cloneFilterState(columns, {}, parseOpts).values;
					self._clearDraft();
					setError('');
					syncHidden();
					renderColumns();
				});

				var headLeft = [];
				if (chev) headLeft.push(chev);
				headLeft.push(E('span', { 'class': 'au-tfm-title' }, [ config.panelTitle || this.options.panelTitle || _('Filter Rules') ]));
				if (config.helpBadge) {
					var thb = isDomNode(config.helpBadge) ? config.helpBadge : kit.createHelpBadge(config.helpBadge);
					thb.addEventListener('click', function (ev) { ev.stopPropagation(); });
					headLeft.push(thb);
				}

				var head = E('div', { 'class': 'au-tfm-head' + (collapsible ? ' is-collapsible' : '') }, [
					E('div', { 'class': 'au-tfm-head-left' }, headLeft),
					summaryBadge,
					clearBtn
				]);
				if (collapsible) {
					head.addEventListener('click', function () {
						setCollapsed(!collapsed);
					});
				}

				renderColumns();

				var frameEl = E('div', {
					'id': this.options.id,
					'class': 'au-ui-kit au-no-auto-help',
					'style': 'width:100%'
				}, [
					this.hiddenInput,
					E('div', { 'class': 'au-tfm' }, [ head, body ]),
					errBox
				]);

				return this.bind(frameEl);
			},

			bind: function (frameEl) {
				var self = this;
				this.node = frameEl;
				if (typeof this.setUpdateEvents === 'function')
					this.setUpdateEvents(this.hiddenInput, 'change');
				if (typeof this.setChangeEvents === 'function')
					this.setChangeEvents(this.hiddenInput, 'change');
				frameEl.addEventListener('validation-success', function () {
					if (self._setError) self._setError('');
				});
				frameEl.addEventListener('validation-failure', function (ev) {
					if (self._setError) self._setError((ev.detail && ev.detail.message) || _('Invalid filter rule'));
				});
				dom.bindClassInstance(frameEl, this);
				return frameEl;
			},

			setError: function (msg) {
				if (this._setError)
					this._setError(msg);
			},

			getPendingEntries: function () {
				var entries = [];
				var metas = this._columnsMeta || [];
				for (var i = 0; i < metas.length; i++) {
					var m = metas[i];
					var raw = m.inp && m.inp.value != null ? String(m.inp.value) : '';
					if (raw !== '') {
						var key = m.sel ? m.sel.value : m.col.buckets[0].key;
						var bkt = m.col.buckets[0];
						for (var j = 0; j < m.col.buckets.length; j++) {
							if (m.col.buckets[j].key === key) { bkt = m.col.buckets[j]; break; }
						}
						entries.push({
							key: key,
							value: raw,
							trim: bkt.trim !== false,
							input: m.inp,
							colIdx: m.colIdx
						});
					}
				}
				return entries;
			},

			commitPendingEntries: function (validator) {
				var entries = this.getPendingEntries();
				if (!entries.length)
					return { ok: true, committed: 0 };
				var fn = typeof validator === 'function' ? validator : config.validateItem;
				for (var i = 0; i < entries.length; i++) {
					var ent = entries[i];
					if (typeof fn === 'function') {
						var res = fn(ent.key, ent.value, this.state);
						if (res !== true) {
							var msg = typeof res === 'string' ? res : _('Invalid filter rule');
							this.setError(msg);
							return { ok: false, key: ent.key, error: msg };
						}
					}
				}
				for (var k = 0; k < entries.length; k++) {
					var item = entries[k];
					var normalized = item.trim ? item.value.trim() : item.value;
					if (parseOpts.allowDuplicates || this.state[item.key].indexOf(normalized) === -1)
						this.state[item.key].push(normalized);
					if (item.input)
						item.input.value = '';
					if (this._clearDraft)
						this._clearDraft(item.colIdx);
				}
				this.setError('');
				if (this._syncHidden)
					this._syncHidden();
				if (this._renderColumns)
					this._renderColumns();
				return { ok: true, committed: entries.length };
			},

			focusBucket: function (bucketKey) {
				if (this._setCollapsed)
					this._setCollapsed(false);
				var ctrl = this._controls && this._controls[bucketKey];
				if (!ctrl)
					return false;
				if (ctrl.sel) {
					ctrl.sel.value = bucketKey;
					if (typeof ctrl.syncInputMeta === 'function')
						ctrl.syncInputMeta();
				}
				if (ctrl.inp) {
					focusEl(ctrl.inp);
					if (typeof ctrl.inp.scrollIntoView === 'function')
						ctrl.inp.scrollIntoView({ block: 'center', behavior: 'smooth' });
				}
				return true;
			},

			getState: function () {
				var out = {};
				if (parseOpts.preserveUnknown && this.unknownState) {
					var uKeys = Object.keys(this.unknownState);
					for (var u = 0; u < uKeys.length; u++)
						out[uKeys[u]] = this.unknownState[uKeys[u]];
				}
				if (this.state) {
					var sKeys = Object.keys(this.state);
					for (var s = 0; s < sKeys.length; s++)
						out[sKeys[s]] = this.state[sKeys[s]].slice();
				}
				return out;
			},

			getValue: function () {
				return this.hiddenInput
					? this.hiddenInput.value
					: serializeFilterState(columns, this.state || {}, this.unknownState, parseOpts.preserveUnknown);
			},

			setValue: function (val) {
				var cloned = cloneFilterState(columns, val, parseOpts);
				this.state = cloned.values;
				this.unknownState = cloned.unknown;
				if (this._clearDraft)
					this._clearDraft();
				if (this.hiddenInput)
					this.hiddenInput.value = serializeFilterState(columns, this.state, this.unknownState, parseOpts.preserveUnknown);
				this.setError('');
				if (this._renderColumns)
					this._renderColumns();
			}
		});

		return form.Value.extend({
			renderWidget: function (section_id, option_index, cfgvalue) {
				var isRO = (this.readonly != null) ? !!this.readonly : !!(this.map && this.map.readonly);
				var widget = new TagFilterElement(cfgvalue, {
					id: this.cbid(section_id),
					name: this.cbid(section_id),
					panelTitle: this.title,
					optional: this.optional || this.rmempty,
					datatype: this.datatype,
					validate: typeof this.getValidator === 'function' ? this.getValidator(section_id) : (typeof this.validate === 'function' ? L.bind(this.validate, this, section_id) : null),
					readonly: isRO,
					disabled: this.disabled != null ? !!this.disabled : false
				});
				return widget.render();
			}
		});
	},

	renderQrGallery: function (items, opts) {
		this.ensureStyles();
		opts = opts || {};
		var list = Array.isArray(items) ? items : [];
		var gallery = E('div', {
			'class': 'au-ui-kit au-qr-gallery ' + qrCountClass(list.length) + (opts.className ? ' ' + opts.className : '')
		});
		var grid = E('div', { 'class': 'au-qr-grid' });
		for (var i = 0; i < list.length; i++) {
			(function (item) {
				if (!item) return;
				var children = [];
				if (item.title != null && item.title !== false && item.title !== '') {
					var titleEl = E('p', { 'class': 'au-qr-title' });
					appendContent(titleEl, item.title);
					children.push(titleEl);
				}
				var qrNode = item.svg || item.node;
				if (qrNode) {
					var padEl = E('div', { 'class': 'au-qr-pad' });
					appendContent(padEl, qrNode);
					children.push(padEl);
				}
				if (item.text != null && String(item.text).length) {
					var rawText = String(item.text);
					var resEl = E('p', { 'class': 'au-qr-copy-res', 'role': 'status', 'aria-live': 'polite' });
					var cpLabel = item.copyLabel || opts.copyLabel || _('Copy');
					var cpIcon = item.copyIcon || opts.copyIcon || createCopySvg();
					var cpBtn = E('button', {
						'type': 'button',
						'class': 'au-qr-copy',
						'aria-label': cpLabel,
						'title': cpLabel
					});
					appendContent(cpBtn, cpIcon);
					cpBtn.addEventListener('click', function () {
						var wasConnected = isNodeConnected(cpBtn);
						var allowCopy = function () {
							if (typeof opts.canCopy === 'function' && !opts.canCopy())
								return false;
							return !wasConnected || isNodeConnected(cpBtn);
						};
						if (cpBtn.disabled || !allowCopy())
							return;
						cpBtn.disabled = true;
						resEl.textContent = '';
						resEl.classList.remove('is-error');
						copyToClipboard(rawText, function (ok) {
							if (!allowCopy())
								return;
							cpBtn.disabled = false;
							resEl.textContent = ok
								? (item.copiedText || opts.copiedText || _('Copied'))
								: (item.copyFailedText || opts.copyFailedText || _('Copy failed. Select the text to copy it manually.'));
							resEl.classList.toggle('is-error', !ok);
							focusEl(cpBtn);
						}, opts.copyHost || gallery, allowCopy);
					});
					var preEl = E('pre', {
						'class': 'au-qr-text',
						'tabindex': '0',
						'aria-label': item.textAriaLabel || opts.textAriaLabel || _('Text')
					}, [ rawText ]);
					children.push(E('div', { 'class': 'au-qr-textwrap' }, [
						E('div', { 'class': 'au-qr-text-row' }, [ preEl, cpBtn ]),
						resEl
					]));
				}
				grid.appendChild(E('div', { 'class': 'au-qr-item' }, children));
			})(list[i]);
		}
		gallery.appendChild(grid);
		return gallery;
	},

	openQrModal: function (opts) {
		var kit = this;
		this.ensureStyles();
		opts = opts || {};
		var state = { open: true, dialog: null, shell: null, obs: null, closedNotified: false };
		function isOpen() {
			return !!(state.open && state.dialog && state.shell &&
				typeof document !== 'undefined' && document.body &&
				document.body.classList.contains('modal-overlay-active') &&
				state.dialog.contains(state.shell));
		}
		function notifyClosed() {
			if (state.obs) { state.obs.disconnect(); state.obs = null; }
			if (!state.closedNotified) {
				state.closedNotified = true;
				if (typeof opts.onClose === 'function')
					opts.onClose();
			}
		}
		function clearCountClasses() {
			if (!state.dialog) return;
			state.dialog.classList.remove('is-count-1', 'is-count-2', 'is-count-3', 'is-count-multi');
		}
		function restoreFocus() {
			var t = isNodeConnected(opts.trigger) ? opts.trigger : (isNodeConnected(opts.fallbackTrigger) ? opts.fallbackTrigger : null);
			if (t) focusEl(t);
		}
		function close() {
			var wasOpen = isOpen();
			state.open = false;
			notifyClosed();
			if (wasOpen && typeof ui !== 'undefined' && typeof ui.hideModal === 'function')
				ui.hideModal();
			if (wasOpen)
				restoreFocus();
		}

		var body = E('div', { 'class': 'au-qr-body', 'aria-live': 'polite' });
		var closeBtn = E('button', {
			'type': 'button',
			'class': 'btn',
			'click': close
		}, [ opts.closeLabel || _('Close') ]);
		var foot = E('div', { 'class': 'au-qr-foot' }, [ closeBtn ]);
		state.shell = E('div', {
			'class': 'au-qr-shell',
			'keydown': function (ev) {
				if (ev.key === 'Escape') {
					ev.preventDefault();
					close();
				} else if (ev.key === 'Tab' && state.dialog) {
					var nodes = state.dialog.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
					var targets = [];
					for (var i = 0; i < nodes.length; i++) {
						if (nodes[i].offsetParent !== null || nodes[i] === document.activeElement)
							targets.push(nodes[i]);
					}
					if (!targets.length) return;
					var first = targets[0], last = targets[targets.length - 1];
					if (ev.shiftKey && document.activeElement === first) {
						ev.preventDefault();
						focusEl(last);
					} else if (!ev.shiftKey && document.activeElement === last) {
						ev.preventDefault();
						focusEl(first);
					}
				}
			}
		}, [ body, foot ]);

		var heading = E('span', { 'class': 'au-qr-heading' });
		if (opts.icon) {
			var hico = E('span', { 'class': 'au-qr-hico', 'aria-hidden': 'true' });
			appendContent(hico, opts.icon);
			heading.appendChild(hico);
		}
		if (opts.title != null && opts.title !== false)
			appendContent(heading, opts.title);

		var modalArgs = [ heading, [ state.shell ], 'au-ui-kit', 'au-qr-modal' ];
		var extraList = Array.isArray(opts.className) ? opts.className : (opts.className ? [ opts.className ] : []);
		for (var c = 0; c < extraList.length; c++) {
			var parts = String(extraList[c] || '').trim().split(/\s+/);
			for (var p = 0; p < parts.length; p++) {
				if (parts[p] && modalArgs.indexOf(parts[p]) < 0)
					modalArgs.push(parts[p]);
			}
		}
		state.dialog = ui.showModal.apply(ui, modalArgs);
		if (typeof MutationObserver === 'function' && state.dialog) {
			state.obs = new MutationObserver(function () {
				if (!state.dialog || !state.dialog.contains(state.shell)) {
					state.open = false;
					notifyClosed();
				}
			});
			state.obs.observe(state.dialog, { childList: true });
		}
		focusEl(closeBtn);

		var ctrl = {
			dialog: state.dialog,
			isOpen: isOpen,
			close: close,
			setLoading: function (msg) {
				if (!isOpen()) return ctrl;
				clearCountClasses();
				clearNode(body);
				body.appendChild(E('p', { 'class': 'au-qr-state is-loading' }, [ msg || _('Loading…') ]));
				return ctrl;
			},
			setError: function (msg) {
				if (!isOpen()) return ctrl;
				clearCountClasses();
				clearNode(body);
				body.appendChild(E('p', { 'class': 'au-qr-state is-error', 'role': 'alert' }, [ msg || _('Unavailable') ]));
				return ctrl;
			},
			setItems: function (nextItems) {
				if (!isOpen()) return ctrl;
				var arr = Array.isArray(nextItems) ? nextItems : [];
				clearCountClasses();
				state.dialog.classList.add(qrCountClass(arr.length));
				clearNode(body);
				body.appendChild(kit.renderQrGallery(arr, {
					copyLabel: opts.copyLabel,
					copiedText: opts.copiedText,
					copyFailedText: opts.copyFailedText,
					textAriaLabel: opts.textAriaLabel,
					copyIcon: opts.copyIcon,
					canCopy: isOpen,
					copyHost: state.shell
				}));
				return ctrl;
			}
		};

		if (Array.isArray(opts.items))
			ctrl.setItems(opts.items);
		else
			ctrl.setLoading(opts.loadingText || _('Loading…'));

		return ctrl;
	},

	showToast: function (message, tone, durationMs) {
		this.ensureStyles();
		if (typeof document === 'undefined' || !document.body || typeof document.getElementById !== 'function')
			return;
		var stack = document.getElementById('au-toast-stack');
		if (!stack) {
			stack = E('div', { 'id': 'au-toast-stack', 'class': 'au-toast-stack', 'aria-live': 'polite' });
			document.body.appendChild(stack);
		}
		var item = E('div', { 'class': 'au-toast ' + (tone || 'info') }, [ String(message || '') ]);
		stack.appendChild(item);
		setTimeout(function () {
			if (item.parentNode)
				item.parentNode.removeChild(item);
		}, durationMs || 2800);
	}
});
