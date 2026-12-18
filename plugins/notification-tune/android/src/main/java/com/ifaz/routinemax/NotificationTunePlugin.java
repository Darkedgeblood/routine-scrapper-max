package com.ifaz.routinemax;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.View;
import android.view.Window;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.lang.ref.WeakReference;
import java.util.HashSet;
import java.util.Set;

/**
 * Native bridge for reminder sounds and the Android shell:
 * - lists the phone's notification, alarm, and ringtone sounds,
 * - plays a short preview of a chosen sound,
 * - creates a high-importance channel (heads-up, sound, vibration) per tune,
 * - posts the test alert immediately so it never waits on an inexact alarm,
 * - paints the bottom navigation strip with the web app's background while
 *   leaving the status strip on the system theme background.
 */
@CapacitorPlugin(name = "NotificationTune")
public class NotificationTunePlugin extends Plugin {

    private static final int TEST_NOTIFICATION_ID = 2_000_001;

    private Ringtone previewRingtone;
    private int bottomBarColor = Color.BLACK;

    @Override
    public void load() {
        super.load();
        getBridge().executeOnMainThread(this::applyBarsBackground);
    }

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

        Uri sound = resolveSoundUri(call.getString("uri", null));
        NotificationChannel existing = manager.getNotificationChannel(id);
        if (existing != null) {
            // Channels are immutable. Repair one left behind by an older build or
            // a fallback path so the chosen tune, heads-up importance, and
            // vibration actually take effect.
            boolean valid = existing.getImportance() >= NotificationManager.IMPORTANCE_HIGH
                && existing.shouldVibrate()
                && existing.getSound() != null
                && sameSound(sound, existing.getSound());
            if (valid) {
                JSObject result = new JSObject();
                result.put("id", id);
                result.put("created", false);
                call.resolve(result);
                return;
            }
            manager.deleteNotificationChannel(id);
        }

        NotificationChannel channel = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription(description);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        channel.enableVibration(true);
        channel.setVibrationPattern(new long[] { 0, 350, 180, 350 });
        channel.enableLights(true);
        channel.setLightColor(Color.parseColor("#0A84FF"));
        channel.setShowBadge(true);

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

    /**
     * Show the test alert immediately on the chosen tune's channel. Posting
     * directly avoids AlarmManager's inexact window when exact-alarm access is
     * denied, so the test always fires right away and exercises the real sound.
     */
    @PluginMethod
    public void postTestNotification(PluginCall call) {
        Context context = getContext();
        String channelId = call.getString("channelId");
        if (TextUtils.isEmpty(channelId)) {
            call.reject("Notification channel is required.");
            return;
        }
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) {
            call.reject("Notification manager is unavailable.");
            return;
        }
        if (!manager.areNotificationsEnabled()) {
            call.reject("Notifications are not permitted.");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.getNotificationChannel(channelId) == null) {
            call.reject("Notification channel is not ready.");
            return;
        }

