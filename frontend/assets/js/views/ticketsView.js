/**
 * واجهة إدارة تذاكر الصيانة (Maintenance Tickets View)
 */
import { apiClient } from '../apiClient.js?v=20261219-auth';
import { TICKET_STATUSES, USER_ROLES } from '../config.js?v=20261218-1';
import {
    bindDebouncedInput,
    escapeHtml,
    formatDateTime,
    ICONS,
    openModal,
    renderBadge,
    renderErrorBanner,
    renderEmptyState,
    renderLoadingState,
    showToast
} from '../ui.js?v=20261218-1';

const viewState = {
    search: '',
    status: 'all',
    device_id: 'all'
};

function openCreateTicketModal({ devices, users, onSaved }) {
    const activeDevices = devices.filter((d) => d.status !== 'retired');
    const activeUsers = users.filter((u) => Number(u.is_active) === 1);
    const orderedRequesters = [
        ...activeUsers.filter((u) => u.role === 'student'),
        ...activeUsers.filter((u) => u.role !== 'student')
    ];
    const technicians = activeUsers.filter((u) => u.role === 'technician' || u.role === 'admin');

    openModal({
        title: 'فتح تذكرة صيانة جديدة',
        subtitle: 'توثيق عطل أو طلب صيانة لأحد أجهزة المختبر المسجلة',
        size: 'lg',
        bodyHtml: `
            <form id="create-ticket-form" class="form-grid" novalidate>
                <div class="form-group span-2">
                    <label class="form-label" for="tkt-device">الجهاز المعني <span class="req">*</span></label>
                    <select id="tkt-device" name="device_id" class="form-control" required>
                        <option value="">— اختر الجهاز —</option>
                        ${activeDevices.map((d) => `
                            <option value="${d.id}">${escapeHtml(d.asset_tag)} — ${escapeHtml(d.name)}</option>
                        `).join('')}
                    </select>
                </div>

                <div class="form-group">
                    <label class="form-label" for="tkt-student">مُقدّم البلاغ (الطالب / المستخدم) <span class="req">*</span></label>
                    <select id="tkt-student" name="student_id" class="form-control" required>
                        <option value="">— اختر المستخدم —</option>
                        ${orderedRequesters.map((u) => `
                            <option value="${u.id}">${escapeHtml(u.full_name)} (${escapeHtml(USER_ROLES[u.role]?.label || u.role)})</option>
                        `).join('')}
                    </select>
                </div>

                <div class="form-group">
                    <label class="form-label" for="tkt-technician">تعيين لفني الصيانة</label>
                    <select id="tkt-technician" name="assigned_technician_id" class="form-control">
                        <option value="">— تعيين لاحقاً —</option>
                        ${technicians.map((u) => `
                            <option value="${u.id}">${escapeHtml(u.full_name)}</option>
                        `).join('')}
                    </select>
                </div>

                <div class="form-group span-2">
                    <label class="form-label" for="tkt-device-status">تحديث حالة الجهاز تلقائياً عند الفتح</label>
                    <select id="tkt-device-status" name="set_device_status" class="form-control">
                        <option value="">عدم تغيير حالة الجهاز الحالية</option>
                        <option value="maintenance" selected>تعيين الجهاز إلى: قيد الصيانة</option>
                        <option value="out_of_service">تعيين الجهاز إلى: متوقف (عطل)</option>
                    </select>
                </div>

                <div class="form-group span-2">
                    <label class="form-label" for="tkt-desc">وصف المشكلة / العطل <span class="req">*</span></label>
                    <textarea id="tkt-desc" name="issue_description" rows="4" class="form-control" required
                        placeholder="اشرح الأعراض، رموز الخطأ إن وجدت، ومتى بدأت المشكلة..."></textarea>
                </div>

                <div id="ticket-create-error" class="form-error span-2 hidden"></div>
            </form>
        `,
        footerHtml: `
            <button type="button" class="btn btn-secondary" data-close-modal="true">إلغاء</button>
            <button type="submit" form="create-ticket-form" id="submit-create-ticket" class="btn btn-primary">إنشاء التذكرة</button>
        `,
        onMount: (root, close) => {
            const form = root.querySelector('#create-ticket-form');
            const errEl = root.querySelector('#ticket-create-error');
            const btn = root.querySelector('#submit-create-ticket');

            form?.addEventListener('submit', async (e) => {
                e.preventDefault();
                errEl.classList.add('hidden');
                const fd = new FormData(form);

                const payload = {
                    device_id: Number(fd.get('device_id') || 0),
                    student_id: Number(fd.get('student_id') || 0),
                    assigned_technician_id: fd.get('assigned_technician_id') ? Number(fd.get('assigned_technician_id')) : null,
                    set_device_status: String(fd.get('set_device_status') || ''),
                    issue_description: String(fd.get('issue_description') || '').trim()
                };

                if (!payload.device_id || !payload.student_id || !payload.issue_description) {
                    errEl.textContent = 'يرجى تعبئة جميع الحقول الإلزامية (الجهاز، مُقدّم البلاغ، وصف المشكلة).';
                    errEl.classList.remove('hidden');
                    return;
                }

                btn.disabled = true;
                btn.textContent = 'جارٍ الإنشاء...';

                try {
                    await apiClient.tickets.create(payload);
                    showToast('تم فتح تذكرة الصيانة بنجاح.');
                    close();
                    await onSaved();
                } catch (err) {
                    errEl.textContent = err.message || 'تعذر فتح التذكرة.';
                    errEl.classList.remove('hidden');
                    btn.disabled = false;
                    btn.textContent = 'إنشاء التذكرة';
                }
            });
        }
    });
}

