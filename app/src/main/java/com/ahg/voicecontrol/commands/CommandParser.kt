package com.ahg.voicecontrol.commands

import android.Manifest

class CommandParser {

    fun normalizeArabicAndEnglish(input: String): String {
        return input
            .replace(Regex("[\\u0000-\\u001F\\u007F]"), " ")
            .trim()
            .take(240)
            .lowercase()
            .replace(Regex("[\\u064B-\\u065F\\u0670\\u0640]"), "")
            .replace(Regex("[أإآٱ]"), "ا")
            .replace('ة', 'ه')
            .replace('ى', 'ي')
            .replace(Regex("[؟?!.,،؛:\"'()\\[\\]{}-]"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
    }

    fun extractWakeWord(raw: String, customWakeWord: String = "يا AHG"): Pair<String?, String> {
        val norm = normalizeArabicAndEnglish(raw)
        val candidates = listOf(customWakeWord, "يا ahg", "يا اي اتش جي", "hey ahg", "ok ahg", "ahg", "يا مساعد")
            .map { normalizeArabicAndEnglish(it) }
            .filter { it.isNotEmpty() }
            .distinct()

        for (cand in candidates) {
            if (norm == cand) return cand to ""
            if (norm.startsWith("$cand ")) return cand to norm.removePrefix(cand).trim()
        }
        return null to norm
    }

    fun splitSequentialCommands(raw: String, customWakeWord: String = "يا AHG"): List<String> {
        val (_, stripped) = extractWakeWord(raw, customWakeWord)
        if (stripped.isEmpty()) return emptyList()

        val tokenized = stripped
            .replace(Regex("\\s+وبعدين\\s+"), " || ")
            .replace(Regex("\\s+بعدين\\s+"), " || ")
            .replace(Regex("\\s+ثم\\s+"), " || ")
            .replace(Regex("\\s+and\\s+then\\s+"), " || ")
            .replace(Regex("\\s+then\\s+"), " || ")
            .replace(Regex("\\s+and\\s+"), " || ")
            .replace(
                Regex("\\s+و(افتح|شغل|اقفل|اوقف|اطفئ|اطفي|ارفع|اخفض|علي|وطي|اكتم|اجعل|خلي|فعل|التقط|صور|اتصل|كلم|ابعت|ارسل|ارجع|اعرض|كم|ما)(?=\\s|$)"),
                " || $1"
            )

        return tokenized.split("||").map { it.trim() }.filter { it.isNotEmpty() }
    }

    fun parseUtterance(
        rawUtterance: String,
        context: AssistantSessionContext,
        customMacroPhrases: Map<String, Long> = emptyMap(),
        customWakeWord: String = "يا AHG"
    ): List<ParsedVoiceStep> {
        return splitSequentialCommands(rawUtterance, customWakeWord).map { segment ->
            parseSingleSegment(segment, context, customMacroPhrases)
        }
    }

    fun parseSingleSegment(
        segment: String,
        context: AssistantSessionContext,
        customMacroPhrases: Map<String, Long> = emptyMap()
    ): ParsedVoiceStep {
        val norm = normalizeArabicAndEnglish(segment)

        if (norm.contains("ايقاف طوارئ") || norm == "توقف فورا" || norm.contains("emergency stop")) {
            return ParsedVoiceStep(segment, VoiceIntent.EMERGENCY_STOP)
        }

        if (context.pendingStep != null) {
            if (norm in setOf("نعم", "ايوه", "اه", "موافق", "نفذ", "تمام", "yes", "confirm", "ok")) {
                return ParsedVoiceStep(segment, VoiceIntent.CONFIRM_YES)
            }
            if (norm in setOf("لا", "لأ", "الغاء", "الغي", "بلاش", "no", "cancel", "abort")) {
                return ParsedVoiceStep(segment, VoiceIntent.CONFIRM_NO)
            }
        }

        customMacroPhrases.entries.firstOrNull { (phrase, _) ->
            val pNorm = normalizeArabicAndEnglish(phrase)
            pNorm.isNotEmpty() && norm.contains(pNorm)
        }?.let { (phrase, macroId) ->
            return ParsedVoiceStep(
                rawSegment = segment,
                intent = VoiceIntent.CUSTOM_MACRO,
                target = phrase,
                customMacroId = macroId
            )
        }

        return when {
            norm.contains("محادثه") || norm.contains("شات") || norm.contains("chat") -> {
                val target = norm.replace(Regex(".*?(?:محادثه|شات|chat)\\s*"), "").trim().ifEmpty { null }
                ParsedVoiceStep(segment, VoiceIntent.OPEN_CHAT, target = target, requiredPermission = Manifest.permission.READ_CONTACTS)
            }
            norm.contains("مصباح") || norm.contains("كشاف") || norm.contains("flashlight") || norm.contains("torch") -> {
                val off = norm.contains("اطف") || norm.contains("اقفل") || norm.contains("اوقف") || norm.contains("طفي") || norm.contains("off")
                ParsedVoiceStep(segment, if (off) VoiceIntent.FLASHLIGHT_OFF else VoiceIntent.FLASHLIGHT_ON, requiredPermission = Manifest.permission.CAMERA)
            }
            norm.contains("عدم الازعاج") || norm.contains("do not disturb") || norm.contains("dnd") -> {
                val off = norm.contains("اوقف") || norm.contains("اقفل") || norm.contains("الغ") || norm.contains("off")
                ParsedVoiceStep(
                    segment,
                    if (off) VoiceIntent.DND_OFF else VoiceIntent.DND_ON,
                    requiresConfirmation = !off,
                    requiredPermission = Manifest.permission.ACCESS_NOTIFICATION_POLICY
                )
            }
            norm.contains("التقط صوره") || norm.contains("صورني") || norm.contains("take photo") || norm.contains("capture photo") ->
                ParsedVoiceStep(segment, VoiceIntent.CAPTURE_PHOTO, requiredPermission = Manifest.permission.CAMERA)
            norm.contains("كاميرا") || norm.contains("camera") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_CAMERA)
            norm.contains("معرض") || norm.contains("الصور") || norm.contains("الاستوديو") || norm.contains("gallery") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_GALLERY)
            norm.contains("حاسبه") || norm.contains("calculator") || norm.contains("calc") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_CALCULATOR)
            norm.contains("جهات الاتصال") || norm.contains("الاسماء") || norm.contains("open contacts") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_CONTACTS)
            norm.contains("تطبيق الهاتف") || norm == "افتح الهاتف" || norm.contains("open phone") || norm.contains("open dialer") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_DIALER)
            norm.contains("واتساب") || norm.contains("واتس") || norm.contains("whatsapp") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_WHATSAPP, target = "واتساب")
            norm.contains("يوتيوب") || norm.contains("youtube") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_YOUTUBE, target = "يوتيوب")
            norm.contains("بلوتوث") || norm.contains("bluetooth") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_BLUETOOTH_SETTINGS)
            norm.contains("واي فاي") || norm.contains("wifi") || norm.contains("wi fi") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_WIFI_SETTINGS)
            norm.contains("بيانات الهاتف") || norm.contains("mobile data") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_MOBILE_DATA_SETTINGS)
            norm.contains("نقطه الاتصال") || norm.contains("hotspot") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_HOTSPOT_SETTINGS)
            norm.contains("وضع الطيران") || norm.contains("airplane") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_AIRPLANE_SETTINGS)
            norm.contains("سطوع") || norm.contains("brightness") -> {
                when {
                    norm.contains("خفض") || norm.contains("قلل") || norm.contains("وطي") || norm.contains("down") || norm.contains("lower") ->
                        ParsedVoiceStep(segment, VoiceIntent.BRIGHTNESS_DOWN, requiredPermission = Manifest.permission.WRITE_SETTINGS)
                    norm.contains("ارفع") || norm.contains("زود") || norm.contains("علي") || norm.contains("up") ->
                        ParsedVoiceStep(segment, VoiceIntent.BRIGHTNESS_UP, requiredPermission = Manifest.permission.WRITE_SETTINGS)
                    else -> ParsedVoiceStep(segment, VoiceIntent.OPEN_DISPLAY_SETTINGS)
                }
            }
            norm.contains("صامت") || norm.contains("اكتم") || norm.contains("mute") || norm.contains("silent") ->
                ParsedVoiceStep(segment, if (norm.contains("الغي") || norm.contains("unmute")) VoiceIntent.VOLUME_UNMUTE else VoiceIntent.VOLUME_MUTE)
            norm.contains("صوت") || norm.contains("volume") || norm.contains("علي") || norm.contains("وطي") -> {
                val isMedia = norm.contains("وسائط") || norm.contains("موسيقي") || norm.contains("media")
                val up = norm.contains("ارفع") || norm.contains("علي") || norm.contains("زود") || norm.contains("up")
                val down = norm.contains("اخفض") || norm.contains("وطي") || norm.contains("قلل") || norm.contains("down") || norm.contains("lower")
                when {
                    up -> ParsedVoiceStep(segment, if (isMedia) VoiceIntent.MEDIA_VOLUME_UP else VoiceIntent.VOLUME_UP)
                    down -> ParsedVoiceStep(segment, if (isMedia) VoiceIntent.MEDIA_VOLUME_DOWN else VoiceIntent.VOLUME_DOWN)
                    else -> ParsedVoiceStep(segment, VoiceIntent.UNKNOWN)
                }
            }
            norm.startsWith("اتصل") || norm.startsWith("كلم") || norm.startsWith("call ") -> {
                val target = norm.replace(Regex("^(اتصل ب|اتصل على|اتصل|كلم|call)\\s*"), "").trim().ifEmpty { null }
                ParsedVoiceStep(segment, VoiceIntent.CALL_CONTACT, target = target, requiresConfirmation = true, requiredPermission = Manifest.permission.READ_CONTACTS)
            }
            norm.contains("ارسل رساله") || norm.contains("ابعت رساله") || norm.contains("send message") -> {
                val target = norm.replace(Regex(".*?(?:الي|ل|to)\\s+"), "").trim().ifEmpty { null }
                ParsedVoiceStep(segment, VoiceIntent.COMPOSE_MESSAGE, target = target, requiresConfirmation = true, requiredPermission = Manifest.permission.READ_CONTACTS)
            }
            norm.contains("موسيقي") || norm.contains("music") -> {
                when {
                    norm.contains("اوقف") || norm.contains("pause") || norm.contains("stop") -> ParsedVoiceStep(segment, VoiceIntent.MEDIA_PAUSE)
                    norm.contains("التالي") || norm.contains("next") -> ParsedVoiceStep(segment, VoiceIntent.MEDIA_NEXT)
                    norm.contains("السابق") || norm.contains("previous") -> ParsedVoiceStep(segment, VoiceIntent.MEDIA_PREVIOUS)
                    else -> ParsedVoiceStep(segment, VoiceIntent.MEDIA_PLAY)
                }
            }
            norm.contains("الشاشه الرئيسيه") || norm.contains("go home") || norm.contains("home screen") ->
                ParsedVoiceStep(segment, VoiceIntent.GO_HOME)
            norm.contains("التطبيقات الاخيره") || norm.contains("recent apps") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_RECENT_APPS)
            norm.contains("لوحه الاشعارات") || norm.contains("notifications") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_NOTIFICATIONS)
            norm.contains("كم الساعه") || norm.contains("الساعه كام") || norm.contains("what time") ->
                ParsedVoiceStep(segment, VoiceIntent.QUERY_TIME)
            norm.contains("التاريخ") || norm.contains("what date") ->
                ParsedVoiceStep(segment, VoiceIntent.QUERY_DATE)
            norm.contains("بطاريه") || norm.contains("battery") ->
                ParsedVoiceStep(segment, if (norm.contains("اعدادات")) VoiceIntent.OPEN_BATTERY_SETTINGS else VoiceIntent.QUERY_BATTERY)
            norm.contains("مساحه") || norm.contains("تخزين") || norm.contains("storage") ->
                ParsedVoiceStep(segment, VoiceIntent.QUERY_STORAGE)
            norm.contains("معلومات الجهاز") || norm.contains("device info") ->
                ParsedVoiceStep(segment, VoiceIntent.QUERY_DEVICE_INFO)
            norm.contains("الاعدادات") || norm.contains("الضبط") || norm.contains("settings") ->
                ParsedVoiceStep(segment, VoiceIntent.OPEN_SETTINGS)
            norm.startsWith("افتح") || norm.startsWith("شغل") || norm.startsWith("open ") || norm.startsWith("launch ") -> {
                val appTarget = norm.replace(Regex("^(افتح تطبيق|افتح برنامج|افتح|شغل تطبيق|شغل|open app|open|launch)\\s*"), "").trim()
                if (appTarget.isNotEmpty()) ParsedVoiceStep(segment, VoiceIntent.OPEN_APP, target = appTarget)
                else ParsedVoiceStep(segment, VoiceIntent.UNKNOWN)
            }
            else -> ParsedVoiceStep(segment, VoiceIntent.UNKNOWN)
        }
    }
}
