package com.ahg.voicecontrol.permissions

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.ContextCompat

data class PermissionDescriptor(
    val permission: String,
    val titleAr: String,
    val rationaleAr: String,
    val isGranted: Boolean
)

class PermissionManager(private val context: Context) {

    fun isGranted(permission: String): Boolean {
        return when (permission) {
            Manifest.permission.WRITE_SETTINGS -> Settings.System.canWrite(context)
            Manifest.permission.SYSTEM_ALERT_WINDOW -> Settings.canDrawOverlays(context)
            Manifest.permission.ACCESS_NOTIFICATION_POLICY -> {
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                nm.isNotificationPolicyAccessGranted
            }
            else -> ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED
        }
    }

    fun getAllDescriptors(): List<PermissionDescriptor> {
        val items = mutableListOf(
            PermissionDescriptor(
                Manifest.permission.RECORD_AUDIO,
                "الميكروفون",
                "مطلوب لالتقاط أوامرك الصوتية ومعالجتها محلياً دون إرسالها لأي خادم.",
                isGranted(Manifest.permission.RECORD_AUDIO)
            ),
            PermissionDescriptor(
                Manifest.permission.SYSTEM_ALERT_WINDOW,
                "الظهور فوق التطبيقات الأخرى",
                "يسمح لخدمة الصوت الخلفية بفتح التطبيقات (مثل الكاميرا وواتساب) أثناء استخدام تطبيق آخر وفق قيود Android 10+.",
                isGranted(Manifest.permission.SYSTEM_ALERT_WINDOW)
            ),
            PermissionDescriptor(
                Manifest.permission.READ_CONTACTS,
                "جهات الاتصال",
                "يُطلب فقط عند البحث عن اسم جهة اتصال لإجراء مكالمة أو تجهيز رسالة.",
                isGranted(Manifest.permission.READ_CONTACTS)
            ),
            PermissionDescriptor(
                Manifest.permission.CAMERA,
                "الكاميرا والمصباح",
                "مطلوب لتشغيل المصباح الخلفي أو التقاط الصور مباشرة عبر CameraX.",
                isGranted(Manifest.permission.CAMERA)
            ),
            PermissionDescriptor(
                Manifest.permission.CALL_PHONE,
                "الاتصال المباشر",
                "اختياري؛ البديل الآمن يفتح شاشة الاتصال ACTION_DIAL لتضغط اتصال بنفسك.",
                isGranted(Manifest.permission.CALL_PHONE)
            ),
            PermissionDescriptor(
                Manifest.permission.WRITE_SETTINGS,
                "تعديل سطوع الشاشة",
                "مطلوب لتعديل مستوى السطوع ومهلة الشاشة عبر واجهة Settings.System الرسمية.",
                isGranted(Manifest.permission.WRITE_SETTINGS)
            ),
            PermissionDescriptor(
                Manifest.permission.ACCESS_NOTIFICATION_POLICY,
                "وضع عدم الإزعاج",
                "مطلوب لتفعيل أو إيقاف وضع عدم الإزعاج وكتم صوت الإشعارات.",
                isGranted(Manifest.permission.ACCESS_NOTIFICATION_POLICY)
            )
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            items.add(
                PermissionDescriptor(
                    Manifest.permission.POST_NOTIFICATIONS,
                    "الإشعارات",
                    "مطلوب لعرض إشعار دائم واضح عند تشغيل الميكروفون في وضع الاستماع المستمر.",
                    isGranted(Manifest.permission.POST_NOTIFICATIONS)
                )
            )
        }
        return items
    }

    fun openWriteSettingsScreen() {
        val intent = Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS).apply {
            data = Uri.parse("package:${context.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    fun openOverlayPermissionScreen() {
        val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION).apply {
            data = Uri.parse("package:${context.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    fun openDndPolicySettingsScreen() {
        val intent = Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }
}
