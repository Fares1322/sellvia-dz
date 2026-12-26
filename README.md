# Sellvia DZ: صفحات هبوط بالدفع عند الاستلام

## الملفات
index.html، styles.css، firebase-config.js، core.js (تهيئة وأدوات)، app.js (الموجّه)، auth.js، dashboard.js، page-builder.js، public-page.js، orders.js، firestore.rules

## إعداد Firebase
1. من console.firebase.google.com أنشئ مشروعًا، ثم أضف تطبيق Web وانسخ الإعدادات إلى firebase-config.js.
2. Authentication > Sign-in method: فعّل Email/Password.
3. Authentication > Settings > Authorized domains: أضف USERNAME.github.io
4. Firestore Database > Create database (وضع Production).
5. تبويب Rules: الصق محتوى firestore.rules ثم Publish.

## النشر على GitHub Pages
1. أنشئ مستودعًا جديدًا.
2. فك الضغط وارفع كل الملفات إلى جذر المستودع (Add file > Upload files).
3. Settings > Pages > Deploy from a branch > main > / (root) > Save.
4. افتح https://USERNAME.github.io/REPO/

للتجربة محليًا: `python3 -m http.server` ثم افتح http://localhost:8000 (لا يعمل بفتح الملف مباشرة).

## اختبارات القبول
- [ ] إنشاء حساب ثم الدخول قبل التفعيل: يُرفض. بعد التفعيل: يدخل.
- [ ] إنشاء صفحة، معاينة، حفظ، نشر، فتح الرابط في نافذة خاصة.
- [ ] تكرار اسم رابط مستخدم: يُرفض.
- [ ] إرسال طلب كزائر: يظهر في الطلبات، وتغيير حالته يُحفظ.
- [ ] إلغاء النشر: الزائر يرى "غير متاحة".
- [ ] حساب ثانٍ يفتح #/edit/ID أو #/orders/ID للأول: لا يرى شيئًا ولا يستطيع التعديل.
- [ ] في Rules Playground: قراءة orders بدون تسجيل، أو إنشاء طلب بـ status غير new: تُرفض.

## قرارات تقنية
- بريد + كلمة مرور بدل OTP: أبسط ولا تكلفة رسائل SMS.
- روابط صور خارجية بدل Storage: لأنه يتطلب خطة Blaze.

## ملاحظات أمان
- مفاتيح الويب ليست سرية، والحماية في القواعد. قيّد المفتاح بنطاقك من Google Cloud Console.
- أي زائر يستطيع إرسال طلبات، والحقل المخفي لا يوقف المهاجم الجاد. فعّل App Check (reCAPTCHA) قبل الإعلانات.
- المخزون لا ينقص تلقائيًا (يحتاج خادمًا): عدّله يدويًا.
- السعر يُقرأ من صفحتك، فأكّده هاتفيًا مع الزبون.
- لا تشارك بيانات الزبائن، واحذف القديمة من Console.
