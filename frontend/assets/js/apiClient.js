/**
 * طبقة الخدمة والـ API الموحدة (Unified API & Fallback Service Layer)
 * -----------------------------------------------------------------
 * تتعامل جميع واجهات النظام حصرياً مع هذا الملف المتصل بـ ../backend/api/*.php
 * وبجدول قاعدة البيانات (users, devices, tickets) في lab_equipment_management.
 */
import { APP_CONFIG } from './config.js?v=20261218-1';

const TICKET_NUMBER_PREFIX = 'TKT-';
const TICKET_NUMBER_PAD = 4;

const EMPTY_STORE_STATE = {
    users: [],
    devices: [],
    tickets: []
};

const clone = (value) => JSON.parse(JSON.stringify(value));

function nowTimestamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function delay(ms = APP_CONFIG.MOCK_DELAY_MS) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

class LocalFallbackStore {
    constructor() {
        this.memoryFallback = null;
        this.state = this.load();
    }

    load() {
        try {
            window.localStorage.removeItem('lab_equipment_management_mock_v1');
            const raw = window.localStorage.getItem(APP_CONFIG.MOCK_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.devices) && Array.isArray(parsed.tickets)) {
                    return parsed;
                }
            }
        } catch {
            // في حال تعطيل localStorage نعتمد على الذاكرة
        }
        const emptyState = clone(EMPTY_STORE_STATE);
        this.save(emptyState);
        return emptyState;
    }

    save(nextState = this.state) {
        this.state = nextState;
        this.memoryFallback = nextState;
        try {
            window.localStorage.setItem(APP_CONFIG.MOCK_STORAGE_KEY, JSON.stringify(nextState));
        } catch {
            // تجاهل أخطاء الحصة التخزينية
        }
    }

    reset() {
        const emptyState = clone(EMPTY_STORE_STATE);
        this.save(emptyState);
        return clone(emptyState);
    }

    nextId(collection) {
        if (!collection.length) return 1;
        return Math.max(...collection.map((item) => Number(item.id) || 0)) + 1;
    }
}

const fallbackStore = new LocalFallbackStore();

/**
 * مُطبّعات البيانات (Normalizers) المتوافقة 100% مع أعمدة database.sql
 */
const normalizers = {
    user(raw) {
        if (!raw) return null;
        const isActive = raw.is_active !== undefined
            ? Number(raw.is_active) === 1
            : raw.status !== 'inactive';
        const fullName = String(raw.full_name ?? raw.name ?? '').trim();

        return {
            id: Number(raw.id),
            full_name: fullName,
            name: fullName,
            email: String(raw.email ?? '').trim(),
            role: raw.role ?? 'student',
            is_active: isActive ? 1 : 0,
            status: isActive ? 'active' : 'inactive',
            created_at: raw.created_at ?? '',
            updated_at: raw.updated_at ?? ''
        };
    },

    device(raw) {
        if (!raw) return null;
        return {
            id: Number(raw.id),
            asset_tag: String(raw.asset_tag ?? raw.asset_code ?? '').trim(),
            name: String(raw.name ?? '').trim(),
            category: String(raw.category ?? '').trim(),
            location: String(raw.location ?? '').trim(),
            manufacturer: String(raw.manufacturer ?? '').trim(),
            model: String(raw.model ?? '').trim(),
            serial_number: String(raw.serial_number ?? '').trim(),
            status: raw.status ?? 'available',
            deleted_at: raw.deleted_at ?? null,
            created_at: raw.created_at ?? '',
            updated_at: raw.updated_at ?? '',
            open_tickets_count: Number(raw.open_tickets_count ?? 0)
        };
    },

    ticket(raw) {
        if (!raw) return null;
        const id = Number(raw.id);
        return {
            id,
            ticket_number: `${TICKET_NUMBER_PREFIX}${String(id).padStart(TICKET_NUMBER_PAD, '0')}`,
            student_id: Number(raw.student_id ?? 0),
            student_name: String(raw.student_name ?? 'غير محدد').trim(),
            student_email: String(raw.student_email ?? '').trim(),
            device_id: Number(raw.device_id ?? 0),
            asset_tag: String(raw.asset_tag ?? '').trim(),
            device_name: String(raw.device_name ?? 'جهاز غير معروف').trim(),
            device_location: String(raw.device_location ?? '').trim(),
            device_status: raw.device_status ?? '',
            assigned_technician_id: raw.assigned_technician_id !== null && raw.assigned_technician_id !== undefined && raw.assigned_technician_id !== ''
                ? Number(raw.assigned_technician_id)
                : null,
            technician_name: raw.technician_name ? String(raw.technician_name).trim() : 'غير معين',
            issue_description: String(raw.issue_description ?? '').trim(),
            status: raw.status ?? 'Pending',
            created_at: raw.created_at ?? '',
            updated_at: raw.updated_at ?? raw.created_at ?? '',
            resolved_at: raw.resolved_at ?? null
        };
    }
};

