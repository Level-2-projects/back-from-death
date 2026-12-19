/**
 * نقطة الدخول الرئيسية للتطبيق وإدارة التنقل (Main Application Controller)
 */
import { apiClient } from './apiClient.js?v=20261219-auth';
import { APP_CONFIG } from './config.js?v=20261218-1';
import { ICONS, openConfirmDialog, renderErrorBanner, showToast } from './ui.js?v=20261218-1';
import { renderAuthScreen } from './authView.js?v=20261219-auth';
import { renderDashboardView } from './views/dashboardView.js?v=20261218-1';
import { renderDevicesView } from './views/devicesView.js?v=20261218-1';
import { renderTicketsView } from './views/ticketsView.js?v=20261218-1';
import { renderUsersView } from './views/usersView.js?v=20261219-rbac';

const ROUTES = {
    dashboard: { title: 'لوحة التحكم', render: renderDashboardView },
    devices: { title: 'الأجهزة والمعدات', render: renderDevicesView },
    tickets: { title: 'تذاكر الصيانة', render: renderTicketsView },
    users: { title: 'المستخدمون', render: renderUsersView }
};

let currentRoute = 'dashboard';
let navigationSequence = 0;
let isAuthenticated = false;
let shellHandlersBound = false;
let authenticatedUser = null;

function isAdminUser(user = authenticatedUser) {
    return user?.role === 'admin';
}

function showAuthorizationAlert() {
    const alert = document.getElementById('authorization-alert');
    if (!alert) return;
    alert.textContent = 'هذه الصفحة متاحة لمدير النظام فقط';
    alert.classList.remove('hidden');
}

function setSidebarOpen(isOpen) {
    const sidebar = document.getElementById('app-sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    sidebar?.classList.toggle('open', isOpen);
    overlay?.classList.toggle('active', isOpen);
}

function updateActiveNav(route) {
    document.querySelectorAll('.nav-item[data-route]').forEach((btn) => {
        const active = btn.getAttribute('data-route') === route;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-current', active ? 'page' : 'false');
    });

    const breadcrumb = document.getElementById('header-page-label');
    if (breadcrumb && ROUTES[route]) {
        breadcrumb.textContent = ROUTES[route].title;
    }
}

async function navigate(route, params = {}) {
    if (!isAuthenticated) return;
    let targetRoute = ROUTES[route] ? route : 'dashboard';
    if (targetRoute === 'users' && !isAdminUser()) {
        showAuthorizationAlert();
        targetRoute = 'dashboard';
    } else {
        document.getElementById('authorization-alert')?.classList.add('hidden');
    }
    const navigationId = ++navigationSequence;
    currentRoute = targetRoute;

    if (window.location.hash !== `#${targetRoute}`) {
        window.history.replaceState(null, '', `#${targetRoute}`);
    }

    updateActiveNav(targetRoute);
    setSidebarOpen(false);

    const viewContainer = document.getElementById('app-view');
    if (!viewContainer) return;

    try {
        await ROUTES[targetRoute].render(viewContainer, {
            ...params,
            user: authenticatedUser,
            navigate
        });
    } catch (error) {
        if (navigationId !== navigationSequence) return;

        const message = error instanceof Error ? error.message : String(error);
        console.error(`Failed to render ${targetRoute} view:`, error);
        viewContainer.innerHTML = renderErrorBanner(message, 'تعذر عرض الصفحة');
        viewContainer.insertAdjacentHTML('beforeend', `
            <button type="button" class="btn btn-secondary" id="retry-view-btn">إعادة المحاولة</button>
        `);
        viewContainer.querySelector('#retry-view-btn')?.addEventListener('click', () => {
            navigate(targetRoute, params);
        });
    }
}

function injectShellIcons() {
    const iconBindings = [
        ['nav-icon-dashboard', ICONS.dashboard],
        ['nav-icon-devices', ICONS.devices],
        ['nav-icon-tickets', ICONS.tickets],
        ['nav-icon-users', ICONS.users],
        ['mobile-menu-icon', ICONS.menu],
        ['refresh-icon', ICONS.refresh]
    ];
    iconBindings.forEach(([id, svg]) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = svg;
    });
}

function setupModeBadge() {
    const badgeEl = document.getElementById('data-mode-pill');
    const resetBtn = document.getElementById('reset-mock-btn');

    if (apiClient.isMockMode()) {
        if (badgeEl) {
            badgeEl.textContent = 'وضع احتياطي محلي (Local)';
            badgeEl.className = 'mode-pill mode-mock';
            badgeEl.title = 'النظام يعمل بالتخزين المحلي في المتصفح';
        }
        resetBtn?.classList.remove('hidden');
    } else {
        if (badgeEl) {
            badgeEl.textContent = 'متصل بقاعدة البيانات (Live API)';
            badgeEl.className = 'mode-pill mode-live';
            badgeEl.title = 'متصل فعلياً بقاعدة بيانات lab_equipment_management عبر ../backend/api';
        }
        resetBtn?.classList.add('hidden');
    }
}

