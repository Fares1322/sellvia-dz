// ضع هنا إعدادات مشروعك من Firebase Console (مفاتيح الويب عامة، والحماية في القواعد)
export const firebaseConfig = {
  apiKey: "AIzaSyBxS8ZOCkUBDa__59NKmKzUFjyMZn1PH6k",
  authDomain: "sellvia-dz.firebaseapp.com",
  projectId: "sellvia-dz",
  storageBucket: "sellvia-dz.firebasestorage.app",
  messagingSenderId: "173212797119",
  appId: "1:173212797119:web:f9170b54354af1683d5e0a"
};
// false = قائمة 58 ولاية (المعتمدة لدى شركات التوصيل)، true = إضافة الولايات الجديدة (69)
export const USE_69_WILAYAS = false;
// App Check: ضع مفتاح الموقع من reCAPTCHA v3 لتفعيله (اتركه فارغًا لتعطيله)
export const RECAPTCHA_SITE_KEY = "";
