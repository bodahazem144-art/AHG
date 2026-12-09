package com.ahg.voicecontrol

import android.app.Application
import com.ahg.voicecontrol.core.AppContainer

class AhgVoiceApp : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
    }
}
