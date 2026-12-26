# Sellvia DZ — الإصدار 6: إشعارات تيليغرام
1. تيليغرام > @BotFather > /newbot (بوت جديد خاص بالمتجر).
2. Cloudflare > Workers & Pages > Create Worker باسم sellvia-notify، ثم Edit code والصق worker.js ثم Deploy.
3. Firebase > Project settings > Service accounts > Generate new private key (ملف JSON).
4. Worker > Settings > Variables and Secrets، أضف بنوع Secret:
   - BOT_TOKEN : توكن البوت
   - FIREBASE_SERVICE_ACCOUNT : محتوى ملف JSON كاملًا
   - WEBHOOK_SECRET : كلمة طويلة من اختيارك (حروف وأرقام فقط)
5. افتح مرة واحدة: https://رابط-الـWorker/setup?key=WEBHOOK_SECRET
6. ضع رابط الـWorker في config.json، وارفع index.html و config.json إلى GitHub. لا ترفع ملف مفتاح Firebase أبدًا.
7. أرسل /start للبوت، وانسخ Chat ID إلى: لوحة التحكم > الإعدادات.
8. أرسل طلبًا تجريبيًا.

تحذير: ملف المفتاح يعطي تحكمًا كاملًا بقاعدة البيانات. احذفه من هاتفك بعد وضعه في Cloudflare.
