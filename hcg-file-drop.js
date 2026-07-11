/*!
 * hcg-file-drop - vanilla JS drag-and-drop file upload widget
 * HTML Code Generator (https://www.html-code-generator.com/javascript/file-drop-library)
 * Version: 1.0.0
 * License: MIT
 * Requires hcg-file-drop.css for the default styling.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.hcgFileDrop = api;
    }
}(
    typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this,
    () => {

        const VERSION = '1.0.0';

        const KB = 1024;
        const MB = 1024 * KB;

        const DEFAULT_MAX_FILES = 10;

        let _uid = 0;

        const formatSize = (bytes) => {
            if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`;
            if (bytes >= KB) return `${(bytes / KB).toFixed(1)} KB`;
            return `${bytes} B`;
        };

        // Accept either an array or a comma-separated string (the same format
        // an HTML input's `accept` attribute takes), and normalize to an array.
        const normalizeAllowedTypes = (value) => {
            if (Array.isArray(value)) {
                return value.map((r) => String(r).trim()).filter(Boolean);
            }
            if (typeof value === 'string') {
                return value.split(',').map((r) => r.trim()).filter(Boolean);
            }
            return [];
        };

        const isAllowedType = (file, allowedTypes) => {
            if (!allowedTypes || allowedTypes.length === 0) return true;
            return allowedTypes.some((rule) => {
                if (rule.startsWith('.')) {
                    return file.name.toLowerCase().endsWith(rule.toLowerCase());
                }
                if (rule.endsWith('/*')) {
                    return file.type.startsWith(rule.slice(0, -1));
                }
                return file.type === rule;
            });
        };

        const fileKey = (file) => `${file.name}::${file.size}`;

        // Resolve a target that may be passed as an element, an element id,
        // or a CSS selector. Returns null when nothing matches.
        const resolveElement = (value, doc) => {
            if (!value) return null;
            if (typeof value === 'string') {
                return doc.getElementById(value) || doc.querySelector(value);
            }
            if (typeof value.appendChild === 'function') return value;
            return null;
        };

        const hcgFileDrop = (element, options = {}) => {
            if (!element || typeof element.appendChild !== 'function') {
                throw new Error('hcgFileDrop: first argument must be a DOM element.');
            }

            // Resolve the document/window the element actually lives in, so the
            // widget works when mounted inside an iframe or another document.
            const doc = element.ownerDocument || document;
            const win = doc.defaultView || window;

            const allowedTypes      = normalizeAllowedTypes(options.allowedTypes);
            const multiple          = options.multiple !== false;
            const replaceOnDrop     = options.replaceOnDrop === true;
            const requestedMax      = (typeof options.maxFiles === 'number' && options.maxFiles > 0) ? options.maxFiles : DEFAULT_MAX_FILES;
            const maxFiles          = multiple ? requestedMax : 1;
            const onChange          = typeof options.onFilesChange === 'function' ? options.onFilesChange : null;
            const showFileList      = options.showFileList === true;
            const preventWindowDrop = options.preventWindowDrop === true;
            // Single-file mode replaces the current file on each new selection,
            // otherwise the only slot fills up and later picks are ignored.
            const replaceBatch      = replaceOnDrop || maxFiles === 1;

            const uid = ++_uid;
            let fileResults = [];
            let disabled = options.disabled === true;
            const listeners = [];

            // Bind an event and remember it so destroy() can clean it up.
            const on = (target, type, handler) => {
                target.addEventListener(type, handler);
                listeners.push({ target, type, handler });
            };

            const notifyChange = () => {
                if (onChange) onChange(fileResults.slice());
            };

            // -- DOM: drop zone --

            const zone = doc.createElement('div');
            zone.className = 'hcg-dragdrop-zone';
            zone.setAttribute('role', 'button');
            zone.setAttribute('tabindex', '0');
            zone.setAttribute('aria-label', 'File drop zone. Press Enter or Space to browse.');

            const hint = doc.createElement('p');
            hint.className = 'hcg-dragdrop-hint';
            hint.textContent = 'Drop files here or click to browse';

            const fileInput = doc.createElement('input');
            fileInput.type = 'file';
            fileInput.multiple = maxFiles !== 1;
            // note: single-select when multiple === false OR maxFiles === 1
            fileInput.id = `hcg-dragdrop-input-${uid}`;
            fileInput.className = 'hcg-dragdrop-input';
            if (allowedTypes.length > 0) {
                fileInput.accept = allowedTypes.join(',');
            }

            zone.appendChild(hint);
            zone.appendChild(fileInput);
            element.appendChild(zone);

            // -- DOM: optional file list --

            // Render the list into a user-supplied target (element, id, or
            // selector); fall back to the widget's own element when omitted.
            const listTarget = resolveElement(options.fileListTarget, doc);
            let fileListEl = null;
            if (showFileList || listTarget) {
                fileListEl = doc.createElement('ul');
                fileListEl.className = 'hcg-dragdrop-list';
                (listTarget || element).appendChild(fileListEl);
            }

            // -- File list rendering --

            const renderFileList = (results) => {
                if (!fileListEl) return;
                fileListEl.innerHTML = '';
                results.forEach((entry, idx) => {
                    const li = doc.createElement('li');
                    li.className = 'hcg-dragdrop-item';

                    const nameSpan = doc.createElement('span');
                    nameSpan.className = 'hcg-dragdrop-name';
                    nameSpan.textContent = entry.name;

                    const metaSpan = doc.createElement('span');
                    metaSpan.className = 'hcg-dragdrop-meta';
                    metaSpan.textContent = `${entry.type || 'unknown'} · ${formatSize(entry.size)}`;

                    const removeBtn = doc.createElement('button');
                    removeBtn.className = 'hcg-dragdrop-remove';
                    removeBtn.type = 'button';
                    removeBtn.textContent = '✕';
                    removeBtn.setAttribute('data-index', String(idx));
                    removeBtn.setAttribute('aria-label', `Remove ${entry.name}`);
                    removeBtn.disabled = disabled;

                    li.appendChild(nameSpan);
                    li.appendChild(metaSpan);
                    li.appendChild(removeBtn);
                    fileListEl.appendChild(li);
                });
            };

            if (fileListEl) {
                const onRemoveClick = (e) => {
                    if (disabled) return;
                    const btn = e.target.closest('.hcg-dragdrop-remove');
                    if (!btn) return;
                    const idx = parseInt(btn.getAttribute('data-index'), 10);
                    if (isNaN(idx)) return;
                    fileResults.splice(idx, 1);
                    renderFileList(fileResults);
                    notifyChange();
                };
                on(fileListEl, 'click', onRemoveClick);
            }

            // -- File handling --

            const handleFiles = (fileList) => {
                if (disabled) return;

                // In replace mode each new batch discards the previous files.
                if (replaceBatch) fileResults = [];

                // Track keys already accepted - covers both files already in the
                // list and duplicates within this same incoming batch.
                const seen = new Set(fileResults.map(fileKey));

                const accepted = [];
                const slots = Math.max(0, maxFiles - fileResults.length);
                for (const file of Array.from(fileList)) {
                    if (accepted.length >= slots) break;
                    if (!isAllowedType(file, allowedTypes)) continue;
                    const key = fileKey(file);
                    if (seen.has(key)) continue;
                    seen.add(key);
                    accepted.push(file);
                }

                if (accepted.length === 0) {
                    // Still re-render/notify if a replace cleared the old list.
                    if (replaceBatch) {
                        renderFileList(fileResults);
                        notifyChange();
                    }
                    return;
                }

                fileResults = fileResults.concat(accepted.map((file) => ({
                    file,
                    name: file.name,
                    type: file.type,
                    size: file.size,
                })));
                renderFileList(fileResults);
                notifyChange();
            };

            // -- Drag events --

            const setActive = (active) => {
                zone.classList.toggle('hcg-dragdrop-zone--active', active);
            };

            const onDragOver = (e) => {
                if (disabled) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                setActive(true);
            };

            const onDragEnter = (e) => {
                if (disabled) return;
                e.preventDefault();
                setActive(true);
            };

            const onDragLeave = (e) => {
                if (disabled) return;
                if (zone.contains(e.relatedTarget)) return;
                setActive(false);
            };

            const onDrop = (e) => {
                if (disabled) return;
                e.preventDefault();
                setActive(false);
                handleFiles(e.dataTransfer.files);
            };

            const onZoneClick = (e) => {
                if (disabled) return;
                // Ignore the click that bubbles up from the hidden input itself,
                // otherwise calling fileInput.click() would re-enter this handler.
                if (e.target === fileInput) return;
                fileInput.click();
            };

            const onZoneKeydown = (e) => {
                if (disabled) return;
                if (e.target === fileInput) return;
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInput.click();
                }
            };

            const onInputChange = () => {
                handleFiles(fileInput.files);
                fileInput.value = '';
            };

            // Clear the highlight if a drag is cancelled or ends anywhere off the
            // zone (Escape, pointer released outside the window, drop elsewhere).
            const clearActive = () => setActive(false);
            const onWindowDragLeave = (e) => {
                if (e.relatedTarget === null) setActive(false);
            };

            on(zone, 'dragover',  onDragOver);
            on(zone, 'dragenter', onDragEnter);
            on(zone, 'dragleave', onDragLeave);
            on(zone, 'drop',      onDrop);
            on(zone, 'click',     onZoneClick);
            on(zone, 'keydown',   onZoneKeydown);
            on(fileInput, 'change', onInputChange);
            on(win, 'drop',      clearActive);
            on(win, 'dragend',   clearActive);
            on(win, 'dragleave', onWindowDragLeave);

            // Opt-in: stop the browser from navigating to a file dropped outside
            // the zone. Scoped so drops onto our own zone still work, but note it
            // also suppresses other drop targets on the page while enabled.
            if (preventWindowDrop) {
                on(win, 'dragover', (e) => { e.preventDefault(); });
                on(win, 'drop', (e) => {
                    if (!zone.contains(e.target)) e.preventDefault();
                    setActive(false);
                });
            }

            // -- Disabled state --

            const applyDisabled = () => {
                fileInput.disabled = disabled;
                zone.classList.toggle('hcg-dragdrop-zone--disabled', disabled);
                zone.setAttribute('aria-disabled', String(disabled));
                zone.setAttribute('tabindex', disabled ? '-1' : '0');
                if (disabled) setActive(false);
                // Keep any rendered remove buttons in sync so they are not
                // focusable or semantically interactive while disabled.
                if (fileListEl) {
                    fileListEl.querySelectorAll('.hcg-dragdrop-remove').forEach((btn) => {
                        btn.disabled = disabled;
                    });
                }
            };
            applyDisabled();

            // -- Public instance API --

            return {
                destroy() {
                    listeners.forEach(({ target, type, handler }) => {
                        target.removeEventListener(type, handler);
                    });
                    if (zone.parentNode) zone.parentNode.removeChild(zone);
                    if (fileListEl && fileListEl.parentNode) fileListEl.parentNode.removeChild(fileListEl);
                    fileResults = [];
                },
                reset() {
                    fileResults = [];
                    renderFileList([]);
                    notifyChange();
                },
                getFiles() {
                    return fileResults.slice();
                },
                enable() {
                    disabled = false;
                    applyDisabled();
                },
                disable() {
                    disabled = true;
                    applyDisabled();
                },
                isDisabled() {
                    return disabled;
                },
            };
        };

        hcgFileDrop.version = VERSION;
        return hcgFileDrop;
    }
));