function openUpdateTicketModal({ ticket, users, onSaved }) {
    const technicians = users.filter((u) => Number(u.is_active) === 1 && (u.role === 'technician' || u.role === 'admin'));

    openModal({
        title: `تحديث التذكرة ${ticket.ticket_number}`,
        subtitle: `${ticket.asset_tag ? `${ticket.asset_tag} • ` : ''}${ticket.device_name}`,
        size: 'md',
        bodyHtml: `
            <div class="ticket-context-box">
                <p><strong>وصف المشكلة:</strong> ${escapeHtml(ticket.issue_description)}</p>
                <div class="ticket-context-meta">
                    <span>مُقدّم البلاغ: <strong>${escapeHtml(ticket.student_name)}</strong></span>
                    <span>تاريخ الإنشاء: <strong>${formatDateTime(ticket.created_at)}</strong></span>
                    ${ticket.resolved_at ? `<span>تاريخ الحل: <strong>${formatDateTime(ticket.resolved_at)}</strong></span>` : ''}
                </div>
            </div>

            <form id="update-ticket-form" class="form-grid">
                <div class="form-group">
                    <label class="form-label" for="ut-status">حالة التذكرة</label>
                    <select id="ut-status" name="status" class="form-control">
                        ${Object.entries(TICKET_STATUSES).map(([k, v]) => `
                            <option value="${k}" ${ticket.status === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>
                        `).join('')}
                    </select>
                </div>

                <div class="form-group">
                    <label class="form-label" for="ut-assignee">الفني المسؤول</label>
                    <select id="ut-assignee" name="assigned_technician_id" class="form-control">
                        <option value="">— غير معين —</option>
                        ${technicians.map((u) => `
                            <option value="${u.id}" ${Number(ticket.assigned_technician_id) === u.id ? 'selected' : ''}>${escapeHtml(u.full_name)}</option>
                        `).join('')}
                    </select>
                </div>

                <div class="form-group span-2">
                    <label class="form-label" for="ut-desc">وصف المشكلة</label>
                    <textarea id="ut-desc" name="issue_description" rows="3" class="form-control">${escapeHtml(ticket.issue_description || '')}</textarea>
                </div>

                <label class="checkbox-row span-2">
                    <input type="checkbox" name="mark_device_available" checked>
                    <span>إعادة حالة الجهاز إلى <strong>متاح (يعمل بكفاءة)</strong> عند اختيار (تم الحل / مغلقة)</span>
                </label>
            </form>
        `,
        footerHtml: `
            <button type="button" class="btn btn-secondary" data-close-modal="true">إلغاء</button>
            <button type="submit" form="update-ticket-form" id="submit-update-ticket" class="btn btn-primary">حفظ التحديث</button>
        `,
        onMount: (root, close) => {
            const form = root.querySelector('#update-ticket-form');
            const btn = root.querySelector('#submit-update-ticket');

            form?.addEventListener('submit', async (e) => {
                e.preventDefault();
                const fd = new FormData(form);
                btn.disabled = true;
                btn.textContent = 'جارٍ الحفظ...';

                try {
                    await apiClient.tickets.updateStatus(ticket.id, {
                        status: String(fd.get('status')),
                        assigned_technician_id: fd.get('assigned_technician_id') ? Number(fd.get('assigned_technician_id')) : null,
                        issue_description: String(fd.get('issue_description') || '').trim(),
                        mark_device_available: fd.get('mark_device_available') === 'on'
                    });
                    showToast('تم تحديث حالة التذكرة بنجاح.');
                    close();
                    await onSaved();
                } catch (err) {
                    showToast(err.message || 'تعذر تحديث التذكرة', 'error');
                    btn.disabled = false;
                    btn.textContent = 'حفظ التحديث';
                }
            });
        }
    });
}

export async function renderTicketsView(container, params = {}) {
    container.innerHTML = `
        <section class="page-header">
            <div>
                <h1 class="page-title">إدارة تذاكر الصيانة</h1>
                <p class="page-subtitle">متابعة البلاغات، تعيين الفنيين، وتحديث مراحل الإصلاح</p>
            </div>
            <div class="page-actions">
                <button type="button" id="btn-add-ticket" class="btn btn-primary">
                    ${ICONS.plus}
                    <span>فتح تذكرة صيانة جديدة</span>
                </button>
            </div>
        </section>

        <section class="card filter-card">
            <div class="filters-bar">
                <div class="search-input-wrap">
                    <span class="search-icon">${ICONS.search}</span>
                    <input id="ticket-search-input" type="search" class="form-control"
                        placeholder="ابحث برقم التذكرة، وصف المشكلة، الجهاز، أو الفني..."
                        value="${escapeHtml(viewState.search)}">
                </div>

                <select id="ticket-status-filter" class="form-control filter-select" aria-label="فلترة حسب حالة التذكرة">
                    <option value="all" ${viewState.status === 'all' ? 'selected' : ''}>جميع الحالات</option>
                    ${Object.entries(TICKET_STATUSES).map(([k, v]) => `
                        <option value="${k}" ${viewState.status === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>
                    `).join('')}
                </select>

                <select id="ticket-device-filter" class="form-control filter-select" aria-label="فلترة حسب الجهاز">
                    <option value="all">جميع الأجهزة</option>
                </select>

                <button type="button" id="ticket-reset-filters" class="btn btn-secondary">إعادة تعيين</button>
            </div>
        </section>

        <section id="tickets-table-region" class="card"></section>
    `;

    let devicesCache = [];
    let usersCache = [];
    let ticketsCache = [];

    const tableRegion = container.querySelector('#tickets-table-region');
    const deviceSelect = container.querySelector('#ticket-device-filter');

    async function loadReferences() {
        const [devices, users] = await Promise.all([
            apiClient.devices.list(),
            apiClient.users.list()
        ]);
        devicesCache = devices;
        usersCache = users;

        if (deviceSelect) {
            deviceSelect.innerHTML = [
                `<option value="all">جميع الأجهزة</option>`,
                ...devices.map((d) => `
                    <option value="${d.id}" ${String(viewState.device_id) === String(d.id) ? 'selected' : ''}>
                        ${escapeHtml(d.asset_tag)} — ${escapeHtml(d.name)}
                    </option>
                `)
            ].join('');
        }
    }

    async function loadAndRenderTable() {
        tableRegion.innerHTML = renderLoadingState('جارٍ تحميل تذاكر الصيانة...');
        try {
            if (!devicesCache.length && !usersCache.length) {
                await loadReferences();
            }

            const tickets = await apiClient.tickets.list({
                search: viewState.search,
                status: viewState.status,
                device_id: viewState.device_id
            });
            ticketsCache = tickets;

            if (!tickets.length) {
                const hasFilters = Boolean(
                    viewState.search.trim()
                    || viewState.status !== 'all'
                    || viewState.device_id !== 'all'
                );
                tableRegion.innerHTML = renderEmptyState({
                    title: hasFilters ? 'لا توجد تذاكر مطابقة' : 'لا توجد تذاكر صيانة مسجلة حالياً',
                    description: hasFilters
                        ? 'لا توجد تذاكر صيانة تطابق الفلاتر الحالية.'
                        : 'لم يتم تسجيل أي بلاغات أو تذاكر صيانة حتى الآن.',
                    actionHtml: hasFilters
                        ? `<button type="button" class="btn btn-secondary" id="empty-clear-ticket-filters">عرض كل التذاكر</button>`
                        : `<button type="button" class="btn btn-primary" id="empty-add-ticket-btn">${ICONS.plus}<span>فتح تذكرة صيانة جديدة</span></button>`
                });
                tableRegion.querySelector('#empty-clear-ticket-filters')?.addEventListener('click', () => {
                    viewState.search = '';
                    viewState.status = 'all';
                    viewState.device_id = 'all';
                    container.querySelector('#ticket-search-input').value = '';
                    container.querySelector('#ticket-status-filter').value = 'all';
                    container.querySelector('#ticket-device-filter').value = 'all';
                    loadAndRenderTable();
                });
                tableRegion.querySelector('#empty-add-ticket-btn')?.addEventListener('click', async () => {
                    await loadReferences();
                    openCreateTicketModal({
                        devices: devicesCache,
                        users: usersCache,
                        onSaved: async () => {
                            await loadReferences();
                            await loadAndRenderTable();
                        }
                    });
                });
                return;
            }

            tableRegion.innerHTML = `
                <div class="card-header compact-header">
                    <span class="results-count">عدد التذاكر: <strong>${tickets.length}</strong> تذكرة</span>
                </div>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>رقم التذكرة</th>
                                <th>وصف المشكلة والجهاز</th>
                                <th>مُقدّم البلاغ / الفني</th>
                                <th>الحالة</th>
                                <th>آخر تحديث</th>
                                <th>الإجراء</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${tickets.map((t) => `
                                <tr>
                                    <td><span class="mono-tag">${escapeHtml(t.ticket_number)}</span></td>
                                    <td>
                                        <div class="cell-primary">${escapeHtml(t.issue_description)}</div>
                                        <div class="cell-secondary">${escapeHtml(t.asset_tag ? `${t.asset_tag} • ` : '')}${escapeHtml(t.device_name)}</div>
                                    </td>
                                    <td>
                                        <div class="text-sm">مُقدّم البلاغ: <strong>${escapeHtml(t.student_name)}</strong></div>
                                        <div class="cell-secondary">فني: ${escapeHtml(t.technician_name)}</div>
                                    </td>
                                    <td>${renderBadge(TICKET_STATUSES, t.status)}</td>
                                    <td class="text-sm text-muted">${formatDateTime(t.updated_at)}</td>
                                    <td>
                                        <button type="button" class="btn btn-sm btn-secondary" data-action="update-ticket" data-id="${t.id}">
                                            ${ICONS.edit}
                                            <span>تحديث الحالة</span>
                                        </button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;

            tableRegion.querySelectorAll('[data-action="update-ticket"]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const id = Number(btn.getAttribute('data-id'));
                    const ticket = ticketsCache.find((t) => t.id === id);
                    if (!ticket) return;
                    openUpdateTicketModal({
                        ticket,
                        users: usersCache,
                        onSaved: async () => {
                            await loadReferences();
                            await loadAndRenderTable();
                        }
                    });
                });
            });
        } catch (error) {
            showToast(error.message || 'تعذر تحميل التذاكر', 'error');
            tableRegion.innerHTML = renderErrorBanner(error.message, 'تعذر تحميل تذاكر الصيانة');
        }
    }

    bindDebouncedInput(container.querySelector('#ticket-search-input'), (value) => {
        viewState.search = value;
        loadAndRenderTable();
    });

    container.querySelector('#ticket-status-filter')?.addEventListener('change', (e) => {
        viewState.status = e.target.value;
        loadAndRenderTable();
    });

    container.querySelector('#ticket-device-filter')?.addEventListener('change', (e) => {
        viewState.device_id = e.target.value;
        loadAndRenderTable();
    });

    container.querySelector('#ticket-reset-filters')?.addEventListener('click', () => {
        viewState.search = '';
        viewState.status = 'all';
        viewState.device_id = 'all';
        container.querySelector('#ticket-search-input').value = '';
        container.querySelector('#ticket-status-filter').value = 'all';
        container.querySelector('#ticket-device-filter').value = 'all';
        loadAndRenderTable();
    });

    container.querySelector('#btn-add-ticket')?.addEventListener('click', async () => {
        await loadReferences();
        openCreateTicketModal({
            devices: devicesCache,
            users: usersCache,
            onSaved: async () => {
                await loadReferences();
                await loadAndRenderTable();
            }
        });
    });

    await loadReferences();
    await loadAndRenderTable();

    if (params.openAddModal) {
        openCreateTicketModal({
            devices: devicesCache,
            users: usersCache,
            onSaved: async () => {
                await loadReferences();
                await loadAndRenderTable();
            }
        });
    }
}
