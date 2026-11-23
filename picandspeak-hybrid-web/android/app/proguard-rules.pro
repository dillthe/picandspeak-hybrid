# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Keep line numbers for readable release stack traces.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Capacitor reads these annotation types via reflection.
# Cap 8.2.0 consumer rules keep annotated plugins, but not the annotation
# interfaces themselves; R8 full mode (AGP 8+) can otherwise fold them away.
# See: ionic-team/capacitor#8646
-keepattributes *Annotation*
-keep @interface com.getcapacitor.annotation.** { *; }
-keep @interface com.getcapacitor.PluginMethod { *; }
-keep @interface com.getcapacitor.NativePlugin { *; }

# If Camera/TTS break only in release builds, add narrowly:
# -keep class com.capacitorjs.plugins.camera.** { *; }
# -keep class com.getcapacitor.community.tts.** { *; }
