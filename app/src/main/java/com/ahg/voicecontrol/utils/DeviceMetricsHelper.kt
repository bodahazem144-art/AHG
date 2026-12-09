package com.ahg.voicecontrol.utils

import android.os.Build

object DeviceMetricsHelper {
    fun summary(): String {
        return "${Build.MANUFACTURER} ${Build.MODEL} (Android ${Build.VERSION.RELEASE}, SDK ${Build.VERSION.SDK_INT})"
    }
}
