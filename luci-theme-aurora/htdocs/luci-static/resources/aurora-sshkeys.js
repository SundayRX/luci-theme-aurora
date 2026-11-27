'use strict';
'require baseclass';
/* Aurora SSH Keys — Copyright (C) 2026 SundayRX — Apache-2.0 */
function copyKey(text) {
	return typeof window.__auroraCopy === 'function'
		? window.__auroraCopy(text)
		: (navigator.clipboard ? navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; }) : Promise.resolve(false));
}
function mk(tag, cls, txt) {
	var el = document.createElement(tag);
	if (cls) el.className = cls;
	if (txt != null) el.textContent = txt;
	return el;
}
return baseclass.extend({
	__init__: function () {
		var view = document.getElementById('view');
		if (!view)
			return;
		var frame = null;
		var update = function () {
			frame = null;
			var items = view.querySelectorAll('.cbi-dynlist > .item[data-key]');
			for (var i = 0; i < items.length; i++) {
				var item = items[i];
				if (item.querySelector('.au-key-details'))
					continue;
				var name = item.querySelector(':scope > strong');
				var meta = item.querySelector(':scope > small');
				if (!name || !meta)
					continue;
				var preview = meta.lastElementChild;
				if (preview && preview.tagName === 'CODE') {
					if (preview.previousSibling && preview.previousSibling.nodeName === 'BR')
						preview.previousSibling.remove();
					preview.remove();
				}
				var fullKey = item.getAttribute('data-key') || '';
				var canWrite = typeof L !== 'undefined' && typeof L.hasViewPermission === 'function'
					? L.hasViewPermission()
					: true;
				var copyBtn = mk('button', 'cbi-button cbi-button-neutral au-key-copy', _('Copy'));
				copyBtn.type = 'button';
				copyBtn.setAttribute('aria-label', _('Copy public key') + ': ' + name.textContent);
				(function (btn, keyStr) {
					btn.addEventListener('click', function (ev) {
						ev.stopPropagation();
						copyKey(keyStr).then(function (ok) {
							if (!ok) return;
							btn.textContent = _('Copied');
							btn.classList.add('au-copied');
							setTimeout(function () {
								btn.textContent = _('Copy');
								btn.classList.remove('au-copied');
							}, 1600);
						});
					});
				})(copyBtn, fullKey);
				var removeBtn = mk('button', 'cbi-button cbi-button-remove au-key-delete', _('Delete'));
				removeBtn.type = 'button';
				removeBtn.setAttribute('aria-label', _('Delete key') + ': ' + name.textContent);
				removeBtn.disabled = !canWrite;
				(function (rowEl) {
					removeBtn.addEventListener('click', function (ev) {
						ev.stopPropagation();
						rowEl.click();
					});
				})(item);
				var actions = mk('div', 'au-key-actions');
				actions.appendChild(copyBtn);
				actions.appendChild(removeBtn);
				var details = mk('details', 'au-key-details');
				details.appendChild(mk('summary', '', _('Public key')));
				details.appendChild(mk('pre', '', fullKey));
				details.addEventListener('click', function (ev) { ev.stopPropagation(); });
				item.appendChild(actions);
				item.appendChild(details);
				item.classList.add('au-key-item');
			}
		};
		var schedule = function () {
			if (frame === null)
				frame = requestAnimationFrame(update);
		};
		if (typeof MutationObserver === 'function')
			new MutationObserver(schedule).observe(view, { childList: true, subtree: true });
		schedule();
	}
});
