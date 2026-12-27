# التحديث (بالترتيب)
1. احتفظ بنسخة من V10.
2. Firebase Console > Firestore > Rules: الصق FIREBASE-RULES.txt ثم Publish. يمكنك تجربتها في Rules Playground.
3. AppMint / GitHub: ارفع كل ملفات المجلد. التشغيل من index.html، وملفات JS المنفصلة مصدر للقراءة فقط (تعديلها وحدها لا يغيّر التطبيق).
4. Cloudflare > sellvia-notify > Edit code: الصق worker.js (هو ملف WORKER المطلوب) ثم Deploy. الأسرار تبقى.
5. اختياري لإعادة المحاولة: Worker > Settings > Triggers > Cron: */5 * * * *
6. كل تاجر: الإعدادات > ربط تيليغرام (إن لم يكن قد ربط).
7. Firebase > Authentication > Templates > Password reset: راجع نص الرسالة.

## AppMint
يجب أن يفتح التطبيق الرابط https://fares1322.github.io/sellvia-dz/ . إن شغّل الملفات محليًا (file://) فستتعطل الإشعارات وربط تيليغرام وروابط الصفحات.

## App Check (اختياري)
أنشئ مفتاح reCAPTCHA v3، وسجّله في Firebase > App Check، وضعه في سطر RECAPTCHA_SITE_KEY داخل index.html. فعّل Enforce على Firestore فقط، وبعد متابعة المؤشرات أيامًا.
