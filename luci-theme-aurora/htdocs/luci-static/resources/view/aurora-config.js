'use strict';
'require view';
'require form';
'require uci';
'require ui';
'require dom';
/* Aurora Config — Copyright (C) 2026 SundayRX — Apache-2.0 */
function srgbLin(c) {
	var n = c / 255;
	if (n <= 0.03928)
		return n / 12.92;
	var a = (n + 0.055) / 1.055;
	var y = 0.6 + 0.4 * a;
	for (var k = 0; k < 6; k++)
		y = (4 * y + a / (y * y * y * y)) / 5;
	return a * a * y * y;
}
function rgbLum(r, g, b) {
	return 0.2126 * srgbLin(r) + 0.7152 * srgbLin(g) + 0.0722 * srgbLin(b);
}
function parseHexRgb(hex) {
	if (!/^#[0-9a-fA-F]{6}$/.test(hex || ''))
		return null;
	return [
		parseInt(hex.slice(1, 3), 16),
		parseInt(hex.slice(3, 5), 16),
		parseInt(hex.slice(5, 7), 16)
	];
}
function toHexRgb(rgb) {
	return '#' + rgb.map(function (v) {
		var n = Math.max(0, Math.min(255, Math.round(v)));
		return (n < 16 ? '0' : '') + n.toString(16);
	}).join('');
}
function mixRgb(a, b, t) {
	return [
		Math.round(a[0] + (b[0] - a[0]) * t),
		Math.round(a[1] + (b[1] - a[1]) * t),
		Math.round(a[2] + (b[2] - a[2]) * t)
	];
}
function inkForLum(lum) {
	if (lum <= 0.1833) return '#ffffff';
	if (lum >= 0.195) return '#0b0e14';
	return '#000000';
}
function crRgb(a, b) {
	var l1 = rgbLum(a[0], a[1], a[2]), l2 = rgbLum(b[0], b[1], b[2]);
	return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
function deriveCustomAccent(hex) {
	var fill = parseHexRgb(hex);
	if (!fill) return null;
	var fl = rgbLum(fill[0], fill[1], fill[2]);
	var on = inkForLum(fl);
	var hover = fl > 0.55
		? mixRgb(fill, [ 0, 0, 0 ], 0.14)
		: (fl > 0.1833
			? mixRgb(fill, [ 255, 255, 255 ], 0.16)
			: (fl > 0.04 ? mixRgb(fill, [ 0, 0, 0 ], 0.16) : mixRgb(fill, [ 255, 255, 255 ], 0.16)));
	var hoverOn = inkForLum(rgbLum(hover[0], hover[1], hover[2]));
	var tune = function (bg, target) {
		var ok = function (c) { return crRgb(c, mixRgb(bg, c, 0.14)) >= 4.55; };
		var c = fill;
		if (!ok(c)) {
			var lo = 0, hi = 1;
			for (var i = 0; i < 12; i++) {
				var mid = (lo + hi) / 2;
				if (ok(mixRgb(fill, target, mid))) hi = mid; else lo = mid;
			}
			c = mixRgb(fill, target, hi);
		}
		return [ toHexRgb(c), toHexRgb(mixRgb(c, target, 0.16)) ];
	};
	var tl = tune([ 241, 245, 249 ], [ 11, 14, 20 ]);
	var td = tune([ 30, 38, 56 ], [ 255, 255, 255 ]);
	return {
		fill: hex,
		on: on,
		hover: toHexRgb(hover),
		hoverOn: hoverOn,
		textLight: tl[0],
		textLightHover: tl[1],
		textDark: td[0],
		textDarkHover: td[1]
	};
}
var DEFAULTS = {
	mode: 'auto',
	accent: 'indigo',
	custom_accent: '#4f6ef7',
	sidebar_compact: '0',
	auto_help_bubbles: '1',
	command_palette: '1',
	login_backdrop: 'mesh'
};
function readSavedValues() {
	var out = {};
	Object.keys(DEFAULTS).forEach(function (k) {
		out[k] = uci.get_first('aurora', 'global', k) || DEFAULTS[k];
	});
	return out;
}
function readFormValues(mapNode, fallback) {
	var base = Object.assign({}, fallback || readSavedValues());
	var scope = mapNode || document.querySelector('#maincontent .cbi-map');
	if (!scope) return base;
	Object.keys(DEFAULTS).forEach(function (k) {
		var inp = scope.querySelector('input[name$=".' + k + '"]');
		if (!inp) return;
		if (inp.type === 'checkbox')
			base[k] = inp.checked ? '1' : '0';
		else if (inp.value !== '')
			base[k] = inp.value;
	});
	return base;
}
function applyLiveValues(vals) {
	var saved = readSavedValues();
	var mode = vals.mode || saved.mode;
	var accent = vals.accent || saved.accent;
	var custom = vals.custom_accent || saved.custom_accent;
	var compact = vals.sidebar_compact != null ? vals.sidebar_compact : saved.sidebar_compact;
	var autoHelp = vals.auto_help_bubbles != null ? vals.auto_help_bubbles : saved.auto_help_bubbles;
	var cmd = vals.command_palette != null ? vals.command_palette : saved.command_palette;
	var backdrop = vals.login_backdrop || saved.login_backdrop;
	var root = document.documentElement;
	root.setAttribute('data-aurora-mode', mode);
	root.setAttribute('data-aurora-accent', accent);
	root.setAttribute('data-aurora-auto-help', autoHelp);
	root.setAttribute('data-aurora-cmd', cmd);
	root.setAttribute('data-aurora-login-bg', backdrop);
	var dark = (mode === 'dark') ||
		(mode === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
	root.classList.toggle('au-dark', !!dark);
	root.classList.toggle('au-sidebar-compact', compact === '1');
	var tc = document.getElementById('au-theme-color');
	if (tc) tc.content = dark ? '#0b0e14' : '#f6f7f9';
	var tokens = accent === 'custom' ? deriveCustomAccent(custom) : null;
	var liveStyle = document.getElementById('au-custom-accent-live');
	if (tokens) {
		if (!liveStyle) {
			liveStyle = document.createElement('style');
			liveStyle.id = 'au-custom-accent-live';
			(document.head || document.documentElement).appendChild(liveStyle);
		}
		liveStyle.textContent =
			':root[data-aurora-accent="custom"]{' +
			'--au-accent:' + tokens.textLight + ';' +
			'--au-accent-text-hover:' + tokens.textLightHover + ';' +
			'--au-accent-fill:' + tokens.fill + ';' +
			'--au-accent-on:' + tokens.on + ';' +
			'--au-accent-hover:' + tokens.hover + ';' +
			'--au-accent-hover-on:' + tokens.hoverOn + ';' +
			'--au-accent-soft:color-mix(in srgb,' + tokens.textLight + ' 14%,transparent);' +
			'--au-accent-ring:color-mix(in srgb,' + tokens.textLight + ' 26%,transparent);}' +
			':root.au-dark[data-aurora-accent="custom"]{' +
			'--au-accent:' + tokens.textDark + ';' +
			'--au-accent-text-hover:' + tokens.textDarkHover + ';' +
			'--au-accent-soft:color-mix(in srgb,' + tokens.textDark + ' 14%,transparent);' +
			'--au-accent-ring:color-mix(in srgb,' + tokens.textDark + ' 26%,transparent);}';
	} else if (liveStyle) {
		liveStyle.remove();
	}
}
var SegmentedElement = ui.AbstractElement.extend({
	__init__: function (value, items, options) {
		this.value = value;
		this.items = items || [];
		this.options = Object.assign({ optional: true }, options);
	},
	render: function () {
		var self = this;
		var current = (this.value != null && this.value !== '')
			? String(this.value)
			: String(this.items.length ? this.items[0].value : '');
		var disabled = !!(this.options.disabled || this.options.readonly);
		this.hiddenEl = E('input', {
			'type': 'hidden',
			'name': this.options.name || this.options.id,
			'value': current,
			'disabled': disabled ? '' : null
		});
		this.groupEl = E('div', {
			'class': 'au-seg-group',
			'role': 'radiogroup',
			'aria-disabled': disabled ? 'true' : null
		});
		this.items.forEach(function (it) {
			var btn = E('button', {
				'type': 'button',
				'class': 'au-seg-btn' + (current === it.value ? ' is-active' : ''),
				'role': 'radio',
				'aria-checked': current === it.value ? 'true' : 'false',
				'data-value': it.value,
				'disabled': disabled ? '' : null
			}, [
				it.swatch ? E('span', { 'class': 'au-seg-swatch', 'style': 'background:' + it.swatch, 'aria-hidden': 'true' }) : '',
				it.icon ? E('span', { 'class': 'au-seg-ico', 'aria-hidden': 'true' }, [ it.icon ]) : '',
				E('span', {}, [ it.label ])
			]);
			btn.addEventListener('click', function () {
				if (self.options.disabled || self.options.readonly || btn.disabled)
					return;
				self.setValue(it.value);
				self.hiddenEl.dispatchEvent(new CustomEvent('change', { bubbles: true }));
				if (typeof self.options.onPick === 'function')
					self.options.onPick(it.value);
			});
			self.groupEl.appendChild(btn);
		});
		var frameEl = E('div', {
			'id': this.options.id,
			'class': 'au-seg-wrap'
		}, [ this.hiddenEl, this.groupEl ]);
		return this.bind(frameEl);
	},
	bind: function (frameEl) {
		this.node = frameEl;
		this.setUpdateEvents(this.hiddenEl, 'change');
		this.setChangeEvents(this.hiddenEl, 'change');
		dom.bindClassInstance(frameEl, this);
		return frameEl;
	},
	getValue: function () {
		return this.hiddenEl ? this.hiddenEl.value : this.value;
	},
	setValue: function (val) {
		var next = String(val != null ? val : '');
		this.value = next;
		if (this.hiddenEl)
			this.hiddenEl.value = next;
		if (this.groupEl) {
			var all = this.groupEl.querySelectorAll('.au-seg-btn');
			for (var i = 0; i < all.length; i++) {
				var active = all[i].getAttribute('data-value') === next;
				all[i].classList.toggle('is-active', active);
				all[i].setAttribute('aria-checked', active ? 'true' : 'false');
			}
		}
	}
});
var HexColorElement = ui.AbstractElement.extend({
	__init__: function (value, options) {
		this.value = value;
		this.options = Object.assign({ optional: false }, options);
	},
	render: function () {
		var self = this;
		var raw = (this.value != null && this.value !== '') ? String(this.value) : '#4f6ef7';
		var safeHex = /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : '#4f6ef7';
		var readonly = !!this.options.readonly;
		var disabled = !!this.options.disabled;
		this.pickerEl = E('input', {
			'type': 'color',
			'class': 'au-hex-swatch',
			'value': safeHex,
			'disabled': (readonly || disabled) ? '' : null,
			'aria-label': _('Pick color')
		});
		this.inputEl = E('input', {
			'type': 'text',
			'id': this.options.id ? ('widget.' + this.options.id) : null,
			'name': this.options.name || this.options.id,
			'class': 'cbi-input-text au-hex-input',
			'value': raw,
			'placeholder': this.options.placeholder || '#4f6ef7',
			'maxlength': '7',
			'readonly': readonly ? '' : null,
			'disabled': disabled ? '' : null
		});
		this.pickerEl.addEventListener('input', function () {
			if (readonly || disabled) return;
			self.inputEl.value = self.pickerEl.value;
			self.inputEl.dispatchEvent(new CustomEvent('input', { bubbles: true }));
			self.inputEl.dispatchEvent(new CustomEvent('keyup', { bubbles: true }));
			self.inputEl.dispatchEvent(new CustomEvent('change', { bubbles: true }));
			if (typeof self.options.onPick === 'function')
				self.options.onPick(self.pickerEl.value);
		});
		this.inputEl.addEventListener('input', function () {
			if (readonly || disabled) return;
			var cur = (self.inputEl.value || '').trim();
			if (/^#[0-9a-fA-F]{6}$/.test(cur)) {
				self.pickerEl.value = cur;
				if (typeof self.options.onPick === 'function')
					self.options.onPick(cur);
			}
		});
		var frameEl = E('div', {
			'id': this.options.id,
			'class': 'au-hex-row'
		}, [ this.pickerEl, this.inputEl ]);
		return this.bind(frameEl);
	},
	bind: function (frameEl) {
		this.node = frameEl;
		this.setUpdateEvents(this.inputEl, 'keyup', 'blur', 'input');
		this.setChangeEvents(this.inputEl, 'change');
		dom.bindClassInstance(frameEl, this);
		return frameEl;
	},
	getValue: function () {
		return this.inputEl ? (this.inputEl.value || '').trim() : String(this.value || '');
	},
	setValue: function (val) {
		var str = String(val != null ? val : '');
		this.value = str;
		if (this.inputEl)
			this.inputEl.value = str;
		if (this.pickerEl && /^#[0-9a-fA-F]{6}$/.test(str))
			this.pickerEl.value = str;
	}
});
function createCustomOption(Ctor, items, onPick, fallback) {
	return form.Value.extend({
		renderWidget: function (section_id, option_index, cfgvalue) {
			var current = (cfgvalue != null && cfgvalue !== '') ? String(cfgvalue) : String(this.default != null ? this.default : fallback);
			var opts = {
				id: this.cbid(section_id),
				name: this.cbid(section_id),
				optional: this.optional || this.rmempty,
				datatype: this.datatype,
				validate: typeof this.getValidator === 'function' ? this.getValidator(section_id) : (typeof this.validate === 'function' ? L.bind(this.validate, this, section_id) : null),
				readonly: (this.readonly != null) ? !!this.readonly : !!(this.map && this.map.readonly),
				disabled: this.disabled != null ? !!this.disabled : false,
				onPick: onPick
			};
			if (!items) opts.placeholder = fallback;
			return (items ? new Ctor(current, items, opts) : new Ctor(current, opts)).render();
		}
	});
}
function createSegmentedOption(items, onPick) {
	return createCustomOption(SegmentedElement, items, onPick, items[0].value);
}
function createHexColorOption(onPick) {
	return createCustomOption(HexColorElement, null, onPick, '#4f6ef7');
}
return view.extend({
	load: function () {
		return uci.load('aurora');
	},
	render: function () {
		var self = this;
		self._baseline = readSavedValues();
		self._draft = Object.assign({}, self._baseline);
		var preview = function (patch) {
			Object.assign(self._draft, patch);
			applyLiveValues(self._draft);
		};
		var m = new form.Map('aurora', _('Aurora Appearance'),
			_('Customize the visual style, accent palette, and ergonomic enhancements of the Aurora LuCI theme.'));
		var s = m.section(form.TypedSection, 'global', _('Visual & Interaction Settings'));
		s.anonymous = true;
		s.addremove = false;
		var o;
		var ModeOption = createSegmentedOption([
			{ value: 'light', label: _('Light'), icon: '☀' },
			{ value: 'dark',  label: _('Dark'),  icon: '☾' },
			{ value: 'auto',  label: _('Follow system'), icon: '◐' }
		], function (v) { preview({ mode: v }); });
		o = s.option(ModeOption, 'mode', _('Color Mode'),
			_('Choose Light, Dark, or automatically follow your operating system preference.'));
		o.default = 'auto';
		var AccentOption = createSegmentedOption([
			{ value: 'indigo',   label: _('Aurora Indigo'),   swatch: '#435ee8' },
			{ value: 'cyan',     label: _('Glacier Cyan'),    swatch: '#0277b5' },
			{ value: 'emerald',  label: _('Emerald Mint'),    swatch: '#047857' },
			{ value: 'violet',   label: _('Nebula Violet'),   swatch: '#7c3aed' },
			{ value: 'graphite', label: _('Minimal Graphite'), swatch: '#334155' },
			{ value: 'custom',   label: _('Custom HEX'),      swatch: 'conic-gradient(#435ee8,#0277b5,#047857,#f59e0b,#dc2626,#7c3aed,#435ee8)' }
		], function (v) { preview({ accent: v }); });
		o = s.option(AccentOption, 'accent', _('Accent Color'),
			_('Select a curated Linear × Apple palette or pick a custom HEX accent color.'));
		o.default = 'indigo';
		var HexOption = createHexColorOption(function (v) { preview({ accent: 'custom', custom_accent: v }); });
		o = s.option(HexOption, 'custom_accent', _('Custom Accent HEX'),
			_('6-digit hexadecimal color code, for example #4f6ef7.'));
		o.depends('accent', 'custom');
		o.default = '#4f6ef7';
		o.validate = function (section_id, value) {
			if (!/^#[0-9a-fA-F]{6}$/.test((value || '').trim()))
				return _('Please enter a valid 6-digit HEX color such as #4f6ef7.');
			return true;
		};
		var SidebarOption = createSegmentedOption([
			{ value: '0', label: _('Standard Sidebar (236px)') },
			{ value: '1', label: _('Compact Rail (68px)') }
		], function (v) { preview({ sidebar_compact: v }); });
		o = s.option(SidebarOption, 'sidebar_compact', _('Desktop Sidebar Density'),
			_('Collapse the desktop navigation rail to a 68px icon bar by default to maximize workspace width.'));
		o.default = '0';
		o = s.option(form.Flag, 'auto_help_bubbles', _('Global Auto Help Bubbles (?)'),
			_('Automatically fold plain-text field descriptions across standard LuCI pages into compact circular ? help popovers.'));
		o.default = '1';
		o = s.option(form.Flag, 'command_palette', _('Quick Jump Command Palette (Ctrl+K)'),
			_('Enable the Ctrl+K / Cmd+K keyboard shortcut and topbar search button to jump to any LuCI page instantly.'));
		o.default = '1';
		var BackdropOption = createSegmentedOption([
			{ value: 'mesh',  label: _('Aurora Mesh') },
			{ value: 'grid',  label: _('Fine Grid') },
			{ value: 'solid', label: _('Solid Canvas') }
		], function (v) { preview({ login_backdrop: v }); });
		o = s.option(BackdropOption, 'login_backdrop', _('Login Page Backdrop'),
			_('Pure CSS zero-image background rendered on the authentication screen.'));
		o.default = 'mesh';
		return m.render().then(function (node) {
			self._mapNode = node;
			return node;
		});
	},
	handleSave: function (ev) {
		var self = this;
		var preUci = readSavedValues();
		return this.super('handleSave', [ ev ]).then(function (res) {
			try { sessionStorage.removeItem('aurora.mode'); } catch (e) {}
			try { localStorage.removeItem('aurora.sidebar.compact'); } catch (e) {}
			var synced = readFormValues(self._mapNode, readSavedValues());
			self._baseline = Object.assign({}, synced);
			self._draft = Object.assign({}, synced);
			applyLiveValues(self._draft);
			return res;
		}, function (err) {
			try {
				var secs = typeof uci.sections === 'function' ? uci.sections('aurora', 'global') : [];
				var sid = secs && secs[0] && secs[0]['.name'];
				if (sid && typeof uci.set === 'function') {
					var cur = readSavedValues();
					Object.keys(preUci).forEach(function (k) {
						if (cur[k] !== preUci[k]) uci.set('aurora', sid, k, preUci[k]);
					});
				}
			} catch (e) {}
			throw err;
		});
	},
	handleSaveApply: function (ev, mode) {
		return this.handleSave(ev).then(function () {
			return ui.changes.apply(mode === '0');
		});
	},
	handleReset: function (ev) {
		var self = this;
		return this.super('handleReset', [ ev ]).then(function (res) {
			var restored = readFormValues(self._mapNode, self._baseline || readSavedValues());
			self._draft = Object.assign({}, restored);
			applyLiveValues(self._draft);
			return res;
		});
	}
});
