import { apiClient } from './apiClient.js?v=20261219-auth';

const escapeAttribute = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[character]));

export function renderAuthScreen(root, { onAuthenticated, initialError = '' } = {}) {
    let mode = 'login';
    let firstMessage = initialError;

    const paint = () => {
        const isRegister = mode === 'register';
        root.innerHTML = `
            <main class="auth-card" aria-labelledby="auth-heading">
                <div class="auth-brand">
                    <div class="brand-logo" aria-hidden="true">L</div>
                    <div>
                        <p class="auth-brand-title">مختبر الصيانة</p>
                        <p class="auth-brand-subtitle">إدارة معدات المختبر وتذاكر الصيانة</p>
                    </div>
                </div>
                <h1 id="auth-heading" class="auth-heading">${isRegister ? 'إنشاء حساب جديد' : 'تسجيل الدخول'}</h1>
                <p class="auth-description">${isRegister ? 'أنشئ حساباً للبدء باستخدام النظام.' : 'سجّل الدخول لمتابعة الأجهزة وتذاكر الصيانة.'}</p>
                <div class="auth-tabs" role="tablist" aria-label="اختيار طريقة الدخول">
                    <button type="button" class="auth-tab" role="tab" data-auth-mode="login" aria-selected="${!isRegister}">تسجيل الدخول</button>
                    <button type="button" class="auth-tab" role="tab" data-auth-mode="register" aria-selected="${isRegister}">إنشاء حساب جديد</button>
                </div>
                <div id="auth-message" class="auth-message${firstMessage ? '' : ' hidden'}" role="alert" aria-live="assertive">${escapeAttribute(firstMessage)}</div>
                <form id="auth-form" class="auth-form" novalidate>
                    ${isRegister ? `
                        <div class="form-group">
                            <label for="auth-name">الاسم الكامل</label>
                            <input id="auth-name" class="form-control" name="full_name" type="text" autocomplete="name" minlength="2" maxlength="150" required>
                        </div>
                    ` : ''}
                    <div class="form-group">
                        <label for="auth-email">البريد الإلكتروني</label>
                        <input id="auth-email" class="form-control" name="email" type="email" autocomplete="email" maxlength="254" required>
                    </div>
                    <div class="form-group">
                        <label for="auth-password">كلمة المرور</label>
                        <input id="auth-password" class="form-control" name="password" type="password" autocomplete="${isRegister ? 'new-password' : 'current-password'}" minlength="${isRegister ? '8' : '1'}" required>
                    </div>
                    ${isRegister ? `
                        <div class="form-group">
                            <label for="auth-confirm-password">تأكيد كلمة المرور</label>
                            <input id="auth-confirm-password" class="form-control" name="confirm_password" type="password" autocomplete="new-password" minlength="8" required>
                        </div>
                    ` : ''}
                    <button type="submit" class="btn btn-primary auth-submit">${isRegister ? 'إنشاء الحساب' : 'دخول'}</button>
                </form>
                <p class="auth-footnote">ستُحفظ جلسة الدخول بأمان على هذا المتصفح.</p>
            </main>
        `;

        const message = root.querySelector('#auth-message');
        const showMessage = (text) => {
            message.textContent = text;
            message.classList.remove('hidden');
        };

        root.querySelectorAll('[data-auth-mode]').forEach((button) => {
            button.addEventListener('click', () => {
                mode = button.dataset.authMode;
                firstMessage = '';
                paint();
            });
        });

        root.querySelector('#auth-form').addEventListener('submit', async (event) => {
            event.preventDefault();
            message.classList.add('hidden');
            const form = event.currentTarget;
            if (!form.reportValidity()) return;

            const formData = new FormData(form);
            const email = String(formData.get('email') || '').trim();
            const password = String(formData.get('password') || '');
            const submitButton = form.querySelector('[type="submit"]');
            submitButton.disabled = true;
            submitButton.textContent = isRegister ? 'جارٍ إنشاء الحساب...' : 'جارٍ تسجيل الدخول...';

            try {
                let result;
                if (isRegister) {
                    const fullName = String(formData.get('full_name') || '').trim();
                    const confirmPassword = String(formData.get('confirm_password') || '');
                    if (password !== confirmPassword) {
                        throw new Error('كلمتا المرور غير متطابقتين.');
                    }
                    result = await apiClient.auth.register({ full_name: fullName, email, password });
                } else {
                    result = await apiClient.auth.login({ email, password });
                }
                await onAuthenticated?.(result.user);
            } catch (error) {
                showMessage(error instanceof Error ? error.message : 'تعذر إكمال الطلب. حاول مرة أخرى.');
                submitButton.disabled = false;
                submitButton.textContent = isRegister ? 'إنشاء الحساب' : 'دخول';
            }
        });

        firstMessage = '';
    };

    root.classList.remove('hidden');
    paint();
}
