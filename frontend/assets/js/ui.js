/**
 * مكونات وأدوات مساعدة للواجهة (UI Helpers, Modals, Toasts, Escaping, Icons)
 */

export function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr.replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return escapeHtml(dateStr);
    return new Intl.DateTimeFormat('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    }).format(d);
}

export function formatDateTime(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr.replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return escapeHtml(dateStr);
    return new Intl.DateTimeFormat('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }).format(d);
}

export function renderBadge(mapObj, key, fallback = 'غير محدد') {
    const item = mapObj[key];
    if (!item) {
        return `<span class="badge badge-neutral">${escapeHtml(fallback)}</span>`;
    }
    const dot = item.dotColor
        ? `<span class="badge-dot" style="background:${item.dotColor}"></span>`
        : '';
    return `<span class="badge ${item.badgeClass}">${dot}${escapeHtml(item.label)}</span>`;
}

export function getInitials(name) {
    const clean = String(name || '').replace(/^(د\.|م\.|أ\.)\s*/u, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (!parts.length) return 'م';
    if (parts.length === 1) return parts[0].slice(0, 2);
    return `${parts[0][0]}${parts[parts.length - 1][0]}`;
}

/**
 * أيقونات SVG نظيفة وخفيفة بدون الاعتماد على مكتبات خارجية
 */
export const ICONS = {
    dashboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>`,
    devices: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 3h6v4l3 5v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7l3-5V3z"/><path d="M6 14h12"/></svg>`,
    tickets: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
    users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>`,
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
    edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
    eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
    refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/></svg>`,
    alert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg>`,
    close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`
};

/**
 * إشعارات Toast
 */
export function showToast(message, type = 'success', duration = 3500) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.setAttribute('role', 'status');
    toast.innerHTML = `
        <span class="toast-icon">${type === 'error' ? ICONS.alert : ICONS.check}</span>
        <span class="toast-text">${escapeHtml(message)}</span>
        <button type="button" class="toast-close" aria-label="إغلاق">${ICONS.close}</button>
    `;

    const dismiss = () => {
        toast.classList.add('toast-leaving');
        setTimeout(() => toast.remove(), 220);
    };

    toast.querySelector('.toast-close')?.addEventListener('click', dismiss);
    container.appendChild(toast);
    setTimeout(dismiss, duration);
}

/**
 * مدير النوافذ المنبثقة (Modal Manager)
 */
const modalRoot = () => document.getElementById('modal-root');

export function closeModal() {
    const root = modalRoot();
    if (!root) return;
    root.innerHTML = '';
    root.classList.remove('active');
    document.body.classList.remove('modal-open');
}

export function openModal({ title, subtitle = '', bodyHtml, footerHtml = '', size = 'md', onMount = null }) {
    const root = modalRoot();
    if (!root) return;

    root.innerHTML = `
        <div class="modal-backdrop" data-close-modal="true"></div>
        <div class="modal-dialog modal-${size}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div class="modal-header">
                <div>
                    <h3 id="modal-title" class="modal-title">${escapeHtml(title)}</h3>
                    ${subtitle ? `<p class="modal-subtitle">${escapeHtml(subtitle)}</p>` : ''}
                </div>
                <button type="button" class="icon-btn" data-close-modal="true" aria-label="إغلاق النافذة">
                    ${ICONS.close}
                </button>
            </div>
            <div class="modal-body">${bodyHtml}</div>
            ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
        </div>
    `;

    root.classList.add('active');
    document.body.classList.add('modal-open');

    root.querySelectorAll('[data-close-modal="true"]').forEach((el) => {
        el.addEventListener('click', closeModal);
    });

    const escHandler = (e) => {
        if (e.key === 'Escape') {
            document.removeEventListener('keydown', escHandler);
            closeModal();
        }
    };
    document.addEventListener('keydown', escHandler);

    if (typeof onMount === 'function') {
        onMount(root, closeModal);
    }
}

/**
 * نافذة تأكيد مخصصة (بديل آمن وجميل لـ confirm)
 */
export function openConfirmDialog({
    title,
    message,
    confirmText = 'تأكيد الحذف',
    confirmVariant = 'btn-danger',
    onConfirm
}) {
    openModal({
        title,
        size: 'sm',
        bodyHtml: `
            <div class="confirm-box">
                <div class="confirm-icon">${ICONS.alert}</div>
                <p class="confirm-message">${escapeHtml(message)}</p>
            </div>
        `,
        footerHtml: `
            <button type="button" class="btn btn-secondary" data-close-modal="true">إلغاء</button>
            <button type="button" id="confirm-action-btn" class="btn ${confirmVariant}">${escapeHtml(confirmText)}</button>
        `,
        onMount: (root, close) => {
            const btn = root.querySelector('#confirm-action-btn');
            btn?.addEventListener('click', async () => {
                btn.disabled = true;
                btn.textContent = 'جارٍ التنفيذ...';
                try {
                    await onConfirm();
                    close();
                } catch (err) {
                    btn.disabled = false;
                    btn.textContent = confirmText;
                    showToast(err.message || 'حدث خطأ أثناء التنفيذ', 'error');
                }
            });
        }
    });
}

export function renderLoadingState(label = 'جارٍ تحميل البيانات...') {
    return `
        <div class="state-box">
            <div class="spinner" aria-hidden="true"></div>
            <p>${escapeHtml(label)}</p>
        </div>
    `;
}

export function renderErrorBanner(message, title = 'تعذر تحميل البيانات') {
    return `
        <section class="view-error-banner" role="alert" aria-live="assertive">
            <span class="view-error-icon" aria-hidden="true">${ICONS.alert}</span>
            <div>
                <h2>${escapeHtml(title)}</h2>
                <p>${escapeHtml(message || 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.')}</p>
            </div>
        </section>
    `;
}

export function renderEmptyState({ title, description, actionHtml = '' }) {
    return `
        <div class="state-box empty-state">
            <div class="empty-icon">${ICONS.devices}</div>
            <h4>${escapeHtml(title)}</h4>
            <p>${escapeHtml(description)}</p>
            ${actionHtml ? `<div class="empty-actions">${actionHtml}</div>` : ''}
        </div>
    `;
}

export const SEARCH_DEBOUNCE_MS = 180;
export const DEFAULT_FILTER_VALUE = 'all';

/**
 * ربط حقل بحث بمؤقت تأخير موحد لتجنب تكرار الطلبات مع كل ضغطة مفتاح
 */
export function bindDebouncedInput(inputEl, onDebounced, delayMs = SEARCH_DEBOUNCE_MS) {
    if (!inputEl || typeof onDebounced !== 'function') return;
    let timer = null;
    inputEl.addEventListener('input', (event) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            onDebounced(event.target.value);
        }, delayMs);
    });
}
