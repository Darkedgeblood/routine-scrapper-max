package com.ifaz.routinemax;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.provider.Settings;
import android.text.TextUtils;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.HashSet;
import java.util.Set;

/**
 * Native bridge for the reminder sound picker. The stock LocalNotifications
 * plugin only plays res/raw files, while Android channels can play any system
 * ringtone URI. This plugin also creates a high-importance channel (heads-up,
 * sound, vibration) for the tone the student chose.
 */
@CapacitorPlugin(name = "NotificationTune")
public class NotificationTunePlugin extends Plugin {

    private Ringtone previewRingtone;

    @PluginMethod
    public void getTones(PluginCall call) {
        JSArray tones = new JSArray();
        Set<String> seen = new HashSet<>();
        try {
            collectTones(tones, seen, RingtoneManager.TYPE_NOTIFICATION, "notification");
            collectTones(tones, seen, RingtoneManager.TYPE_ALARM, "alarm");
            collectTones(tones, seen, RingtoneManager.TYPE_RINGTONE, "ringtone");
        } catch (Exception ignored) {
            // Return whatever could be read; the picker always offers System default.
        }
        JSObject result = new JSObject();
        result.put("tones", tones);
        result.put("defaultUri", Settings.System.DEFAULT_NOTIFICATION_URI.toString());
        call.resolve(result);
    }

    private void collectTones(JSArray out, Set<String> seen, int type, String typeName) {
        Context context = getContext();
        RingtoneManager manager = new RingtoneManager(context);
        manager.setType(type);
        Cursor cursor = manager.getCursor();
        if (cursor == null) return;
        try {
            int titleIndex = cursor.getColumnIndex(MediaStore.Audio.Media.TITLE);
            int count = cursor.getCount();
            for (int position = 0; position < count; position++) {
                Uri uri = manager.getRingtoneUri(position);
                if (uri == null || TextUtils.isEmpty(uri.toString())) continue;
                String key = uri.toString();
                if (seen.contains(key)) continue;
                cursor.moveToPosition(position);
                String title = titleIndex >= 0 ? cursor.getString(titleIndex) : null;
                if (TextUtils.isEmpty(title)) title = "Sound " + (position + 1);
                seen.add(key);
                JSObject tone = new JSObject();
                tone.put("uri", key);
                tone.put("title", title);
                tone.put("type", typeName);
                out.put(tone);
            }
        } catch (Exception ignored) {
            // A provider can be temporarily unavailable; skip that category.
        }
    }

    @PluginMethod
    public void ensureChannel(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            call.resolve();
            return;
        }
        String id = call.getString("id");
        String name = call.getString("name", "Routine reminders");
        String description = call.getString("description", "Class and due-date reminders");
        if (TextUtils.isEmpty(id)) {
            call.reject("Channel id is required");
            return;
        }
        Context context = getContext();
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) {
            call.reject("Notification manager is unavailable");
            return;
        }
        if (manager.getNotificationChannel(id) != null) {
            JSObject existing = new JSObject();
            existing.put("id", id);
            existing.put("created", false);
            call.resolve(existing);
            return;
        }

        NotificationChannel channel = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription(description);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        channel.enableVibration(true);
        channel.setVibrationPattern(new long[] { 0, 350, 180, 350 });
        channel.enableLights(true);
        channel.setLightColor(Color.parseColor("#0A84FF"));
        channel.setShowBadge(true);

        Uri sound = resolveSoundUri(call.getString("uri", null));
        if (sound != null) {
            grantRead(sound);
            channel.setSound(sound, sonificationAttributes());
        }
        manager.createNotificationChannel(channel);

        JSObject result = new JSObject();
        result.put("id", id);
        result.put("created", true);
        call.resolve(result);
    }

    @PluginMethod
    public void previewTone(PluginCall call) {
        stopPreviewInternal();
        Uri uri = resolveSoundUri(call.getString("uri", null));
        if (uri == null) {
            call.reject("That sound is not available on this device.");
            return;
        }
        try {
            Ringtone ringtone = RingtoneManager.getRingtone(getContext(), uri);
            if (ringtone == null) {
                call.reject("That sound is not available on this device.");
                return;
            }
            ringtone.setAudioAttributes(sonificationAttributes());
            previewRingtone = ringtone;
            ringtone.play();
            call.resolve();
        } catch (Exception error) {
            stopPreviewInternal();
            call.reject("Could not play that sound.", error);
        }
    }

    @PluginMethod
    public void stopPreview(PluginCall call) {
        stopPreviewInternal();
        call.resolve();
    }

    @Override
    protected void handleOnPause() {
        stopPreviewInternal();
    }

    @Override
    protected void handleOnDestroy() {
        stopPreviewInternal();
    }

    private void stopPreviewInternal() {
        if (previewRingtone == null) return;
        try {
            if (previewRingtone.isPlaying()) previewRingtone.stop();
        } catch (Exception ignored) {
            // Already stopped.
        }
        previewRingtone = null;
    }

    private Uri resolveSoundUri(String raw) {
        if (TextUtils.isEmpty(raw) || "default".equalsIgnoreCase(raw) || "system".equalsIgnoreCase(raw)) {
            Uri actual = null;
            try {
                actual = RingtoneManager.getActualDefaultRingtoneUri(getContext(), RingtoneManager.TYPE_NOTIFICATION);
            } catch (Exception ignored) {
                // Fall back to the symbolic default URI below.
            }
            return actual != null ? actual : Settings.System.DEFAULT_NOTIFICATION_URI;
        }
        Uri parsed;
        try {
            parsed = Uri.parse(raw.trim());
        } catch (Exception error) {
            return null;
        }
        String scheme = parsed.getScheme();
        if (scheme == null) return null;
        if (!ContentResolver.SCHEME_CONTENT.equals(scheme)
            && !ContentResolver.SCHEME_ANDROID_RESOURCE.equals(scheme)
            && !ContentResolver.SCHEME_FILE.equals(scheme)) {
            return null;
        }
        return parsed;
    }

    private AudioAttributes sonificationAttributes() {
        return new AudioAttributes.Builder()
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .build();
    }

    private void grantRead(Uri uri) {
        try {
            getContext().grantUriPermission("com.android.systemui", uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (Exception ignored) {
            // Media/system default URIs are readable by the notification service already.
        }
    }
}
