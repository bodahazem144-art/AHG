package com.ahg.voicecontrol.actions

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.Settings

class ConnectivityAppsController(private val context: Context) {

    fun openSettingsIntent(action: String, labelAr: String, fromBackground: Boolean = false): ActionExecutionResult {
        val intent = Intent(action)
        val primary = SafeIntentLauncher.launch(
            context = context,
            intent = intent,
            successMessageAr = "تم فتح $labelAr.",
            missingTargetMessageAr = "الشاشة المطلوبة ($labelAr) غير مدعومة على هذا الجهاز.",
            traceLabel = "Intent($action)",
            fromBackgroundService = fromBackground
        )
        if (primary.success || primary.fallbackUsed) return primary

        return SafeIntentLauncher.launch(
            context = context,
            intent = Intent(Settings.ACTION_SETTINGS),
            successMessageAr = "تم فتح الإعدادات العامة كبديل.",
            missingTargetMessageAr = "تعذر فتح إعدادات النظام.",
            traceLabel = "Fallback Intent(Settings.ACTION_SETTINGS)",
            fromBackgroundService = fromBackground
        )
    }

    fun openGallery(fromBackground: Boolean = false): ActionExecutionResult {
        val viewImages = Intent(Intent.ACTION_VIEW, MediaStore.Images.Media.EXTERNAL_CONTENT_URI)
        val res = SafeIntentLauncher.launch(
            context = context,
            intent = viewImages,
            successMessageAr = "تم فتح المعرض.",
            missingTargetMessageAr = "لا يوجد تطبيق معرض صور مثبت.",
            traceLabel = "Intent(ACTION_VIEW, EXTERNAL_CONTENT_URI)",
            fromBackgroundService = fromBackground
        )
        if (res.success || res.fallbackUsed) return res

        val selector = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_GALLERY)
        return SafeIntentLauncher.launch(
            context = context,
            intent = selector,
            successMessageAr = "تم فتح تطبيق الصور.",
            missingTargetMessageAr = "لم يتم العثور على تطبيق معرض مثبت على الهاتف.",
            traceLabel = "Intent(CATEGORY_APP_GALLERY)",
            fromBackgroundService = fromBackground
        )
    }

    fun openCalculator(fromBackground: Boolean = false): ActionExecutionResult {
        val selector = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_CALCULATOR)
        val res = SafeIntentLauncher.launch(
            context = context,
            intent = selector,
            successMessageAr = "تم فتح الحاسبة.",
            missingTargetMessageAr = "تطبيق الحاسبة غير مثبت.",
            traceLabel = "Intent(CATEGORY_APP_CALCULATOR)",
            fromBackgroundService = fromBackground
        )
        if (res.success || res.fallbackUsed) return res
        return openExactPackages(listOf("com.google.android.calculator", "com.android.calculator2", "com.sec.android.app.popupcalculator"), "الحاسبة", fromBackground)
    }

    fun openContacts(fromBackground: Boolean = false): ActionExecutionResult {
        val contactsIntent = Intent(Intent.ACTION_VIEW, ContactsContract.Contacts.CONTENT_URI)
        return SafeIntentLauncher.launch(
            context = context,
            intent = contactsIntent,
            successMessageAr = "تم فتح جهات الاتصال.",
            missingTargetMessageAr = "لم يتم العثور على تطبيق جهات الاتصال.",
            traceLabel = "Intent(ACTION_VIEW, Contacts.CONTENT_URI)",
            fromBackgroundService = fromBackground
        )
    }

    fun openDialer(fromBackground: Boolean = false): ActionExecutionResult {
        return SafeIntentLauncher.launch(
            context = context,
            intent = Intent(Intent.ACTION_DIAL),
            successMessageAr = "تم فتح تطبيق الهاتف.",
            missingTargetMessageAr = "تطبيق الهاتف غير متوفر على هذا الجهاز.",
            traceLabel = "Intent(Intent.ACTION_DIAL)",
            fromBackgroundService = fromBackground
        )
    }

    fun openWhatsApp(fromBackground: Boolean = false): ActionExecutionResult {
        return openExactPackages(listOf("com.whatsapp", "com.whatsapp.w4b"), "واتساب", fromBackground)
    }

    fun openYouTube(fromBackground: Boolean = false): ActionExecutionResult {
        return openExactPackages(listOf("com.google.android.youtube"), "يوتيوب", fromBackground)
    }

    fun openHomeScreen(fromBackground: Boolean = false): ActionExecutionResult {
        val homeIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        return SafeIntentLauncher.launch(
            context = context,
            intent = homeIntent,
            successMessageAr = "تم الانتقال إلى الشاشة الرئيسية.",
            missingTargetMessageAr = "تعذر فتح الشاشة الرئيسية.",
            traceLabel = "Intent(ACTION_MAIN, CATEGORY_HOME)",
            fromBackgroundService = fromBackground
        )
    }

    private fun openExactPackages(packages: List<String>, labelAr: String, fromBackground: Boolean): ActionExecutionResult {
        val pm = context.packageManager
        for (pkg in packages) {
            val launch = pm.getLaunchIntentForPackage(pkg)
            if (launch != null) {
                return SafeIntentLauncher.launch(
                    context = context,
                    intent = launch,
                    successMessageAr = "تم فتح تطبيق $labelAr.",
                    missingTargetMessageAr = "تعذر فتح $labelAr.",
                    traceLabel = "PackageManager.getLaunchIntentForPackage($pkg)",
                    fromBackgroundService = fromBackground
                )
            }
        }
        return ActionExecutionResult(
            success = false,
            messageAr = "تطبيق $labelAr غير مثبت على الهاتف.",
            intentTrace = "PackageManager.getLaunchIntentForPackage(${packages.joinToString()}) -> null"
        )
    }

    fun openAppByName(query: String, fromBackground: Boolean = false): ActionExecutionResult {
        val pm = context.packageManager
        val mainIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val activities = pm.queryIntentActivities(mainIntent, PackageManager.MATCH_ALL)
        val cleanQuery = query.trim().lowercase()

        val match = activities.firstOrNull { info ->
            val label = info.loadLabel(pm).toString().lowercase()
            val pkg = info.activityInfo.packageName.lowercase()
            label == cleanQuery || label.contains(cleanQuery) || pkg.contains(cleanQuery)
        } ?: return ActionExecutionResult(
            success = false,
            messageAr = "التطبيق \"$query\" غير مثبت على الهاتف.",
            intentTrace = "PackageManager.queryIntentActivities($cleanQuery) -> 0 matches"
        )

        val pkgName = match.activityInfo.packageName
        val launch = pm.getLaunchIntentForPackage(pkgName)
            ?: return ActionExecutionResult(
                success = false,
                messageAr = "التطبيق \"$query\" لا يمتلك واجهة تشغيل رئيسية.",
                intentTrace = "getLaunchIntentForPackage($pkgName) -> null"
            )

        val appLabel = match.loadLabel(pm).toString()
        return SafeIntentLauncher.launch(
            context = context,
            intent = launch,
            successMessageAr = "تم فتح $appLabel.",
            missingTargetMessageAr = "تعذر فتح $appLabel.",
            traceLabel = "PackageManager.getLaunchIntentForPackage($pkgName)",
            fromBackgroundService = fromBackground
        )
    }
}
