import * as F from "./core.js";
const { app, auth, db, toast } = F;
export function authPage(isRegister) {
  app.innerHTML = `<h1>${isRegister ? "إنشاء حساب" : "تسجيل الدخول"}</h1>
  <form class="box">
    ${isRegister ? '<label>الاسم<input name="name" required maxlength="60"></label>' : ""}
    <label>البريد الإلكتروني<input name="email" type="email" required></label>
    <label>كلمة المرور<input name="password" type="password" minlength="8" required></label>
    <p class="mt-3"><button class="btn">${isRegister ? "إنشاء الحساب" : "دخول"}</button></p>
  </form>
  ${isRegister ? '<a href="#/login">لديك حساب؟ ادخل</a>' : '<button type="button" class="btn alt" id="reset">نسيت كلمة المرور؟</button> <a href="#/register">حساب جديد</a>'}`;
  F.onSubmit(app.querySelector("form"), async d => {
    if (isRegister) {
      const { user } = await F.createUserWithEmailAndPassword(auth, d.email, d.password);
      await F.updateProfile(user, { displayName: d.name });
      await F.sendEmailVerification(user);
      await F.signOut(auth);
      toast("أرسلنا رابط التفعيل إلى بريدك. فعّله ثم سجّل الدخول"); location.hash = "#/login";
      return;
    }
    const { user } = await F.signInWithEmailAndPassword(auth, d.email, d.password);
    if (!user.emailVerified) {
      await F.sendEmailVerification(user).catch(() => {});
      await F.signOut(auth);
      return toast("حسابك غير مفعّل. افتح رابط التفعيل في بريدك (أو في الرسائل المزعجة)", false);
    }
    await user.getIdToken(true);
    const ref = F.doc(db, "users", user.uid);
    if (!(await F.getDoc(ref)).exists())
      await F.setDoc(ref, { email: user.email, phone: "", displayName: user.displayName || "", verified: true, createdAt: F.serverTimestamp() });
    location.hash = "#/dashboard";
  });
  const r = app.querySelector("#reset");
  if (r) r.onclick = async () => {
    const email = app.querySelector('[name="email"]').value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast("اكتب بريدك الإلكتروني في الخانة أولًا", false);
    try { await F.sendPasswordResetEmail(auth, email); toast("إن كان الحساب موجودًا فستصلك رسالة لإعادة تعيين كلمة المرور. افحص البريد المزعج أيضًا"); }
    catch (e) { toast(F.errorText(e), false); }
  };
}
