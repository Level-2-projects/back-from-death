/**
 * واجهة إدارة المستخدمين والأدوار (Users & Roles Management View)
 */
import { apiClient } from '../apiClient.js?v=20261219-auth';
import { USER_ROLES, USER_STATUSES } from '../config.js?v=20261218-1';
import {
    bindDebouncedInput,
    escapeHtml,
    formatDate,
    getInitials,
    ICONS,
    openConfirmDialog,
    openModal,
    renderBadge,
    renderErrorBanner,
    renderEmptyState,
    renderLoadingState,
    showToast
} from '../ui.js?v=20261218-1';

const viewState = {
    search: '',
    role: 'all',
    status: 'all'
};

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function openUserFormModal({ user = null, onSaved }) {
    const isEdit = Boolean(user);

    openModal({
        title: isEdit ? 'تعديل بيانات المستخدم' : 'إضافة مستخدم جديد',
        subtitle: isEdit ? `تعديل الحساب والصلاحيات: ${user.full_name}` : 'إنشاء حساب جديد مع تشفير كلمة المرور عبر PHP password_hash',
        size: 'md',
        bodyHtml: `
            <div class="security-note">
                <span class="security-note-icon">${ICONS.shield}</span>
                <span>ملاحظة أمنية: يتم تشفير كلمة المرور في الخادم باستخدام <code>password_hash</code> ولا تُعاد أبداً في الاستجابات.</span>
            </div>

            <form id="user-form" class="form-grid" novalidate autocomplete="off">
                <div class="form-group span-2">
                    <label class="form-label" for="usr-name">الاسم الكامل <span class="req">*</span></label>
                    <input id="usr-name" name="full_name" type="text" class="form-control" required
                        placeholder="مثال: م. أحمد السبيعي"
                        value="${escapeHtml(user?.full_name || '')}">
                </div>

                <div class="form-group span-2">
                    <label class="form-label" for="usr-email">البريد الإلكتروني <span class="req">*</span></label>
                    <input id="usr-email" name="email" type="email" class="form-control" required dir="ltr"
                        placeholder="name@example.edu"
                        value="${escapeHtml(user?.email || '')}">
                </div>

                <div class="form-group">
                    <label class="form-label" for="usr-role">الدور الوظيفي <span class="req">*</span></label>
                    <select id="usr-role" name="role" class="form-control" required>
                        ${Object.entries(USER_ROLES).map(([k, v]) => `
                            <option value="${k}" ${(user?.role || 'student') === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>
                        `).join('')}
                    </select>
                </div>

                <div class="form-group">
                    <label class="form-label" for="usr-status">حالة الحساب <span class="req">*</span></label>
                    <select id="usr-status" name="is_active" class="form-control" required>
                        <option value="1" ${(user ? Number(user.is_active) === 1 : true) ? 'selected' : ''}>${escapeHtml(USER_STATUSES.active.label)}</option>
                        <option value="0" ${(user && Number(user.is_active) === 0) ? 'selected' : ''}>${escapeHtml(USER_STATUSES.inactive.label)}</option>
                    </select>
                </div>

                <div class="form-group">
                    <label class="form-label" for="usr-password">
                        ${isEdit ? 'كلمة مرور جديدة (اختياري)' : 'كلمة المرور'} ${isEdit ? '' : '<span class="req">*</span>'}
                    </label>
                    <div class="password-wrap">
                        <input id="usr-password" name="password" type="password" class="form-control"
                            autocomplete="new-password" minlength="8"
                            placeholder="${isEdit ? 'اتركه فارغاً للإبقاء على الحالية' : '8 أحرف على الأقل'}">
                        <button type="button" class="toggle-pass-btn" data-toggle-pass="usr-password">إظهار</button>
                    </div>
                </div>

                <div class="form-group">
                    <label class="form-label" for="usr-password-confirm">
                        تأكيد كلمة المرور ${isEdit ? '' : '<span class="req">*</span>'}
                    </label>
                    <div class="password-wrap">
                        <input id="usr-password-confirm" name="password_confirm" type="password" class="form-control"
                            autocomplete="new-password"
                            placeholder="أعد كتابة كلمة المرور">
                        <button type="button" class="toggle-pass-btn" data-toggle-pass="usr-password-confirm">إظهار</button>
                    </div>
                </div>

                <div id="user-form-error" class="form-error span-2 hidden"></div>
            </form>
        `,
        footerHtml: `
            <button type="button" class="btn btn-secondary" data-close-modal="true">إلغاء</button>
            <button type="submit" form="user-form" id="save-user-btn" class="btn btn-primary">
                ${isEdit ? 'حفظ التغييرات' : 'إنشاء الحساب'}
            </button>
        `,
        onMount: (root, close) => {
            root.querySelectorAll('[data-toggle-pass]').forEach((toggleBtn) => {
                toggleBtn.addEventListener('click', () => {
                    const targetId = toggleBtn.getAttribute('data-toggle-pass');
                    const input = root.querySelector(`#${targetId}`);
                    if (!input) return;
                    const showing = input.type === 'text';
                    input.type = showing ? 'password' : 'text';
                    toggleBtn.textContent = showing ? 'إظهار' : 'إخفاء';
                });
            });

            const form = root.querySelector('#user-form');
            const errEl = root.querySelector('#user-form-error');
            const submitBtn = root.querySelector('#save-user-btn');

            form?.addEventListener('submit', async (e) => {
                e.preventDefault();
                errEl.classList.add('hidden');
                const fd = new FormData(form);

                const full_name = String(fd.get('full_name') || '').trim();
                const email = String(fd.get('email') || '').trim();
                const role = String(fd.get('role') || 'student');
                const is_active = Number(fd.get('is_active') ?? 1);
                const password = String(fd.get('password') || '');
                const passwordConfirm = String(fd.get('password_confirm') || '');

                if (!full_name || !email) {
                    errEl.textContent = 'يرجى تعبئة الاسم الكامل والبريد الإلكتروني.';
                    errEl.classList.remove('hidden');
                    return;
                }

                if (!isValidEmail(email)) {
                    errEl.textContent = 'صيغة البريد الإلكتروني غير صحيحة.';
                    errEl.classList.remove('hidden');
                    return;
                }

                if (!isEdit && password.length < 8) {
                    errEl.textContent = 'كلمة المرور إلزامية ويجب أن لا تقل عن 8 أحرف.';
                    errEl.classList.remove('hidden');
                    return;
                }

                if (password.length > 0 && password.length < 8) {
                    errEl.textContent = 'كلمة المرور الجديدة يجب أن لا تقل عن 8 أحرف.';
                    errEl.classList.remove('hidden');
                    return;
                }

                if (password !== passwordConfirm) {
                    errEl.textContent = 'كلمتا المرور غير متطابقتين.';
                    errEl.classList.remove('hidden');
                    return;
                }

                const payload = { full_name, email, role, is_active };
                if (password.length > 0) {
                    payload.password = password;
                }

                submitBtn.disabled = true;
                submitBtn.textContent = 'جارٍ الحفظ...';

                try {
                    if (isEdit) {
                        await apiClient.users.update(user.id, payload);
                        showToast('تم تحديث بيانات المستخدم بنجاح.');
                    } else {
                        await apiClient.users.create(payload);
                        showToast('تم إنشاء حساب المستخدم بنجاح.');
                    }
                    close();
                    await onSaved();
                } catch (err) {
                    errEl.textContent = err.message || 'تعذر حفظ بيانات المستخدم.';
                    errEl.classList.remove('hidden');
                    submitBtn.disabled = false;
                    submitBtn.textContent = isEdit ? 'حفظ التغييرات' : 'إنشاء الحساب';
                }
            });
        }
    });
}

export async function renderUsersView(container, { user } = {}) {
    const canManageUsers = user?.role === 'admin';
    if (!canManageUsers) {
        container.innerHTML = '<div class="authorization-alert" role="alert">هذه الصفحة متاحة لمدير النظام فقط</div>';
        return;
    }

    container.innerHTML = `
        <section class="page-header">
            <div>
                <h1 class="page-title">إدارة المستخدمين والأدوار</h1>
                <p class="page-subtitle">عرض أعضاء فريق المختبر، إدارة الصلاحيات، وتحديث حالة الحسابات بشكل آمن</p>
            </div>
            <div class="page-actions">
                <button type="button" id="btn-add-user" class="btn btn-primary">
                    ${ICONS.plus}
                    <span>إضافة مستخدم</span>
                </button>
            </div>
        </section>

        <section class="card filter-card">
            <div class="filters-bar">
                <div class="search-input-wrap">
                    <span class="search-icon">${ICONS.search}</span>
                    <input id="user-search-input" type="search" class="form-control"
                        placeholder="ابحث بالاسم أو البريد الإلكتروني..."
                        value="${escapeHtml(viewState.search)}">
                </div>

                <select id="user-role-filter" class="form-control filter-select" aria-label="فلترة حسب الدور">
                    <option value="all" ${viewState.role === 'all' ? 'selected' : ''}>جميع الأدوار</option>
                    ${Object.entries(USER_ROLES).map(([k, v]) => `
                        <option value="${k}" ${viewState.role === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>
                    `).join('')}
                </select>

                <select id="user-status-filter" class="form-control filter-select" aria-label="فلترة حسب الحالة">
                    <option value="all" ${viewState.status === 'all' ? 'selected' : ''}>جميع الحالات</option>
                    ${Object.entries(USER_STATUSES).map(([k, v]) => `
                        <option value="${k}" ${viewState.status === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>
                    `).join('')}
                </select>

                <button type="button" id="user-reset-filters" class="btn btn-secondary">إعادة تعيين</button>
            </div>
        </section>

        <section id="users-table-region" class="card"></section>
    `;

    let usersCache = [];
    const tableRegion = container.querySelector('#users-table-region');

    async function loadAndRenderTable() {
        tableRegion.innerHTML = renderLoadingState('جارٍ تحميل قائمة المستخدمين...');
        try {
            const users = await apiClient.users.list({
                search: viewState.search,
                role: viewState.role,
                status: viewState.status
            });
            usersCache = users;

            if (!users.length) {
                const hasFilters = Boolean(viewState.search.trim() || viewState.role !== 'all' || viewState.status !== 'all');
                tableRegion.innerHTML = renderEmptyState({
                    title: hasFilters ? 'لا يوجد مستخدمون مطابقون' : 'لا يوجد مستخدمون مسجلون حالياً',
                    description: hasFilters
                        ? 'لم يتم العثور على حسابات مطابقة لمعايير البحث الحالية.'
                        : 'ابدأ بإضافة أعضاء فريق المختبر والفنيين لإدارة الأجهزة والتذاكر.',
                    actionHtml: hasFilters
                        ? `<button type="button" class="btn btn-secondary" id="empty-clear-user-filters">عرض الجميع</button>`
                        : `<button type="button" class="btn btn-primary" id="empty-add-user-btn">${ICONS.plus}<span>إضافة مستخدم</span></button>`
                });
                tableRegion.querySelector('#empty-clear-user-filters')?.addEventListener('click', () => {
                    viewState.search = '';
                    viewState.role = 'all';
                    viewState.status = 'all';
                    container.querySelector('#user-search-input').value = '';
                    container.querySelector('#user-role-filter').value = 'all';
                    container.querySelector('#user-status-filter').value = 'all';
                    loadAndRenderTable();
                });
                tableRegion.querySelector('#empty-add-user-btn')?.addEventListener('click', () => {
                    if (!canManageUsers) return;
                    openUserFormModal({ onSaved: loadAndRenderTable });
                });
                return;
            }

            tableRegion.innerHTML = `
                <div class="card-header compact-header">
                    <span class="results-count">إجمالي المستخدمين المعروضين: <strong>${users.length}</strong></span>
                </div>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>المستخدم</th>
                                <th>البريد الإلكتروني</th>
                                <th>الدور</th>
                                <th>الحالة</th>
                                <th>تاريخ التسجيل</th>
                                <th>الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${users.map((u) => `
                                <tr>
                                    <td>
                                        <div class="user-cell">
                                            <div class="avatar-circle sm">${escapeHtml(getInitials(u.full_name))}</div>
                                            <div>
                                                <div class="cell-primary">${escapeHtml(u.full_name)}</div>
                                                <div class="cell-secondary mono-text">#${u.id}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td class="mono-text text-sm" dir="ltr">${escapeHtml(u.email)}</td>
                                    <td>${renderBadge(USER_ROLES, u.role)}</td>
                                    <td>${renderBadge(USER_STATUSES, u.status)}</td>
                                    <td class="text-sm text-muted">${formatDate(u.created_at)}</td>
                                    <td>
                                        <div class="row-actions">
                                            <button type="button" class="btn btn-sm btn-secondary" data-action="edit-user" data-id="${u.id}">
                                                ${ICONS.edit}
                                                <span>تعديل</span>
                                            </button>
                                            <button type="button" class="icon-btn danger" data-action="delete-user" data-id="${u.id}" title="حذف">${ICONS.trash}</button>
                                        </div>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;

            tableRegion.querySelectorAll('[data-action="edit-user"]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (!canManageUsers) return;
                    const id = Number(btn.getAttribute('data-id'));
                    const user = usersCache.find((u) => u.id === id);
                    if (!user) return;
                    openUserFormModal({ user, onSaved: loadAndRenderTable });
                });
            });

            tableRegion.querySelectorAll('[data-action="delete-user"]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (!canManageUsers) return;
                    const id = Number(btn.getAttribute('data-id'));
                    const user = usersCache.find((u) => u.id === id);
                    if (!user) return;
                    openConfirmDialog({
                        title: 'تأكيد حذف المستخدم',
                        message: `هل أنت متأكد من حذف الحساب "${user.full_name}" (${user.email})؟`,
                        confirmText: 'نعم، احذف الحساب',
                        onConfirm: async () => {
                            await apiClient.users.remove(user.id);
                            showToast('تم حذف المستخدم بنجاح.');
                            await loadAndRenderTable();
                        }
                    });
                });
            });
        } catch (error) {
            showToast(error.message || 'تعذر تحميل المستخدمين', 'error');
            tableRegion.innerHTML = renderErrorBanner(error.message, 'تعذر تحميل المستخدمين');
        }
    }

    bindDebouncedInput(container.querySelector('#user-search-input'), (value) => {
        viewState.search = value;
        loadAndRenderTable();
    });

    container.querySelector('#user-role-filter')?.addEventListener('change', (e) => {
        viewState.role = e.target.value;
        loadAndRenderTable();
    });

    container.querySelector('#user-status-filter')?.addEventListener('change', (e) => {
        viewState.status = e.target.value;
        loadAndRenderTable();
    });

    container.querySelector('#user-reset-filters')?.addEventListener('click', () => {
        viewState.search = '';
        viewState.role = 'all';
        viewState.status = 'all';
        container.querySelector('#user-search-input').value = '';
        container.querySelector('#user-role-filter').value = 'all';
        container.querySelector('#user-status-filter').value = 'all';
        loadAndRenderTable();
    });

    container.querySelector('#btn-add-user')?.addEventListener('click', () => {
        if (!canManageUsers) return;
        openUserFormModal({ onSaved: loadAndRenderTable });
    });

    await loadAndRenderTable();
}
