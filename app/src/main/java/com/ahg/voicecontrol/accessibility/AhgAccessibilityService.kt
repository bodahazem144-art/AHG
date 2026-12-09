package com.ahg.voicecontrol.accessibility

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.view.accessibility.AccessibilityEvent

/**
 * Strictly optional AccessibilityService for user-triggered global navigation (Home, Recents, Notifications).
 * Does NOT retrieve window content, read passwords, or automate sensitive financial apps.
 */
class AhgAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile
        var instance: AhgAccessibilityService? = null
            private set
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Intentionally passive: never inspects text or passwords.
    }

    override fun onInterrupt() {}

    override fun onUnbind(intent: Intent?): Boolean {
        instance = null
        return super.onUnbind(intent)
    }

    fun performGlobalNavigation(action: Int): Boolean {
        return performGlobalAction(action)
    }
}
