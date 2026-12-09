# Obfuscation & shrinking hardening
-repackageclasses 'ahg.internal'
-allowaccessmodification

# Strip debug/verbose logs in release builds to avoid leaking voice phrases
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
}

# Keep Room Entities, DAOs, and Command Models
-keep class com.ahg.voicecontrol.database.** { *; }
-keep class com.ahg.voicecontrol.commands.** { *; }
-keep class com.ahg.voicecontrol.security.SecurityDecision { *; }

# Keep AndroidManifest registered components
-keep class com.ahg.voicecontrol.MainActivity { *; }
-keep class com.ahg.voicecontrol.actions.CameraCaptureActivity { *; }
-keep class com.ahg.voicecontrol.services.ContinuousVoiceService { *; }
-keep class com.ahg.voicecontrol.accessibility.AhgAccessibilityService { *; }

-keepattributes Signature,InnerClasses,EnclosingMethod
