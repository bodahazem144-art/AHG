package com.ahg.voicecontrol.actions

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.media.AudioManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Environment
import android.os.StatFs
import android.os.SystemClock
import android.provider.ContactsContract
import android.provider.MediaStore
import android.view.KeyEvent
import androidx.core.content.ContextCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class CallsMessagesMediaController(private val context: Context) {

    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

    fun findContactPhone(nameQuery: String): Pair<String, String>? {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            return null
        }
        val uri = ContactsContract.CommonDataKinds.Phone.CONTENT_URI
        val projection = arrayOf(
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER
        )
        context.contentResolver.query(
            uri,
            projection,
            "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} LIKE ?",
            arrayOf("%$nameQuery%"),
            null
        )?.use { cursor ->
            if (cursor.moveToFirst()) {
                val name = cursor.getString(0)
                val number = cursor.getString(1)
                return name to number
            }
        }
        return null
    }

    fun initiateConfirmedCall(targetName: String?): String {
        if (targetName.isNullOrBlank()) {
            context.startActivity(Intent(Intent.ACTION_DIAL).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return "تم فتح واجهة الاتصال."
        }
        val contact = findContactPhone(targetName)
            ?: return "لم يتم العثور على جهة اتصال باسم $targetName."

        val hasDirectCall = ContextCompat.checkSelfPermission(context, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED
        val action = if (hasDirectCall) Intent.ACTION_CALL else Intent.ACTION_DIAL
        val intent = Intent(action, Uri.parse("tel:${contact.second}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        return if (hasDirectCall) "جاري الاتصال بـ ${contact.first}." else "تم تجهيز الاتصال بـ ${contact.first} في شاشة الهاتف."
    }

    fun openSmsComposer(targetName: String?, body: String?): String {
        val number = if (!targetName.isNullOrBlank()) findContactPhone(targetName)?.second.orEmpty() else ""
        val intent = Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$number")).apply {
            putExtra("sms_body", body.orEmpty())
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        return "تم تجهيز الرسالة في تطبيق الرسائل لمراجعتها قبل الإرسال."
    }

    fun dispatchMediaKey(keyCode: Int, responseAr: String): String {
        val now = SystemClock.uptimeMillis()
        audioManager.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_DOWN, keyCode, 0))
        audioManager.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_UP, keyCode, 0))
        return responseAr
    }

    fun openCamera(capture: Boolean): String {
        val action = if (capture) MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA else MediaStore.ACTION_IMAGE_CAPTURE
        val intent = Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        return if (capture) "تم فتح الكاميرا لالتقاط صورة." else "تم فتح الكاميرا."
    }

    fun queryBatteryStatus(): String {
        val statusIntent = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = statusIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = statusIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val pct = if (level >= 0 && scale > 0) (level * 100) / scale else 0
        val status = statusIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL
        return "نسبة البطارية $pct% (${if (charging) "قيد الشحن" else "غير متصل بالشاحن"})."
    }

    fun queryStorageInfo(): String {
        val stat = StatFs(Environment.getDataDirectory().path)
        val availableGb = (stat.availableBytes / (1024.0 * 1024.0 * 1024.0))
        val totalGb = (stat.totalBytes / (1024.0 * 1024.0 * 1024.0))
        return String.format(Locale("ar"), "المساحة المتاحة %.1f جيجابايت من أصل %.1f جيجابايت.", availableGb, totalGb)
    }

    fun queryTime(dateOnly: Boolean): String {
        val pattern = if (dateOnly) "EEEE d MMMM yyyy" else "hh:mm a"
        val formatted = SimpleDateFormat(pattern, Locale("ar", "EG")).format(Date())
        return if (dateOnly) "تاريخ اليوم: $formatted." else "الساعة الآن $formatted."
    }
}
