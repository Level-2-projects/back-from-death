/**
 * واجهة إدارة الأجهزة والمعدات (Devices Management View)
 */
import { apiClient } from '../apiClient.js?v=20261219-auth';
import { DEVICE_CATEGORIES, DEVICE_STATUSES } from '../config.js?v=20261218-1';
import {
    bindDebouncedInput,
    escapeHtml,
    formatDate,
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
    status: 'all',
    category: 'all'
};

function buildCategoryOptions(selected = '', extraCategories = []) {
    const merged = Array.from(new Set([...DEVICE_CATEGORIES, ...extraCategories, ...(selected ? [selected] : [])].filter(Boolean)));
    return merged
        .map((c) => `<option value="${escapeHtml(c)}" ${selected === c ? 'selected' : ''}>${escapeHtml(c)}</option>`)
        .join('');
}

function openDeviceFormModal({ device = null, categories = [], onSaved }) {
    const isEdit = Boolean(device);

    const categoryOptions = buildCategoryOptions(device?.category || DEVICE_CATEGORIES[0], categories);
    const statusOptions = Object.entries(DEVICE_STATUSES)
        .map(([k, v]) => `<option value="${k}" ${(device?.status || 'available') === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>`)
        .join('');

    openModal({
        title: isEdit ? 'تعديل بيانات الجهاز' : 'إضافة جهاز مختبر جديد',
        subtitle: isEdit ? `رمز الأصل: ${device.asset_tag}` : 'أدخل بيانات الجهاز الفنية والتشغيلية بدقة',
        size: 'lg',
        bodyHtml: `
            <form id="device-form" class="form-grid" novalidate>
                <div class="form-group span-2">
                    <label class="form-label" for="dev-name">اسم الجهاز <span class="req">*</span></label>
                    <input id="dev-name" name="name" type="text" class="form-control" required
                        placeholder="مثال: جهاز الطرد المركزي المبرد"
                        value="${escapeHtml(device?.name || '')}">
                </div>

                <div class="form-group">
                    <label class="form-label" for="dev-tag">رمز الأصل (Asset Tag) ${isEdit ? '<span class="req">*</span>' : ''}</label>
                    <input id="dev-tag" name="asset_tag" type="text" class="form-control" ${isEdit ? 'required' : ''}
                        placeholder="يُولّد تلقائياً إذا تُرك فارغاً (LAB-DEV-...)"
                        value="${escapeHtml(device?.asset_tag || '')}">
                </div>

                <div class="form-group">
                    <label class="form-label" for="dev-serial">الرقم التسلسلي (Serial Number)</label>
                    <input id="dev-serial" name="serial_number" type="text" class="form-control"
                        placeholder="اختياري — مثال: SN-1042"
                        value="${escapeHtml(device?.serial_number || '')}">
                </div>

                <div class="form-group">
                    <label class="form-label" for="dev-category">التصنيف <span class="req">*</span></label>
                    <select id="dev-category" name="category" class="form-control" required>
                        ${categoryOptions}
                    </select>
                </div>

                <div class="form-group">
                    <label class="form-label" for="dev-status">الحالة التشغيلية <span class="req">*</span></label>
                    <select id="dev-status" name="status" class="form-control" required>
                        ${statusOptions}
                    </select>
                </div>

                <div class="form-group span-2">
                    <label class="form-label" for="dev-location">الموقع / المختبر <span class="req">*</span></label>
                    <input id="dev-location" name="location" type="text" class="form-control" required
                        placeholder="مثال: Biology Lab 101"
                        value="${escapeHtml(device?.location || '')}">
                </div>

                <div class="form-group">
                    <label class="form-label" for="dev-manufacturer">الشركة المصنعة</label>
                    <input id="dev-manufacturer" name="manufacturer" type="text" class="form-control"
                        placeholder="اختياري"
                        value="${escapeHtml(device?.manufacturer || '')}">
                </div>

                <div class="form-group">
                    <label class="form-label" for="dev-model">الطراز (Model)</label>
                    <input id="dev-model" name="model" type="text" class="form-control"
                        placeholder="اختياري"
                        value="${escapeHtml(device?.model || '')}">
                </div>

                <div id="device-form-error" class="form-error span-2 hidden"></div>
            </form>
        `,
        footerHtml: `
            <button type="button" class="btn btn-secondary" data-close-modal="true">إلغاء</button>
            <button type="submit" form="device-form" id="save-device-btn" class="btn btn-primary">
                ${isEdit ? 'حفظ التعديلات' : 'إضافة الجهاز'}
            </button>
        `,
        onMount: (root, close) => {
            const form = root.querySelector('#device-form');
            const errEl = root.querySelector('#device-form-error');
            const submitBtn = root.querySelector('#save-device-btn');

            form?.addEventListener('submit', async (e) => {
                e.preventDefault();
                errEl.classList.add('hidden');

                const fd = new FormData(form);
                const payload = {
                    name: String(fd.get('name') || '').trim(),
                    asset_tag: String(fd.get('asset_tag') || '').trim(),
                    serial_number: String(fd.get('serial_number') || '').trim(),
                    category: String(fd.get('category') || '').trim(),
                    status: String(fd.get('status') || 'available'),
                    location: String(fd.get('location') || '').trim(),
                    manufacturer: String(fd.get('manufacturer') || '').trim(),
                    model: String(fd.get('model') || '').trim()
                };

                if (!payload.name || !payload.category || !payload.location) {
                    errEl.textContent = 'يرجى تعبئة الحقول الإلزامية (اسم الجهاز، التصنيف، الموقع).';
                    errEl.classList.remove('hidden');
                    return;
                }

                if (isEdit && !payload.asset_tag) {
                    errEl.textContent = 'رمز الأصل (Asset Tag) مطلوب عند تعديل الجهاز.';
                    errEl.classList.remove('hidden');
                    return;
                }

                submitBtn.disabled = true;
                submitBtn.textContent = 'جارٍ الحفظ...';

                try {
                    if (isEdit) {
                        await apiClient.devices.update(device.id, payload);
                        showToast('تم تحديث بيانات الجهاز بنجاح.');
                    } else {
                        await apiClient.devices.create(payload);
                        showToast('تمت إضافة الجهاز بنجاح.');
                    }
                    close();
                    await onSaved();
                } catch (err) {
                    errEl.textContent = err.message || 'حدث خطأ أثناء الحفظ.';
                    errEl.classList.remove('hidden');
                    submitBtn.disabled = false;
                    submitBtn.textContent = isEdit ? 'حفظ التعديلات' : 'إضافة الجهاز';
                }
            });
        }
    });
}