/**
 * منفذ طلبات HTTP للربط الفعلي مع PHP Backend
 */
async function httpRequest(endpoint, { method = 'GET', query = null, body = null } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), APP_CONFIG.REQUEST_TIMEOUT_MS);

    let url = `${APP_CONFIG.API_BASE_URL}${endpoint}`;
    if (query && Object.keys(query).length > 0) {
        const params = new URLSearchParams();
        Object.entries(query).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '' && v !== 'all') {
                params.set(k, String(v));
            }
        });
        const qs = params.toString();
        if (qs) {
            url += (url.includes('?') ? '&' : '?') + qs;
        }
    }

    const options = {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json'
        },
        signal: controller.signal
    };

    if (body !== null && method !== 'GET') {
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
    }

    try {
        const response = await fetch(url, options);
        const contentType = response.headers.get('content-type') || '';
        const payload = contentType.includes('application/json')
            ? await response.json()
            : await response.text();

        if (!response.ok) {
            if (response.status === 401 && endpoint !== APP_CONFIG.ENDPOINTS.AUTH) {
                window.dispatchEvent(new CustomEvent('auth:expired'));
            }
            let errMsg = `فشل الاتصال بالخادم (HTTP ${response.status})`;
            if (payload && typeof payload === 'object') {
                errMsg = payload.message || payload.error || errMsg;
                if (payload.errors && typeof payload.errors === 'object') {
                    const details = Object.values(payload.errors).filter(Boolean);
                    if (details.length) {
                        errMsg = `${errMsg}: ${details.join('، ')}`;
                    }
                }
            }
            const requestError = new Error(errMsg);
            requestError.status = response.status;
            throw requestError;
        }

        if (payload && typeof payload === 'object' && 'success' in payload) {
            if (!payload.success) {
                throw new Error(payload.message || payload.error || 'تعذر تنفيذ الطلب من الخادم.');
            }
            return payload.data ?? payload;
        }

        return payload;
    } catch (error) {
        if (error.name === 'AbortError') {
            throw new Error('انتهت مهلة الاتصال بالخادم. يرجى المحاولة مرة أخرى.');
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

async function fetchNormalizedList(endpoint, filters, normalizeFn) {
    const data = await httpRequest(endpoint, { query: filters });
    const list = Array.isArray(data) ? data : (data.items || []);
    return list.map(normalizeFn);
}

function enrichFallbackTickets(tickets, devices, users) {
    const devicesMap = new Map(devices.map((d) => [d.id, d]));
    const usersMap = new Map(users.map((u) => [u.id, u]));

    return tickets.map((t) => {
        const device = devicesMap.get(t.device_id);
        const student = usersMap.get(t.student_id);
        const tech = t.assigned_technician_id ? usersMap.get(t.assigned_technician_id) : null;
        return normalizers.ticket({
            ...t,
            student_name: student?.full_name || 'غير محدد',
            student_email: student?.email || '',
            asset_tag: device?.asset_tag || '',
            device_name: device?.name || 'جهاز غير معروف',
            device_location: device?.location || '',
            device_status: device?.status || '',
            technician_name: tech?.full_name || null
        });
    });
}

export const apiClient = {
    auth: {
        async me() {
            try {
                return await httpRequest(APP_CONFIG.ENDPOINTS.AUTH, {
                    query: { action: 'me', _ts: Date.now() }
                });
            } catch (error) {
                if (error.status === 401) return null;
                throw error;
            }
        },

        async login(credentials) {
            return httpRequest(APP_CONFIG.ENDPOINTS.AUTH, {
                method: 'POST',
                query: { action: 'login', _ts: Date.now() },
                body: credentials
            });
        },

        async register(details) {
            return httpRequest(APP_CONFIG.ENDPOINTS.AUTH, {
                method: 'POST',
                query: { action: 'register', _ts: Date.now() },
                body: details
            });
        },

        async logout() {
            return httpRequest(APP_CONFIG.ENDPOINTS.AUTH, {
                method: 'POST',
                query: { action: 'logout', _ts: Date.now() },
                body: {}
            });
        }
    },

    isMockMode() {
        return APP_CONFIG.USE_MOCK;
    },

    async resetMockData() {
        await delay(80);
        return fallbackStore.reset();
    },

    /**
     * لوحة التحكم (Dashboard)
     */
    async getDashboardSummary() {
        if (!APP_CONFIG.USE_MOCK) {
            const data = await httpRequest(APP_CONFIG.ENDPOINTS.DASHBOARD);
            return {
                stats: data.stats || {
                    devices: { total: 0, available: 0, maintenance: 0, out_of_service: 0, retired: 0 },
                    tickets: { total: 0, active: 0, pending: 0, in_progress: 0, resolved: 0, closed: 0 },
                    users: { total: 0, active: 0, technicians: 0, students: 0, admins: 0 }
                },
                recentTickets: Array.isArray(data.recentTickets) ? data.recentTickets.map(normalizers.ticket) : [],
                attentionDevices: Array.isArray(data.attentionDevices) ? data.attentionDevices.map(normalizers.device) : [],
                usersPreview: Array.isArray(data.usersPreview) ? data.usersPreview.map(normalizers.user) : []
            };
        }

        await delay();
        const { users, devices, tickets } = fallbackStore.state;
        const activeDevices = devices.filter((d) => !d.deleted_at);
        const enrichedTickets = enrichFallbackTickets(tickets, activeDevices, users)
            .sort((a, b) => b.created_at.localeCompare(a.created_at));

        return {
            stats: {
                devices: {
                    total: activeDevices.length,
                    available: activeDevices.filter((d) => d.status === 'available').length,
                    maintenance: activeDevices.filter((d) => d.status === 'maintenance').length,
                    out_of_service: activeDevices.filter((d) => d.status === 'out_of_service').length,
                    retired: activeDevices.filter((d) => d.status === 'retired').length
                },
                tickets: {
                    total: tickets.length,
                    active: tickets.filter((t) => t.status === 'Pending' || t.status === 'In Progress').length,
                    pending: tickets.filter((t) => t.status === 'Pending').length,
                    in_progress: tickets.filter((t) => t.status === 'In Progress').length,
                    resolved: tickets.filter((t) => t.status === 'Resolved').length,
                    closed: tickets.filter((t) => t.status === 'Closed').length
                },
                users: {
                    total: users.length,
                    active: users.filter((u) => Number(u.is_active) === 1).length,
                    technicians: users.filter((u) => u.role === 'technician' && Number(u.is_active) === 1).length,
                    students: users.filter((u) => u.role === 'student').length,
                    admins: users.filter((u) => u.role === 'admin').length
                }
            },
            recentTickets: enrichedTickets.slice(0, 5),
            attentionDevices: activeDevices
                .filter((d) => d.status === 'out_of_service' || d.status === 'maintenance')
                .slice(0, 5)
                .map(normalizers.device),
            usersPreview: users.slice(0, 6).map(normalizers.user)
        };
    },

    /**
     * الأجهزة والمعدات (devices)
     */
    devices: {
        async list(filters = {}) {
            if (!APP_CONFIG.USE_MOCK) {
                return fetchNormalizedList(APP_CONFIG.ENDPOINTS.DEVICES, filters, normalizers.device);
            }

            await delay();
            const q = (filters.search || '').trim().toLowerCase();
            const tickets = fallbackStore.state.tickets;
            return fallbackStore.state.devices
                .filter((d) => {
                    if (d.deleted_at) return false;
                    if (filters.status && filters.status !== 'all' && d.status !== filters.status) return false;
                    if (filters.category && filters.category !== 'all' && d.category !== filters.category) return false;
                    if (q) {
                        const hay = `${d.name} ${d.asset_tag} ${d.serial_number || ''} ${d.location} ${d.category} ${d.manufacturer || ''} ${d.model || ''}`.toLowerCase();
                        if (!hay.includes(q)) return false;
                    }
                    return true;
                })
                .sort((a, b) => b.id - a.id)
                .map((d) => normalizers.device({
                    ...d,
                    open_tickets_count: tickets.filter(
                        (t) => t.device_id === d.id && (t.status === 'Pending' || t.status === 'In Progress')
                    ).length
                }));
        },

        async create(payload) {
            if (!APP_CONFIG.USE_MOCK) {
                const data = await httpRequest(APP_CONFIG.ENDPOINTS.DEVICES, {
                    method: 'POST',
                    body: payload
                });
                return normalizers.device(data);
            }

            await delay();
            const state = clone(fallbackStore.state);
            const id = fallbackStore.nextId(state.devices);
            const assetTag = String(payload.asset_tag || '').trim() || `LAB-DEV-${String(id).padStart(3, '0')}`;
            if (state.devices.some((d) => d.asset_tag.toLowerCase() === assetTag.toLowerCase())) {
                throw new Error('رمز الأصل (Asset Tag) مستخدم بالفعل.');
            }
            const created = normalizers.device({
                id,
                asset_tag: assetTag,
                name: payload.name,
                category: payload.category,
                location: payload.location,
                manufacturer: payload.manufacturer || '',
                model: payload.model || '',
                serial_number: payload.serial_number || '',
                status: payload.status || 'available',
                created_at: nowTimestamp(),
                updated_at: nowTimestamp()
            });
            state.devices.push(created);
            fallbackStore.save(state);
            return created;
        },

        async update(id, payload) {
            const deviceId = Number(id);
            if (!APP_CONFIG.USE_MOCK) {
                const data = await httpRequest(`${APP_CONFIG.ENDPOINTS.DEVICES}?id=${deviceId}`, {
                    method: 'PUT',
                    body: { id: deviceId, ...payload }
                });
                return normalizers.device(data);
            }

            await delay();
            const state = clone(fallbackStore.state);
            const idx = state.devices.findIndex((d) => d.id === deviceId && !d.deleted_at);
            if (idx === -1) throw new Error('الجهاز المطلوب غير موجود.');
            const updated = normalizers.device({
                ...state.devices[idx],
                ...payload,
                id: deviceId,
                updated_at: nowTimestamp()
            });
            state.devices[idx] = updated;
            fallbackStore.save(state);
            return updated;
        },

        async updateStatus(id, status) {
            return this.update(id, { status });
        },

        async remove(id) {
            const deviceId = Number(id);
            if (!APP_CONFIG.USE_MOCK) {
                return httpRequest(`${APP_CONFIG.ENDPOINTS.DEVICES}?id=${deviceId}`, {
                    method: 'DELETE',
                    body: { id: deviceId }
                });
            }

            await delay();
            const state = clone(fallbackStore.state);
            const idx = state.devices.findIndex((d) => d.id === deviceId && !d.deleted_at);
            if (idx === -1) throw new Error('الجهاز غير موجود أو تم حذفه مسبقاً.');
            state.devices[idx].deleted_at = nowTimestamp();
            fallbackStore.save(state);
            return { deleted: true, id: deviceId };
        }
    },

    /**
     * تذاكر الصيانة (tickets)
     */
    tickets: {
        async list(filters = {}) {
            if (!APP_CONFIG.USE_MOCK) {
                return fetchNormalizedList(APP_CONFIG.ENDPOINTS.TICKETS, filters, normalizers.ticket);
            }

            await delay();
            const { devices, users, tickets } = fallbackStore.state;
            const q = (filters.search || '').trim().toLowerCase();
            const enriched = enrichFallbackTickets(tickets, devices, users)
                .filter((t) => {
                    if (filters.status && filters.status !== 'all' && t.status !== filters.status) return false;
                    if (filters.device_id && filters.device_id !== 'all' && Number(t.device_id) !== Number(filters.device_id)) return false;
                    if (q) {
                        const hay = `${t.id} ${t.ticket_number} ${t.issue_description} ${t.device_name} ${t.asset_tag} ${t.student_name} ${t.technician_name}`.toLowerCase();
                        if (!hay.includes(q)) return false;
                    }
                    return true;
                })
                .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
            return enriched;
        },

        async create(payload) {
            if (!APP_CONFIG.USE_MOCK) {
                const data = await httpRequest(APP_CONFIG.ENDPOINTS.TICKETS, {
                    method: 'POST',
                    body: payload
                });
                return normalizers.ticket(data);
            }

            await delay();
            const state = clone(fallbackStore.state);
            const device = state.devices.find((d) => d.id === Number(payload.device_id) && !d.deleted_at);
            if (!device) throw new Error('يرجى اختيار جهاز صالح لفتح التذكرة.');

            const now = nowTimestamp();
            const created = {
                id: fallbackStore.nextId(state.tickets),
                student_id: Number(payload.student_id),
                device_id: Number(payload.device_id),
                assigned_technician_id: payload.assigned_technician_id ? Number(payload.assigned_technician_id) : null,
                issue_description: payload.issue_description,
                status: 'Pending',
                created_at: now,
                updated_at: now,
                resolved_at: null
            };
            state.tickets.push(created);

            if (payload.set_device_status && ['maintenance', 'out_of_service'].includes(payload.set_device_status)) {
                device.status = payload.set_device_status;
            }
            fallbackStore.save(state);
            return enrichFallbackTickets([created], state.devices, state.users)[0];
        },

        async updateStatus(id, payload) {
            const ticketId = Number(id);
            if (!APP_CONFIG.USE_MOCK) {
                const data = await httpRequest(`${APP_CONFIG.ENDPOINTS.TICKETS}?id=${ticketId}`, {
                    method: 'PUT',
                    body: { id: ticketId, ...payload }
                });
                return normalizers.ticket(data);
            }

            await delay();
            const state = clone(fallbackStore.state);
            const idx = state.tickets.findIndex((t) => t.id === ticketId);
            if (idx === -1) throw new Error('التذكرة المطلوبة غير موجودة.');

            const nextStatus = payload.status ?? state.tickets[idx].status;
            const isDone = nextStatus === 'Resolved' || nextStatus === 'Closed';
            const now = nowTimestamp();
            state.tickets[idx] = {
                ...state.tickets[idx],
                status: nextStatus,
                assigned_technician_id: payload.assigned_technician_id !== undefined
                    ? (payload.assigned_technician_id ? Number(payload.assigned_technician_id) : null)
                    : state.tickets[idx].assigned_technician_id,
                issue_description: payload.issue_description ?? state.tickets[idx].issue_description,
                updated_at: now,
                resolved_at: isDone ? (state.tickets[idx].resolved_at || now) : null
            };

            if (payload.mark_device_available && isDone) {
                const dev = state.devices.find((d) => d.id === state.tickets[idx].device_id && !d.deleted_at);
                if (dev && dev.status !== 'retired') {
                    dev.status = 'available';
                }
            }
            fallbackStore.save(state);
            return enrichFallbackTickets([state.tickets[idx]], state.devices, state.users)[0];
        }
    },

    /**
     * المستخدمون (users)
     */
    users: {
        async list(filters = {}) {
            if (!APP_CONFIG.USE_MOCK) {
                return fetchNormalizedList(APP_CONFIG.ENDPOINTS.USERS, filters, normalizers.user);
            }

            await delay();
            const q = (filters.search || '').trim().toLowerCase();
            return fallbackStore.state.users
                .map(normalizers.user)
                .filter((u) => {
                    if (filters.role && filters.role !== 'all' && u.role !== filters.role) return false;
                    if (filters.status && filters.status !== 'all' && u.status !== filters.status) return false;
                    if (q) {
                        const hay = `${u.full_name} ${u.email}`.toLowerCase();
                        if (!hay.includes(q)) return false;
                    }
                    return true;
                })
                .sort((a, b) => a.id - b.id);
        },

        async create(payload) {
            if (!APP_CONFIG.USE_MOCK) {
                const data = await httpRequest(APP_CONFIG.ENDPOINTS.USERS, {
                    method: 'POST',
                    body: payload
                });
                return normalizers.user(data);
            }

            await delay();
            const state = clone(fallbackStore.state);
            const email = String(payload.email || '').trim().toLowerCase();
            if (state.users.some((u) => u.email.toLowerCase() === email)) {
                throw new Error('البريد الإلكتروني مستخدم بالفعل لحساب آخر.');
            }
            const created = normalizers.user({
                id: fallbackStore.nextId(state.users),
                full_name: payload.full_name,
                email,
                role: payload.role || 'student',
                is_active: payload.is_active !== undefined ? Number(payload.is_active) : 1,
                created_at: nowTimestamp(),
                updated_at: nowTimestamp()
            });
            state.users.push(created);
            fallbackStore.save(state);
            return created;
        },

        async update(id, payload) {
            const userId = Number(id);
            if (!APP_CONFIG.USE_MOCK) {
                const data = await httpRequest(`${APP_CONFIG.ENDPOINTS.USERS}?id=${userId}`, {
                    method: 'PUT',
                    body: { id: userId, ...payload }
                });
                return normalizers.user(data);
            }

            await delay();
            const state = clone(fallbackStore.state);
            const idx = state.users.findIndex((u) => u.id === userId);
            if (idx === -1) throw new Error('المستخدم المطلوب غير موجود.');
            const safePayload = { ...payload };
            delete safePayload.password;
            delete safePayload.password_confirm;
            const updated = normalizers.user({
                ...state.users[idx],
                ...safePayload,
                id: userId,
                updated_at: nowTimestamp()
            });
            state.users[idx] = updated;
            fallbackStore.save(state);
            return updated;
        },

        async remove(id) {
            const userId = Number(id);
            if (!APP_CONFIG.USE_MOCK) {
                return httpRequest(`${APP_CONFIG.ENDPOINTS.USERS}?id=${userId}`, {
                    method: 'DELETE',
                    body: { id: userId }
                });
            }

            await delay();
            const state = clone(fallbackStore.state);
            const idx = state.users.findIndex((u) => u.id === userId);
            if (idx === -1) throw new Error('المستخدم المطلوب غير موجود.');
            state.users.splice(idx, 1);
            fallbackStore.save(state);
            return { deleted: true, id: userId };
        }
    }
};
