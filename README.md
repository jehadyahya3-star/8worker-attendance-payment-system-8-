# دليل تحويل «نظام إدارة العمال والحضور» إلى تطبيق (أندرويد APK + آيفون)

النظام يبدأ **فارغاً تماماً** من البيانات، ومجهّز بكل ما يلزم لتحويله إلى تطبيق هاتف يعمل **بدون إنترنت**:
- `public/manifest.webmanifest` — بيانات التطبيق والاسم والأيقونات واتجاه الشاشة.
- `public/sw.js` — Service Worker لتخزين الملفات والعمل بدون إنترنت.
- `public/icon-192.png` (192×192) و `public/icon-512.png` (512×512) و `public/apple-touch-icon.png` (180×180).
- `capacitor.config.ts` — إعدادات تغليف التطبيق لنظام أندرويد (معرّف الحزمة: `com.payroll.attendance`).
- `.github/workflows/build-apk.yml` — بناء سحابي تلقائي لملف APK مجاناً عبر GitHub Actions.

---

## الطريقة 1 (الأسرع — خلال 10 ثوانٍ بدون برامج): التثبيت المباشر (PWA)
### على أندرويد (Chrome):
1. افتح رابط التطبيق في متصفح **Google Chrome**.
2. اضغط على زر **«تثبيت الآن»** الظاهر داخل التطبيق، أو افتح قائمة النقاط الثلاث **⋮** في الأعلى.
3. اختر **«تثبيت التطبيق»** أو **«إضافة إلى الشاشة الرئيسية»**.
4. ستظهر أيقونة «الحضور والعمال» بين تطبيقاتك بملء الشاشة وتعمل **بدون إنترنت**.

### على آيفون / آيباد (Safari):
1. افتح رابط التطبيق في متصفح **Safari**.
2. اضغط زر **المشاركة (⬆️)**.
3. اختر **«إضافة إلى الشاشة الرئيسية» (Add to Home Screen)** ثم **«إضافة»**.

---

## الطريقة 2 (ملف APK بدون برامج برمجة): PWABuilder
1. إذا كان لديك رابط HTTPS مباشر للتطبيق انسخه. وإذا كان لديك مجلد `dist/` فقط، اسحبه وأفلته على [Netlify Drop](https://app.netlify.com/drop) مجاناً لتحصل على رابط HTTPS.
2. ادخل إلى [PWABuilder.com](https://www.pwabuilder.com) والصق الرابط ثم اضغط **Start**.
3. اضغط **Package For Stores** ← اختر **Android** ← اضغط **Generate Package** ← **Download Package**.
4. فك ضغط الملف المُحمَّل وستجد ملف `.apk` جاهزاً للتثبيت والمشاركة عبر واتساب.

---

## الطريقة 3 (ملف APK مدمج مجاني بدون كمبيوتر قوي): GitHub Actions
تُنتج ملف APK يعمل **100% بدون رابط إنترنت**.
1. أنشئ مستودعاً جديداً على [GitHub](https://github.com) وارفع جميع ملفات المشروع إليه.
2. افتح تبويب **Actions** داخل المستودع؛ سيبدأ البناء تلقائياً (أو اختر **Build Android APK** ← **Run workflow**).
3. بعد 3 إلى 5 دقائق (ظهور علامة ✅)، افتح نتيجة التشغيل وانزل إلى قسم **Artifacts**.
4. حمّل `attendance-app-apk` وفك ضغطه لتحصل على `app-debug.apk`.

---

## الطريقة 4 (ملف APK مباشرة من الكمبيوتر): Capacitor + Android Studio
**المتطلبات (مرة واحدة فقط):** Node.js إصدار 20 أو أحدث + Android Studio (يتضمن Java 21 وAndroid SDK).

```bash
npm install
npm run build
npx cap add android
npx cap sync android
```

*(اختياري) لتوليد أيقونة التطبيق وشاشة البداية للأندرويد:*
```bash
mkdir -p assets
cp public/icon-512.png assets/icon-only.png
cp public/icon-512.png assets/icon-foreground.png
cp public/icon-512.png assets/splash.png
npx @capacitor/assets generate --android --iconBackgroundColor '#1c2b1e'
```

ثم افتح المشروع داخل Android Studio:
```bash
npx cap open android
```
داخل Android Studio اختر من القائمة العلوية:
`Build → Build Bundle(s) / APK(s) → Build APK(s)`

ستجد ملف الـ APK في المسار:
`android/app/build/outputs/apk/debug/app-debug.apk`

---

## تثبيت ملف APK على الهاتف وحفظ البيانات
- عند فتح ملف `.apk` على هاتف أندرويد، إذا ظهرت رسالة أمان، فعّل **«السماح من هذا المصدر»** ثم اضغط **«تثبيت»**.
- البيانات تُحفظ محلياً على جهازك داخل التطبيق. لنقل بياناتك بين المتصفح والتطبيق أو بين هاتفين، استخدم زر **«تصدير»** لحفظ ملف JSON ثم **«استيراد»** في النسخة الأخرى.
