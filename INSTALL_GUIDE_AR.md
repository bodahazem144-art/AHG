# دليل تثبيت وبناء تطبيق AHG VOICE CONTROL

## المتطلبات
1. **Android Studio** (إصدار Ladybug أو أحدث) مع Android SDK 35 وJDK 17.
2. هاتف Android يعمل بإصدار Android 8.0 (API 26) أو أحدث (يُفضل Android 13+ لدعم On-Device Speech Recognition الكامل).

## خطوات البناء والتشغيل
1. افتح مجلد المشروع في **Android Studio** (`File > Open`).
2. انتظر مزامنة Gradle وتحميل الاعتماديات.
3. وصّل هاتف Android عبر كابل USB مع تفعيل خيار **USB Debugging**، أو استخدم محاكي Android يدعم الميكروفون.
4. اضغط **Run (`app`)** أو نفّذ من الطرفية لبناء ملف APK:
   ```bash
   ./gradlew assembleDebug
   ```
   سيتم إنشاء ملف APK في المسار:
   `app/build/outputs/apk/debug/app-debug.apk`

## تفعيل التعرف الصوتي باللغة العربية دون إنترنت
1. على الهاتف، انتقل إلى: **الإعدادات > النظام > اللغات والإدخال > التعرف على الكلام (Speech Recognition)** أو إعدادات Google Voice Typing.
2. اختر **التعرف على الكلام بلا اتصال بالإنترنت (Offline speech recognition)**.
3. قم بتنزيل حزمة **العربية (مصر)** أو **العربية (المملكة العربية السعودية)** و**English (US)**.
4. بعد التنزيل، يمكنك تفعيل **وضع الطيران** واختبار الأوامر المحلية داخل التطبيق.

> **ملاحظة بيئة البناء السحابية:** بيئة المعاينة الحالية تعمل على Node.js/Web ولا تضم Android SDK أو Gradle، لذا لم يتم توليد ملف APK ثنائي هنا، بينما تم تسليم كامل ملفات Gradle وKotlin وXML جاهزة للبناء الفوري في Android Studio.
