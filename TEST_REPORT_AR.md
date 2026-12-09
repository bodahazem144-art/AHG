# تقرير الاختبارات — AHG VOICE CONTROL

## 1. الاختبارات المنفذة فعلياً في بيئة التشغيل الحالية (Node.js + Headless Chromium)
- **اختبارات وحدة محرك فهم الأوامر (`src/engine/nluEngine.test.ts`):**
  - تطبيع النص العربي وإزالة التشكيل وتوحيد الهمزات: **ناجح**
  - فهم العربية الفصحى واللهجة المصرية والإنجليزية: **ناجح**
  - تحليل وتنفيذ الأوامر المتتابعة ("افتح الكاميرا وشغل المصباح وارفع الصوت"): **ناجح**
  - بوابة تأكيد المكالمات وإلغاء العملية عند الرفض ("لا"): **ناجح**
  - منع التنفيذ عند سحب الصلاحية وتسجيل الحدث في السجل الأمني: **ناجح**
  - السياق المؤقت عبر جولتين متتاليتين دون افتراض غير مؤكد: **ناجح**
  - رفض الأوامر غير المفهومة وتنفيذ الأوامر المخصصة ("وضع الليل"): **ناجح**

## 2. اختبارات Android Native المرفقة في المشروع (تتطلب Android Studio / جهاز Android للتشغيل)
- `app/src/test/java/com/ahg/voicecontrol/CommandParserTest.kt` (Unit Tests)
- `app/src/test/java/com/ahg/voicecontrol/SecurityGuardTest.kt` (Security Unit Tests)
- `app/src/androidTest/java/com/ahg/voicecontrol/VoiceAssistantUiTest.kt` (Compose UI Tests)

> **توضيح الأمانة التقنية:** لم يتم تشغيل اختبارات Instrumentation أو قياس استهلاك البطارية على هاتف Android حقيقي داخل هذه البيئة لعدم توفر Android SDK أو محاكي/هاتف فعلي.