        String title = call.getString("title", "Routine notifications are on");
        String body = call.getString("body", "Your phone can now show local reminders.");
        Uri sound = resolveSoundUri(call.getString("uri", null));

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(context, channelId)
            : new Notification.Builder(context);
        builder
            .setContentTitle(title)
            .setContentText(body)
            .setSmallIcon(resolveSmallIcon(context))
            .setAutoCancel(true)
            .setPriority(Notification.PRIORITY_HIGH)
            .setDefaults(0)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setOnlyAlertOnce(false)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setWhen(System.currentTimeMillis())
            .setShowWhen(true);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            if (sound != null) builder.setSound(sound);
            builder.setVibrate(new long[] { 0, 350, 180, 350 });
            builder.setDefaults(Notification.DEFAULT_LIGHTS | Notification.DEFAULT_VIBRATE);
        }

        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent contentIntent = PendingIntent.getActivity(
                context,
                TEST_NOTIFICATION_ID,
                launch,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            builder.setContentIntent(contentIntent);
        }

        try {
            manager.notify(TEST_NOTIFICATION_ID, builder.build());
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not show the test alert.", error);
        }
    }

    /**
     * Sync the Android bottom navigation strip with the web scene background.
     * The status strip keeps the system DayNight window background.
     */
    @PluginMethod
    public void setBarsTheme(PluginCall call) {
        String background = call.getString("background");
        if (TextUtils.isEmpty(background)) {
            call.reject("Background color is required.");
            return;
        }
        final int parsed;
        try {
            parsed = Color.parseColor(background);
        } catch (IllegalArgumentException error) {
            call.reject("Invalid background color.");
            return;
        }
        bottomBarColor = parsed;
        getBridge().executeOnMainThread(() -> {
            applyBarsBackground();
            call.resolve();
        });
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        getBridge().executeOnMainThread(this::applyBarsBackground);
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        getBridge().executeOnMainThread(this::applyBarsBackground);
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

    private void applyBarsBackground() {
        Activity activity = getActivity();
        if (activity == null) return;
        Window window = activity.getWindow();
        if (window == null) return;
        View decor = window.getDecorView();
        if (decor == null) return;
        int topColor = resolveTopBarColor(activity);
        Drawable current = decor.getBackground();
        if (current instanceof StripBackgroundDrawable) {
            StripBackgroundDrawable strip = (StripBackgroundDrawable) current;
            strip.setColors(topColor, bottomBarColor);
            strip.invalidateSelf();
        } else {
            decor.setBackground(new StripBackgroundDrawable(decor, topColor, bottomBarColor));
        }
        injectStripColors(topColor, bottomBarColor);
    }

    /**
     * On WebView 140+ Capacitor lets the page draw edge-to-edge behind the
     * system bars (decor padding is 0), so expose the native strip colors to
     * CSS for the safe-area strips painted by globals.css.
     */
    private void injectStripColors(int topColor, int bottomColor) {
        if (getBridge() == null) return;
        android.webkit.WebView webView = getBridge().getWebView();
        if (webView == null) return;
        String script = "try{document.documentElement.style.setProperty('--native-top-strip-color','"
            + String.format("#%06X", 0xFFFFFF & topColor)
            + "');document.documentElement.style.setProperty('--native-bottom-strip-color','"
            + String.format("#%06X", 0xFFFFFF & bottomColor)
            + "');}catch(e){}";
        webView.evaluateJavascript(script, null);
    }

    private int resolveTopBarColor(Context context) {
        TypedValue typedValue = new TypedValue();
        if (context.getTheme().resolveAttribute(android.R.attr.windowBackground, typedValue, true)) {
            if (typedValue.type >= TypedValue.TYPE_FIRST_COLOR_INT
                && typedValue.type <= TypedValue.TYPE_LAST_COLOR_INT) {
                return typedValue.data;
            }
            if (typedValue.resourceId != 0) {
                try {
                    return context.getColor(typedValue.resourceId);
                } catch (Exception ignored) {
                    // Fall through to the neutral system bar gray.
                }
            }
        }
        return Color.rgb(48, 48, 48);
    }

    private int resolveSmallIcon(Context context) {
        int resId = context.getResources().getIdentifier(
            "ic_stat_icon_config_sample",
            "drawable",
            context.getPackageName()
        );
        return resId != 0 ? resId : android.R.drawable.ic_dialog_info;
    }

    private boolean sameSound(Uri expected, Uri actual) {
        if (expected == null || actual == null) return expected == actual;
        if (expected.toString().equals(actual.toString())) return true;
        // Some Android versions canonicalize media URIs with an extra query
        // string; compare the resource identity when the full URI differs.
        return TextUtils.equals(expected.getScheme(), actual.getScheme())
            && TextUtils.equals(expected.getAuthority(), actual.getAuthority())
            && TextUtils.equals(expected.getPath(), actual.getPath());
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

    /**
     * Paints the decor background in two bands: the top padding keeps the
     * system status strip color, while the bottom padding (the navigation
     * gesture/button strip) follows the web app's background color.
     */
    private static final class StripBackgroundDrawable extends Drawable {
        private final WeakReference<View> host;
        private final Paint paint = new Paint();
        private int topColor;
        private int bottomColor;

        StripBackgroundDrawable(View host, int topColor, int bottomColor) {
            this.host = new WeakReference<>(host);
            this.topColor = topColor;
            this.bottomColor = bottomColor;
        }

        void setColors(int topColor, int bottomColor) {
            this.topColor = topColor;
            this.bottomColor = bottomColor;
        }

        @Override
        public void draw(Canvas canvas) {
            Rect bounds = getBounds();
            if (bounds.isEmpty()) return;
            paint.setColor(bottomColor);
            canvas.drawRect(bounds, paint);
            View view = host.get();
            int topInset = view == null ? 0 : view.getPaddingTop();
            if (topInset > 0 && topColor != bottomColor) {
                int split = Math.min(bounds.bottom, bounds.top + topInset);
                paint.setColor(topColor);
                canvas.drawRect(bounds.left, bounds.top, bounds.right, split, paint);
            }
        }

        @Override
        public void setAlpha(int alpha) {
            // Opaque system strips.
        }

        @Override
        public void setColorFilter(ColorFilter colorFilter) {
            // Solid colors only.
        }

        @Override
        public int getOpacity() {
            return PixelFormat.OPAQUE;
        }
    }
}