function openQuickStatusModal(device, onSaved) {
    const statusOptions = Object.entries(DEVICE_STATUSES)
        .map(([k, v]) => `<option value="${k}" ${device.status === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>`)
        .join('');

    openModal({
        title: 'تحديث حالة الجهاز',
        subtitle: `${device.name} (${device.asset_tag})`,
        size: 'sm',
        bodyHtml: `
            <form id="quick-device-status-form" class="form-stack">
                <div class="form-group">
                    <label class="form-label" for="qs-status">الحالة الجديدة</label>
                    <select id="qs-status" name="status" class="form-control">${statusOptions}</select>
                </div>
            </form>
        `,
        footerHtml: `
            <button type="button" class="btn btn-secondary" data-close-modal="true">إلغاء</button>
            <button type="submit" form="quick-device-status-form" id="qs-submit-btn" class="btn btn-primary">تحديث الحالة</button>
        `,
        onMount: (root, close) => {
            const form = root.querySelector('#quick-device-status-form');
            const btn = root.querySelector('#qs-submit-btn');
            form?.addEventListener('submit', async (e) => {
                e.preventDefault();
                const fd = new FormData(form);
                btn.disabled = true;
                btn.textContent = 'جارٍ التحديث...';
                try {
                    await apiClient.devices.updateStatus(device.id, String(fd.get('status')));
                    showToast('تم تغيير حالة الجهاز بنجاح.');
                    close();
                    await onSaved();
                } catch (err) {
                    showToast(err.message || 'تعذر تحديث الحالة', 'error');
                    btn.disabled = false;
                    btn.textContent = 'تحديث الحالة';
                }
            });
        }
    });
}

