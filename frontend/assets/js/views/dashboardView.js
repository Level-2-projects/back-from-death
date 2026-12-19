/**
 * لوحة التحكم الرئيسية (Dashboard View)
 */
import { apiClient } from '../apiClient.js?v=20261219-auth';
import { DEVICE_STATUSES, TICKET_STATUSES, USER_ROLES, USER_STATUSES } from '../config.js?v=20261218-1';
import { escapeHtml, formatDateTime, getInitials, ICONS, renderBadge, renderErrorBanner, renderLoadingState, showToast } from '../ui.js?v=20261218-1';

function renderDistributionBars(items, total) {
    return items.map((item) => {
        const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
        return `
            <div class="dist-row">
                <div class="dist-meta">
                    <span class="dist-label">
                        <span class="badge-dot" style="background:${item.color}"></span>
                        ${escapeHtml(item.label)}
                    </span>
                    <span class="dist-value">${item.count} <small>(${pct}%)</small></span>
                </div>
                <div class="progress-track">
                    <div class="progress-fill" style="width:${pct}%; background:${item.color}"></div>
                </div>
            </div>
        `;
    }).join('');
}

export async function renderDashboardView(container, { navigate }) {
    container.innerHTML = renderLoadingState('جارٍ تحميل إحصائيات المختبر...');

    try {
        const data = await apiClient.getDashboardSummary();
        const { stats, recentTickets, attentionDevices, usersPreview } = data;

        const availableRate = stats.devices.total > 0
            ? Math.round((stats.devices.available / stats.devices.total) * 100)
            : 0;

        container.innerHTML = `
            <section class="page-header">
                <div>
                    <h1 class="page-title">لوحة التحكم الرئيسية</h1>
                    <p class="page-subtitle">نظرة شاملة على جاهزية أجهزة المختبر، تذاكر الصيانة، وفريق العمل</p>
                </div>
                <div class="page-actions">
                    <button type="button" class="btn btn-secondary" data-nav-action="devices-add">
                        ${ICONS.plus}
                        <span>إضافة جهاز</span>
                    </button>
                    <button type="button" class="btn btn-primary" data-nav-action="tickets-add">
                        ${ICONS.tickets}
                        <span>فتح تذكرة صيانة</span>
                    </button>
                </div>
            </section>

            <!-- بطاقات المؤشرات الرئيسية (KPIs) -->
            <section class="kpi-grid">
                <article class="kpi-card kpi-teal" data-nav="devices" role="button" tabindex="0">
                    <div class="kpi-top">
                        <span class="kpi-label">إجمالي الأجهزة</span>
                        <span class="kpi-icon">${ICONS.devices}</span>
                    </div>
                    <div class="kpi-value">${stats.devices.total}</div>
                    <div class="kpi-foot">
                        <span class="text-success fw-600">${stats.devices.available} متاح ويعمل</span>
                        <span>نسبة الجاهزية ${availableRate}%</span>
                    </div>
                </article>

                <article class="kpi-card kpi-amber" data-nav="devices" data-filter-status="maintenance" role="button" tabindex="0">
                    <div class="kpi-top">
                        <span class="kpi-label">أجهزة بالصيانة / متوقفة</span>
                        <span class="kpi-icon">${ICONS.alert}</span>
                    </div>
                    <div class="kpi-value">${stats.devices.maintenance + stats.devices.out_of_service}</div>
                    <div class="kpi-foot">
                        <span>${stats.devices.maintenance} قيد الصيانة</span>
                        <span class="text-danger fw-600">${stats.devices.out_of_service} متوقف</span>
                    </div>
                </article>

                <article class="kpi-card kpi-blue" data-nav="tickets" role="button" tabindex="0">
                    <div class="kpi-top">
                        <span class="kpi-label">تذاكر الصيانة النشطة</span>
                        <span class="kpi-icon">${ICONS.tickets}</span>
                    </div>
                    <div class="kpi-value">${stats.tickets.active}</div>
                    <div class="kpi-foot">
                        <span>${stats.tickets.pending} قيد الانتظار</span>
                        <span>إجمالي ${stats.tickets.total} تذكرة</span>
                    </div>
                </article>

                <article class="kpi-card kpi-purple" data-nav="users" role="button" tabindex="0">
                    <div class="kpi-top">
                        <span class="kpi-label">المستخدمون النشطون</span>
                        <span class="kpi-icon">${ICONS.users}</span>
                    </div>
                    <div class="kpi-value">${stats.users.active}</div>
                    <div class="kpi-foot">
                        <span>${stats.users.technicians} فني صيانة</span>
                        <span>من أصل ${stats.users.total} حساب</span>
                    </div>
                </article>
            </section>

            <!-- رسوم التوزيع الإحصائية -->
            <section class="dashboard-grid-2">
                <div class="card">
                    <div class="card-header">
                        <div>
                            <h2 class="card-title">حالة المعدات والأجهزة</h2>
                            <p class="card-subtitle">توزيع الأجهزة المسجلة حسب الحالة التشغيلية</p>
                        </div>
                        <button type="button" class="btn-link" data-nav="devices">إدارة الأجهزة ←</button>
                    </div>
                    <div class="card-body dist-list">
                        ${renderDistributionBars([
            { label: DEVICE_STATUSES.available.label, count: stats.devices.available, color: DEVICE_STATUSES.available.dotColor },
            { label: DEVICE_STATUSES.maintenance.label, count: stats.devices.maintenance, color: DEVICE_STATUSES.maintenance.dotColor },
            { label: DEVICE_STATUSES.out_of_service.label, count: stats.devices.out_of_service, color: DEVICE_STATUSES.out_of_service.dotColor },
            { label: DEVICE_STATUSES.retired.label, count: stats.devices.retired, color: DEVICE_STATUSES.retired.dotColor }
        ], stats.devices.total)}
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <div>
                            <h2 class="card-title">مؤشر تذاكر الصيانة</h2>
                            <p class="card-subtitle">توزيع البلاغات وطلبات الصيانة حسب المرحلة</p>
                        </div>
                        <button type="button" class="btn-link" data-nav="tickets">إدارة التذاكر ←</button>
                    </div>
                    <div class="card-body dist-list">
                        ${renderDistributionBars([
            { label: TICKET_STATUSES.Pending.label, count: stats.tickets.pending, color: TICKET_STATUSES.Pending.dotColor },
            { label: TICKET_STATUSES['In Progress'].label, count: stats.tickets.in_progress, color: TICKET_STATUSES['In Progress'].dotColor },
            { label: TICKET_STATUSES.Resolved.label, count: stats.tickets.resolved, color: TICKET_STATUSES.Resolved.dotColor },
            { label: TICKET_STATUSES.Closed.label, count: stats.tickets.closed, color: TICKET_STATUSES.Closed.dotColor }
        ], stats.tickets.total)}
                    </div>
                </div>
            </section>

            <!-- أحدث التذاكر + الأجهزة التي تحتاج متابعة -->
            <section class="dashboard-grid-main">
                <div class="card">
                    <div class="card-header">
                        <div>
                            <h2 class="card-title">أحدث تذاكر الصيانة</h2>
                            <p class="card-subtitle">آخر البلاغات المسجلة وتحديثاتها</p>
                        </div>
                        <button type="button" class="btn-link" data-nav="tickets">عرض الكل ←</button>
                    </div>
                    <div class="table-responsive">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>رقم التذكرة</th>
                                    <th>الجهاز ووصف المشكلة</th>
                                    <th>مُقدّم البلاغ</th>
                                    <th>الحالة</th>
                                    <th>التاريخ</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${recentTickets.length ? recentTickets.map((t) => `
                                    <tr>
                                        <td><span class="mono-tag">${escapeHtml(t.ticket_number)}</span></td>
                                        <td>
                                            <div class="cell-primary">${escapeHtml(t.issue_description)}</div>
                                            <div class="cell-secondary">${escapeHtml(t.asset_tag ? `${t.asset_tag} • ` : '')}${escapeHtml(t.device_name)}</div>
                                        </td>
                                        <td>
                                            <div class="text-sm">${escapeHtml(t.student_name)}</div>
                                            <div class="cell-secondary">فني: ${escapeHtml(t.technician_name)}</div>
                                        </td>
                                        <td>${renderBadge(TICKET_STATUSES, t.status)}</td>
                                        <td class="text-muted text-sm">${formatDateTime(t.created_at)}</td>
                                    </tr>
                                `).join('') : `
                                    <tr><td colspan="5" class="text-center text-muted">لا توجد تذاكر مسجلة حالياً.</td></tr>
                                `}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <div>
                            <h2 class="card-title">أجهزة تحتاج متابعة</h2>
                            <p class="card-subtitle">أجهزة معطلة أو قيد الصيانة</p>
                        </div>
                        <button type="button" class="btn-link" data-nav="devices">التفاصيل ←</button>
                    </div>
                    <div class="card-body">
                        ${attentionDevices.length ? `
                            <ul class="attention-list">
                                ${attentionDevices.map((d) => `
                                    <li class="attention-item">
                                        <div>
                                            <div class="cell-primary">${escapeHtml(d.name)}</div>
                                            <div class="cell-secondary">${escapeHtml(d.asset_tag)} • ${escapeHtml(d.location)}</div>
                                        </div>
                                        ${renderBadge(DEVICE_STATUSES, d.status)}
                                    </li>
                                `).join('')}
                            </ul>
                        ` : `
                            <div class="mini-ok">
                                ${stats.devices.total > 0 ? ICONS.check : ICONS.devices}
                                <span>${stats.devices.total > 0 ? 'جميع أجهزة المختبر تعمل بكفاءة حالياً.' : 'لا توجد أجهزة مسجلة حالياً.'}</span>
                            </div>
                        `}
                    </div>
                </div>
            </section>

            <!-- ملخص المستخدمين -->
            <section class="card">
                <div class="card-header">
                    <div>
                        <h2 class="card-title">فريق المختبر والمستخدمون</h2>
                        <p class="card-subtitle">أدوار المستخدمين والحسابات المسجلة في النظام</p>
                    </div>
                    <button type="button" class="btn-link" data-nav="users">إدارة المستخدمين ←</button>
                </div>
                <div class="card-body">
                    ${usersPreview.length ? `
                        <div class="users-chip-grid">
                            ${usersPreview.map((u) => `
                                <div class="user-mini-card">
                                    <div class="avatar-circle">${escapeHtml(getInitials(u.full_name))}</div>
                                    <div class="user-mini-info">
                                        <div class="cell-primary">${escapeHtml(u.full_name)}</div>
                                        <div class="cell-secondary" dir="ltr">${escapeHtml(u.email)}</div>
                                        <div class="user-mini-badges">
                                            ${renderBadge(USER_ROLES, u.role)}
                                            ${renderBadge(USER_STATUSES, u.status)}
                                        </div>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    ` : `
                        <p class="text-muted text-sm" style="margin: 0;">لا يوجد مستخدمون مسجلون حالياً.</p>
                    `}
                </div>
            </section>
        `;

        container.querySelectorAll('[data-nav]').forEach((el) => {
            const go = () => {
                const target = el.getAttribute('data-nav');
                const filterStatus = el.getAttribute('data-filter-status');
                navigate(target, filterStatus ? { status: filterStatus } : {});
            };
            el.addEventListener('click', go);
            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    go();
                }
            });
        });

        container.querySelector('[data-nav-action="devices-add"]')?.addEventListener('click', () => {
            navigate('devices', { openAddModal: true });
        });
        container.querySelector('[data-nav-action="tickets-add"]')?.addEventListener('click', () => {
            navigate('tickets', { openAddModal: true });
        });
    } catch (error) {
        showToast(error.message || 'تعذر تحميل بيانات لوحة التحكم', 'error');
        container.innerHTML = renderErrorBanner(error.message, 'تعذر تحميل لوحة التحكم');
    }
}
