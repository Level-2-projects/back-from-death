# دليل البنية والربط المتكامل (Database / Backend / Frontend)

تم تنظيم المشروع بالكامل داخل `C:\laragon\www\My.project` إلى 3 مجلدات رئيسية واضحة ليسهل على كل فرد في الفريق المذاكرة والتعديل في الجزء الخاص به فقط:

## تقسيم المشروع
1. **قاعدة البيانات (`database/`)**:
   - `database/database.sql`: مخطط الجداول الثلاثة (`users`, `devices`, `tickets`) في قاعدة البيانات `lab_equipment_management`.
   - `database/db.php`: يحتوي على `final class Database` والدالة `Database::connect(): PDO`.
2. **الباك إند (`backend/`)**:
   - `backend/bootstrap.php`: تحميل `database/db.php` والمساعدات والكلاسات وتجهيز اتصال PDO.
   - `backend/helpers/Response.php` و`backend/helpers/Validator.php`: تنسيق استجابات JSON وفحص المدخلات.
   - `backend/classes/User.php`, `Device.php`, `Ticket.php`: استعلامات PDO Prepared Statements للجداول الثلاثة.
   - `backend/api/dashboard.php`, `devices.php`, `tickets.php`, `users.php`, `auth.php`: نقاط النهاية الفعلية.
3. **الفرونت إند (`frontend/`)**:
   - `frontend/index.html`, `frontend/assets/css/styles.css`, `frontend/assets/js/config.js` (`API_BASE_URL: '../backend/api'`), `apiClient.js`, `app.js`, `ui.js`, `views/*.js`.
   - `index.php` في جذر المشروع يوجّه `http://localhost/My.project/` مباشرةً إلى `frontend/index.html`.