function openDeviceDetailsModal(device) {
    openModal({
        title: device.name,
        subtitle: `${device.asset_tag} • ${device.category}`,
        size: 'md',
        bodyHtml: `
            <div class="details-grid">
                <div class="detail-item"><span>الحالة الحالية</span><div>${renderBadge(DEVICE_STATUSES, device.status)}</div></div>
                <div class="detail-item"><span>رمز الأصل</span><strong class="mono-text">${escapeHtml(device.asset_tag)}</strong></div>
                <div class="detail-item"><span>الموقع</span><strong>${escapeHtml(device.location)}</strong></div>
                <div class="detail-item"><span>الرقم التسلسلي</span><strong class="mono-text">${escapeHtml(device.serial_number || '—')}</strong></div>
                <div class="detail-item"><span>الشركة المصنعة</span><strong>${escapeHtml(device.manufacturer || '—')}</strong></div>
                <div class="detail-item"><span>الطراز (Model)</span><strong>${escapeHtml(device.model || '—')}</strong></div>
                <div class="detail-item"><span>تاريخ التسجيل</span><strong>${formatDate(device.created_at)}</strong></div>
                <div class="detail-item"><span>آخر تحديث</span><strong>${formatDate(device.updated_at)}</strong></div>
            </div>
        `,
        footerHtml: `<button type="button" class="btn btn-primary" data-close-modal="true">إغلاق</button>`
    });
}