function updateCurrentUser(user) {
    authenticatedUser = user || null;
    const roleLabels = {
        admin: 'مدير النظام',
        technician: 'فني صيانة',
        student: 'طالب'
    };
    const nameElement = document.getElementById('current-user-name');
    const roleElement = document.getElementById('current-user-role');
    const avatar = document.querySelector('.current-user-avatar');
    const usersNav = document.querySelector('.nav-item[data-route="users"]');
    usersNav?.classList.toggle('hidden', !isAdminUser());
    usersNav?.setAttribute('aria-hidden', isAdminUser() ? 'false' : 'true');
    if (nameElement) nameElement.textContent = user?.name || user?.full_name || user?.email || '';
    if (roleElement) roleElement.textContent = roleLabels[user?.role] || user?.role || '';
    if (avatar) avatar.textContent = String(user?.name || user?.full_name || 'U').trim().charAt(0).toUpperCase();
}

function showAuthenticatedApp(user) {
    isAuthenticated = true;
    updateCurrentUser(user);
    document.getElementById('auth-screen')?.classList.add('hidden');
    document.getElementById('app-shell')?.classList.remove('hidden');
    const initialHash = window.location.hash.replace('#', '');
    navigate(ROUTES[initialHash] ? initialHash : 'dashboard');
}

function showAuthenticationScreen(initialError = '') {
    isAuthenticated = false;
    authenticatedUser = null;
    document.querySelector('.nav-item[data-route="users"]')?.classList.add('hidden');
    document.getElementById('app-shell')?.classList.add('hidden');
    const authRoot = document.getElementById('auth-screen');
    if (authRoot) {
        renderAuthScreen(authRoot, {
            initialError,
            onAuthenticated: showAuthenticatedApp
        });
    }
}

function bindShellHandlers() {
    if (shellHandlersBound) return;
    shellHandlersBound = true;

    document.querySelectorAll('.nav-item[data-route]').forEach((btn) => {
        btn.addEventListener('click', () => {
            navigate(btn.getAttribute('data-route'));
        });
    });

    document.getElementById('mobile-menu-btn')?.addEventListener('click', () => {
        setSidebarOpen(true);
    });

    document.getElementById('sidebar-overlay')?.addEventListener('click', () => {
        setSidebarOpen(false);
    });

    document.getElementById('refresh-view-btn')?.addEventListener('click', () => {
        navigate(currentRoute);
        showToast('تم تحديث البيانات.');
    });

    document.getElementById('reset-mock-btn')?.addEventListener('click', () => {
        openConfirmDialog({
            title: 'مسح البيانات المحلية',
            message: 'هل تريد حذف جميع البيانات المحفوظة محلياً في المتصفح وتفريغ الجداول؟',
            confirmText: 'مسح البيانات',
            confirmVariant: 'btn-danger',
            onConfirm: async () => {
                await apiClient.resetMockData();
                showToast('تم مسح البيانات المحلية.');
                await navigate(currentRoute);
            }
        });
    });

    document.getElementById('logout-btn')?.addEventListener('click', async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            await apiClient.auth.logout();
            window.location.hash = '';
            showAuthenticationScreen();
        } catch (error) {
            showToast(error instanceof Error ? error.message : 'تعذر تسجيل الخروج. حاول مرة أخرى.');
        } finally {
            button.disabled = false;
        }
    });

    window.addEventListener('hashchange', () => {
        if (!isAuthenticated) return;
        const hashRoute = window.location.hash.replace('#', '');
        if (ROUTES[hashRoute] && hashRoute !== currentRoute) {
            navigate(hashRoute);
        }
    });

    window.addEventListener('auth:expired', () => {
        if (isAuthenticated) {
            showAuthenticationScreen('انتهت الجلسة. يرجى تسجيل الدخول مجدداً.');
        }
    });
}

async function initApp() {
    injectShellIcons();
    setupModeBadge();
    bindShellHandlers();
    document.title = APP_CONFIG.APP_NAME;

    try {
        const session = await apiClient.auth.me();
        if (session?.user) {
            showAuthenticatedApp(session.user);
        } else {
            showAuthenticationScreen();
        }
    } catch (error) {
        const message = error instanceof Error ? error.message : 'تعذر الاتصال بخدمة المصادقة.';
        showAuthenticationScreen(`تعذر التحقق من الجلسة. ${message}`);
    }
}

document.addEventListener('DOMContentLoaded', initApp);
