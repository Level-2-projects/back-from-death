/**
 * الإعدادات المركزية للنظام (Central Frontend Configuration)
 * ---------------------------------------------------------
 * يعمل النظام بشكل افتراضي متصلاً بالباك إند الحقيقي عبر ../backend/api/*.php
 * مع إمكانية التحويل إلى USE_MOCK = true كوضع احتياطي محلي عند الحاجة.
 */
export const APP_CONFIG = {
    APP_NAME: 'نظام إدارة معدات المختبر والصيانة',
    APP_SHORT_NAME: 'مختبر الصيانة',
    VERSION: '2.0.0',

    // الاتصال الفعلي بالباك إند وقاعدة البيانات lab_equipment_management
    USE_MOCK: false,

    // المسار الأساسي لواجهات الباك إند (نسبي لمجلد My.project/frontend)
    API_BASE_URL: '../backend/api',

    // خريطة نقاط النهاية (Endpoints)
    ENDPOINTS: {
        DASHBOARD: '/dashboard.php',
        DEVICES: '/devices.php',
        TICKETS: '/tickets.php',
        USERS: '/users.php',
        AUTH: '/auth.php'
    },

    // مهلة الطلبات بالمللي ثانية
    REQUEST_TIMEOUT_MS: 12000,

    // تأخير بسيط في حال تفعيل وضع Fallback المحلي
    MOCK_DELAY_MS: 120,

    // مفتاح التخزين المحلي الاحتياطي
    MOCK_STORAGE_KEY: 'lab_equipment_management_store_v2'
};

/**
 * حالات الأجهزة المطابقة لعمود devices.status في database.sql
 */
export const DEVICE_STATUSES = {
    available: { label: 'متاح (يعمل بكفاءة)', badgeClass: 'badge-success', dotColor: '#10b981' },
    maintenance: { label: 'قيد الصيانة', badgeClass: 'badge-warning', dotColor: '#f59e0b' },
    out_of_service: { label: 'متوقف (عطل)', badgeClass: 'badge-danger', dotColor: '#ef4444' },
    retired: { label: 'خارج الخدمة', badgeClass: 'badge-neutral', dotColor: '#64748b' }
};

export const DEVICE_CATEGORIES = [
    'Computer / Workstation',
    'Printer / Scanner',
    'Network Switch / Router',
    'Projector',
    'Microscope',
    'Oscilloscope',
    'Power Supply',
    'Lab Sensor / Measurement Kit',
    'Air Conditioning / HVAC Unit',
    'Microscopy',
    'Sample Preparation',
    'أجهزة التحليل الطيفي',
    'أجهزة الطرد المركزي',
    'الميكروسكوبات والبصريات',
    'الحاضنات والأفران',
    'أجهزة التبريد والحفظ',
    'السلامة والتعقيم',
    'موازين وأجهزة قياس'
];

/**
 * حالات التذاكر المطابقة لعمود tickets.status في database.sql
 */
export const TICKET_STATUSES = {
    Pending: { label: 'قيد الانتظار', badgeClass: 'badge-info', dotColor: '#0ea5e9' },
    'In Progress': { label: 'قيد التنفيذ', badgeClass: 'badge-warning', dotColor: '#f59e0b' },
    Resolved: { label: 'تم الحل', badgeClass: 'badge-success', dotColor: '#10b981' },
    Closed: { label: 'مغلقة', badgeClass: 'badge-neutral', dotColor: '#64748b' }
};

/**
 * أدوار المستخدمين المطابقة لعمود users.role في database.sql
 */
export const USER_ROLES = {
    admin: { label: 'مدير النظام', badgeClass: 'badge-purple' },
    technician: { label: 'فني صيانة', badgeClass: 'badge-warning' },
    student: { label: 'طالب / باحث', badgeClass: 'badge-success' }
};

export const USER_STATUSES = {
    active: { label: 'نشط', badgeClass: 'badge-success' },
    inactive: { label: 'معطل', badgeClass: 'badge-neutral' }
};