export async function renderDevicesView(container, params = {}) {
    if (params.status) {
        viewState.status = params.status;
    }

    container.innerHTML = `
        <section class="page-header">
            <div>
                <h1 class="page-title">إدارة الأجهزة والمعدات</h1>
                <p class="page-subtitle">استعراض المعدات المخبرية، البحث، الفلترة، وتحديث الحالة التشغيلية</p>
            </div>
            <div class="page-actions">
                <button type="button" id="btn-add-device" class="btn btn-primary">
                    ${ICONS.plus}
                    <span>إضافة جهاز جديد</span>
                </button>
            </div>
        </section>

        <section class="card filter-card">
            <div class="filters-bar">
                <div class="search-input-wrap">
                    <span class="search-icon">${ICONS.search}</span>
                    <input id="device-search-input" type="search" class="form-control"
                        placeholder="ابحث بالاسم، رمز الأصل، الرقم التسلسلي، أو الموقع..."
                        value="${escapeHtml(viewState.search)}">
                </div>

                <select id="device-status-filter" class="form-control filter-select" aria-label="فلترة حسب الحالة">
                    <option value="all" ${viewState.status === 'all' ? 'selected' : ''}>جميع الحالات</option>
                    ${Object.entries(DEVICE_STATUSES).map(
                        ([k, v]) => `<option value="${k}" ${viewState.status === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>`
                    ).join('')}
                </select>

                <select id="device-category-filter" class="form-control filter-select" aria-label="فلترة حسب التصنيف">
                    <option value="all" ${viewState.category === 'all' ? 'selected' : ''}>جميع التصنيفات</option>
                    ${DEVICE_CATEGORIES.map(
                        (cat) => `<option value="${escapeHtml(cat)}" ${viewState.category === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`
                    ).join('')}
                </select>

                <button type="button" id="device-reset-filters" class="btn btn-secondary">إعادة تعيين</button>
            </div>
        </section>

        <section id="devices-table-region" class="card"></section>
    `;

    let devicesCache = [];
    let discoveredCategories = [];

    const tableRegion = container.querySelector('#devices-table-region');
    const categoryFilterSelect = container.querySelector('#device-category-filter');

    function syncCategoryFilterOptions(devices) {
        const categoriesFromDb = devices.map((d) => d.category).filter(Boolean);
        discoveredCategories = Array.from(new Set([...DEVICE_CATEGORIES, ...categoriesFromDb]));
        if (categoryFilterSelect) {
            categoryFilterSelect.innerHTML = [
                `<option value="all" ${viewState.category === 'all' ? 'selected' : ''}>جميع التصنيفات</option>`,
                ...discoveredCategories.map(
                    (cat) => `<option value="${escapeHtml(cat)}" ${viewState.category === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`
                )
            ].join('');
        }
    }

    async function loadAndRenderTable() {
        tableRegion.innerHTML = renderLoadingState('جارٍ تحميل قائمة الأجهزة...');
        try {
            const devices = await apiClient.devices.list({
                search: viewState.search,
                status: viewState.status,
                category: viewState.category
            });
            devicesCache = devices;
            syncCategoryFilterOptions(devices);

            if (!devices.length) {
                const hasFilters = Boolean(viewState.search.trim() || viewState.status !== 'all' || viewState.category !== 'all');
                tableRegion.innerHTML = renderEmptyState({
                    title: hasFilters ? 'لا توجد أجهزة مطابقة' : 'لا توجد أجهزة مسجلة حالياً',
                    description: hasFilters
                        ? 'لم يتم العثور على أجهزة وفق معايير البحث أو الفلترة المحددة.'
                        : 'ابدأ بإضافة أول جهاز مختبر لعرضه وإدارة صيانته هنا.',
                    actionHtml: hasFilters
                        ? `<button type="button" class="btn btn-secondary" id="empty-clear-device-filters">عرض جميع الأجهزة</button>`
                        : `<button type="button" class="btn btn-primary" id="empty-add-device-btn">${ICONS.plus}<span>إضافة جهاز جديد</span></button>`
                });
                tableRegion.querySelector('#empty-clear-device-filters')?.addEventListener('click', () => {
                    viewState.search = '';
                    viewState.status = 'all';
                    viewState.category = 'all';
                    container.querySelector('#device-search-input').value = '';
                    container.querySelector('#device-status-filter').value = 'all';
                    container.querySelector('#device-category-filter').value = 'all';
                    loadAndRenderTable();
                });
                tableRegion.querySelector('#empty-add-device-btn')?.addEventListener('click', () => {
                    openDeviceFormModal({ categories: discoveredCategories, onSaved: loadAndRenderTable });
                });
                return;
            }

            tableRegion.innerHTML = `
                <div class="card-header compact-header">
                    <span class="results-count">عدد النتائج: <strong>${devices.length}</strong> جهاز</span>
                </div>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>رمز الأصل</th>
                                <th>اسم الجهاز والتصنيف</th>
                                <th>الشركة / الطراز</th>
                                <th>الموقع</th>
                                <th>الحالة</th>
                                <th>تاريخ الإضافة</th>
                                <th>الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${devices.map((d) => `
                                <tr>
                                    <td><span class="mono-tag">${escapeHtml(d.asset_tag)}</span></td>
                                    <td>
                                        <div class="cell-primary">${escapeHtml(d.name)}</div>
                                        <div class="cell-secondary">
                                            ${escapeHtml(d.category)}
                                            ${d.open_tickets_count > 0 ? `<span class="inline-alert">• ${d.open_tickets_count} تذكرة نشطة</span>` : ''}
                                        </div>
                                    </td>
                                    <td>
                                        <div class="text-sm">${escapeHtml(d.manufacturer || '—')} ${d.model ? `• ${escapeHtml(d.model)}` : ''}</div>
                                        <div class="cell-secondary mono-text">${escapeHtml(d.serial_number || '')}</div>
                                    </td>
                                    <td>${escapeHtml(d.location)}</td>
                                    <td>
                                        <button type="button" class="status-trigger" data-action="quick-status" data-id="${d.id}" title="اضغط لتغيير الحالة">
                                            ${renderBadge(DEVICE_STATUSES, d.status)}
                                        </button>
                                    </td>
                                    <td class="text-sm text-muted">${formatDate(d.created_at)}</td>
                                    <td>
                                        <div class="row-actions">
                                            <button type="button" class="icon-btn" data-action="view" data-id="${d.id}" title="عرض التفاصيل">${ICONS.eye}</button>
                                            <button type="button" class="icon-btn" data-action="edit" data-id="${d.id}" title="تعديل">${ICONS.edit}</button>
                                            <button type="button" class="icon-btn danger" data-action="delete" data-id="${d.id}" title="حذف">${ICONS.trash}</button>
                                        </div>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;

            tableRegion.querySelectorAll('[data-action]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const id = Number(btn.getAttribute('data-id'));
                    const action = btn.getAttribute('data-action');
                    const targetDevice = devicesCache.find((item) => item.id === id);
                    if (!targetDevice) return;

                    if (action === 'view') {
                        openDeviceDetailsModal(targetDevice);
                    } else if (action === 'edit') {
                        openDeviceFormModal({ device: targetDevice, categories: discoveredCategories, onSaved: loadAndRenderTable });
                    } else if (action === 'quick-status') {
                        openQuickStatusModal(targetDevice, loadAndRenderTable);
                    } else if (action === 'delete') {
                        const ticketWarn = targetDevice.open_tickets_count > 0
                            ? ` تنبيه: يوجد ${targetDevice.open_tickets_count} تذكرة صيانة نشطة مرتبطة بهذا الجهاز.`
                            : '';
                        openConfirmDialog({
                            title: 'تأكيد حذف الجهاز',
                            message: `هل أنت متأكد من حذف الجهاز "${targetDevice.name}" (${targetDevice.asset_tag})؟${ticketWarn}`,
                            confirmText: 'نعم، احذف الجهاز',
                            onConfirm: async () => {
                                await apiClient.devices.remove(targetDevice.id);
                                showToast('تم حذف الجهاز بنجاح.');
                                await loadAndRenderTable();
                            }
                        });
                    }
                });
            });
        } catch (error) {
            showToast(error.message || 'تعذر تحميل الأجهزة', 'error');
            tableRegion.innerHTML = renderErrorBanner(error.message, 'تعذر تحميل الأجهزة والمعدات');
        }
    }

    bindDebouncedInput(container.querySelector('#device-search-input'), (value) => {
        viewState.search = value;
        loadAndRenderTable();
    });

    container.querySelector('#device-status-filter')?.addEventListener('change', (e) => {
        viewState.status = e.target.value;
        loadAndRenderTable();
    });

    container.querySelector('#device-category-filter')?.addEventListener('change', (e) => {
        viewState.category = e.target.value;
        loadAndRenderTable();
    });

    container.querySelector('#device-reset-filters')?.addEventListener('click', () => {
        viewState.search = '';
        viewState.status = 'all';
        viewState.category = 'all';
        container.querySelector('#device-search-input').value = '';
        container.querySelector('#device-status-filter').value = 'all';
        container.querySelector('#device-category-filter').value = 'all';
        loadAndRenderTable();
    });

    container.querySelector('#btn-add-device')?.addEventListener('click', () => {
        openDeviceFormModal({ categories: discoveredCategories, onSaved: loadAndRenderTable });
    });

    await loadAndRenderTable();

    if (params.openAddModal) {
        openDeviceFormModal({ categories: discoveredCategories, onSaved: loadAndRenderTable });
    }
}
