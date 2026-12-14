package com.vignesh.tuneit;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.ToneGenerator;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Locale;

public class MainActivity extends BridgeActivity implements SensorEventListener {
    private MediaSession mediaSession;
    private AudioManager audioManager;
    private ActivityResultLauncher<Intent> voiceLauncher;
    private ActivityResultLauncher<String> audioPermLauncher;

    // Hands-Free Wake Word ("Hey Tune" / "Tune4me")
    private SpeechRecognizer wakeRecognizer;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private boolean handsFreeEnabled = false;
    private boolean isMusicPlaying = false;
    private boolean isWakeListening = false;
    private boolean awaitingFollowupCommand = false;
    private long followupExpireAt = 0L;
    private int preMuteVolume = -1;

    // Zero-Battery Proximity Wave Gestures
    private SensorManager sensorManager;
    private Sensor proximitySensor;
    private boolean waveGesturesEnabled = false;
    private boolean isNear = false;
    private long nearStartMs = 0L;
    private int quickWaveCount = 0;
    private long lastWaveMs = 0L;
    private Runnable singleWaveRunnable;

    private static final long SUPPORTED_ACTIONS =
            PlaybackState.ACTION_PLAY |
            PlaybackState.ACTION_PAUSE |
            PlaybackState.ACTION_PLAY_PAUSE |
            PlaybackState.ACTION_SKIP_TO_NEXT |
            PlaybackState.ACTION_SKIP_TO_PREVIOUS |
            PlaybackState.ACTION_STOP;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            proximitySensor = sensorManager.getDefaultSensor(Sensor.TYPE_PROXIMITY);
        }

        voiceLauncher = registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(),
                result -> {
                    String spoken = "";
                    if (result.getResultCode() == RESULT_OK && result.getData() != null) {
                        ArrayList<String> matches = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                        if (matches != null && !matches.isEmpty()) {
                            spoken = matches.get(0);
                        }
                    }
                    dispatchVoiceResult(spoken);
                    if (handsFreeEnabled) {
                        scheduleWakeListen(700);
                    }
                }
        );

        audioPermLauncher = registerForActivityResult(
                new ActivityResultContracts.RequestPermission(),
                granted -> {
                    if (granted && handsFreeEnabled) {
                        startWakeListenerLoop();
                        dispatchHandsFreeStatus(true, "Say \"Hey Tune\" anytime");
                    } else {
                        handsFreeEnabled = false;
                        dispatchHandsFreeStatus(false, "Mic permission needed for Hey Tune");
                    }
                }
        );

        setupNativeMediaSession();

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            WebSettings settings = webView.getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
            webView.addJavascriptInterface(new Tune4meNativeBridge(), "Tune4meNative");
        }
    }

    private void setupNativeMediaSession() {
        // NOTE: Do NOT call AudioManager.requestAudioFocus() here — Chromium WebView manages
        // audio focus internally for <audio>. Requesting focus separately from MainActivity
        // causes Android to send AUDIOFOCUS_LOSS to WebView and immediately pause playback!
        mediaSession = new MediaSession(this, "Tune4meMediaSession");
        mediaSession.setFlags(
                MediaSession.FLAG_HANDLES_MEDIA_BUTTONS |
                MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS
        );

        mediaSession.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() { dispatchToWeb("play"); }
            @Override
            public void onPause() { dispatchToWeb("pause"); }
            @Override
            public void onSkipToNext() { dispatchToWeb("next"); }
            @Override
            public void onSkipToPrevious() { dispatchToWeb("prev"); }
            @Override
            public void onStop() { dispatchToWeb("pause"); }

            @Override
            public boolean onMediaButtonEvent(Intent mediaButtonIntent) {
                if (mediaButtonIntent != null) {
                    KeyEvent event = mediaButtonIntent.getParcelableExtra(Intent.EXTRA_KEY_EVENT);
                    if (event != null && event.getAction() == KeyEvent.ACTION_DOWN) {
                        int keyCode = event.getKeyCode();
                        if (keyCode == KeyEvent.KEYCODE_MEDIA_PLAY) {
                            dispatchToWeb("play");
                            return true;
                        } else if (keyCode == KeyEvent.KEYCODE_MEDIA_PAUSE) {
                            dispatchToWeb("pause");
                            return true;
                        } else if (keyCode == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || keyCode == KeyEvent.KEYCODE_HEADSETHOOK) {
                            dispatchToWeb("toggle");
                            return true;
                        } else if (keyCode == KeyEvent.KEYCODE_MEDIA_NEXT) {
                            dispatchToWeb("next");
                            return true;
                        } else if (keyCode == KeyEvent.KEYCODE_MEDIA_PREVIOUS) {
                            dispatchToWeb("prev");
                            return true;
                        }
                    }
                }
                return super.onMediaButtonEvent(mediaButtonIntent);
            }
        });

        PlaybackState initialState = new PlaybackState.Builder()
                .setActions(SUPPORTED_ACTIONS)
                .setState(PlaybackState.STATE_PAUSED, 0, 1.0f, SystemClock.elapsedRealtime())
                .build();
        mediaSession.setPlaybackState(initialState);
        mediaSession.setActive(true);
    }

    // ==========================================
    // HANDS-FREE WAKE WORD ("HEY TUNE" / "TUNE4ME")
    // ==========================================
    private void startWakeListenerLoop() {
        runOnUiThread(() -> {
            if (!handsFreeEnabled) return;
            if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                handsFreeEnabled = false;
                dispatchHandsFreeStatus(false, "Speech recognition unavailable");
                return;
            }
            if (wakeRecognizer == null) {
                wakeRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
                wakeRecognizer.setRecognitionListener(new RecognitionListener() {
                    @Override public void onReadyForSpeech(Bundle params) { isWakeListening = true; }
                    @Override public void onBeginningOfSpeech() {}
                    @Override public void onRmsChanged(float rmsdB) {}
                    @Override public void onBufferReceived(byte[] buffer) {}
                    @Override public void onEndOfSpeech() { isWakeListening = false; }

                    @Override
                    public void onError(int error) {
                        isWakeListening = false;
                        if (error == SpeechRecognizer.ERROR_CLIENT || error == SpeechRecognizer.ERROR_SERVER) {
                            // Recreate recognizer cleanly on client/server errors
                            if (wakeRecognizer != null) {
                                try { wakeRecognizer.destroy(); } catch (Exception ignored) {}
                                wakeRecognizer = null;
                            }
                        }
                        if (handsFreeEnabled && !isMusicPlaying) {
                            long delay = (error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) ? 1400 : 700;
                            scheduleWakeListen(delay);
                        }
                    }

                    @Override
                    public void onResults(Bundle results) {
                        isWakeListening = false;
                        ArrayList<String> matches = results != null
                                ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                : null;
                        if (matches != null && !matches.isEmpty()) {
                            handleWakePhrase(matches);
                        }
                        if (handsFreeEnabled && !isMusicPlaying) {
                            scheduleWakeListen(600);
                        }
                    }

                    @Override public void onPartialResults(Bundle partialResults) {}
                    @Override public void onEvent(int eventType, Bundle params) {}
                });
            }
            if (!isMusicPlaying) {
                beginSingleWakeListen();
            }
        });
    }

    private void beginSingleWakeListen() {
        // CRITICAL: Never start Android SpeechRecognizer while music is playing!
        // SpeechRecognizer requests transient audio focus, which pauses WebView <audio>
        // and creates a play-stop-play-stop loop. While music plays, Air Wave gesture
        // triggers voice commands cleanly without ever interrupting playback.
        if (!handsFreeEnabled || isMusicPlaying || wakeRecognizer == null || isWakeListening) return;
        try {
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag());
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1000L);
            wakeRecognizer.startListening(intent);
        } catch (Exception e) {
            isWakeListening = false;
            if (handsFreeEnabled && !isMusicPlaying) scheduleWakeListen(1500);
        }
    }

    private void scheduleWakeListen(long delayMs) {
        mainHandler.removeCallbacks(wakeRestartRunnable);
        if (handsFreeEnabled && !isMusicPlaying) {
            mainHandler.postDelayed(wakeRestartRunnable, delayMs);
        }
    }

    private final Runnable wakeRestartRunnable = () -> {
        if (handsFreeEnabled && !isMusicPlaying) {
            if (wakeRecognizer == null) {
                startWakeListenerLoop();
            } else {
                beginSingleWakeListen();
            }
        }
    };

    private void pauseWakeRecognizerForMusic() {
        isWakeListening = false;
        awaitingFollowupCommand = false;
        mainHandler.removeCallbacks(wakeRestartRunnable);
        if (wakeRecognizer != null) {
            try { wakeRecognizer.cancel(); } catch (Exception ignored) {}
            try { wakeRecognizer.destroy(); } catch (Exception ignored) {}
            wakeRecognizer = null;
        }
    }

    private void stopWakeListenerLoop() {
        runOnUiThread(() -> {
            handsFreeEnabled = false;
            isWakeListening = false;
            awaitingFollowupCommand = false;
            mainHandler.removeCallbacks(wakeRestartRunnable);
            if (wakeRecognizer != null) {
                try { wakeRecognizer.cancel(); } catch (Exception ignored) {}
                try { wakeRecognizer.destroy(); } catch (Exception ignored) {}
                wakeRecognizer = null;
            }
        });
    }

    private void handleWakePhrase(ArrayList<String> matches) {
        long now = SystemClock.elapsedRealtime();
        boolean inFollowup = awaitingFollowupCommand && now < followupExpireAt;
        if (inFollowup) {
            awaitingFollowupCommand = false;
            playTone("ack");
            dispatchVoiceResult(matches.get(0));
            return;
        }

        // Include common Indian-English SpeechRecognizer transcriptions of "Hey Tune" / "Tune4me"
        String[] wakePrefixes = new String[] {
                "hey tune4me", "hey tune for me", "hey tune it", "hey tune me", "hey tune",
                "hey toon", "hey june", "hey tube", "hey twin", "hey soon", "hey tume",
                "hay tune", "he tune", "a tune",
                "ok tune4me", "ok tune for me", "ok tune", "ok toon", "okay tune",
                "hi tune4me", "hi tune", "hello tune",
                "tune4me", "tune for me", "tune it", "tune me", "tune"
        };

        for (String raw : matches) {
            if (raw == null) continue;
            String lower = raw.toLowerCase(Locale.US).replaceAll("[^a-z0-9\\s]", " ").replaceAll("\\s+", " ").trim();
            for (String prefix : wakePrefixes) {
                if (lower.equals(prefix)) {
                    // User called "Hey Tune" — chime, brighten screen, and wait for their command!
                    awaitingFollowupCommand = true;
                    followupExpireAt = now + 8000L;
                    playTone("wake");
                    dispatchGesture("wake_word_ready");
                    return;
                }
                if (lower.startsWith(prefix + " ")) {
                    String cmd = lower.substring(prefix.length()).trim();
                    if (!cmd.isEmpty()) {
                        playTone("ack");
                        dispatchVoiceResult(cmd);
                        return;
                    }
                }
            }
        }
    }

    // ==========================================
    // ZERO-BATTERY PROXIMITY WAVE GESTURES
    // ==========================================
    private void updateProximityListener() {
        if (sensorManager == null || proximitySensor == null) return;
        sensorManager.unregisterListener(this);
        if (waveGesturesEnabled) {
            sensorManager.registerListener(this, proximitySensor, SensorManager.SENSOR_DELAY_NORMAL);
        }
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (!waveGesturesEnabled || event.sensor.getType() != Sensor.TYPE_PROXIMITY) return;
        float dist = event.values[0];
        float maxRange = proximitySensor != null ? proximitySensor.getMaximumRange() : 5.0f;
        boolean nowNear = dist < Math.min(maxRange, 4.0f);
        long now = SystemClock.elapsedRealtime();

        if (nowNear && !isNear) {
            isNear = true;
            nearStartMs = now;
        } else if (!nowNear && isNear) {
            isNear = false;
            long heldMs = now - nearStartMs;
            // Ignore accidental pocket / face-down cover (> 2.6s) or ultra-short glitch (< 40ms)
            if (heldMs < 40 || heldMs > 2600) return;

            if (heldMs >= 700) {
                // Wave & Hold -> Play / Pause
                quickWaveCount = 0;
                if (singleWaveRunnable != null) mainHandler.removeCallbacks(singleWaveRunnable);
                playTone("ack");
                dispatchGesture("wave_play_pause");
            } else {
                // Quick Wave (< 700ms): 1 wave = Voice + Brighten, 2 waves = Next Song
                if (now - lastWaveMs <= 1400) {
                    quickWaveCount++;
                } else {
                    quickWaveCount = 1;
                }
                lastWaveMs = now;

                if (singleWaveRunnable != null) mainHandler.removeCallbacks(singleWaveRunnable);
                if (quickWaveCount >= 2) {
                    quickWaveCount = 0;
                    playTone("ack");
                    dispatchGesture("wave_next");
                } else {
                    singleWaveRunnable = () -> {
                        quickWaveCount = 0;
                        playTone("wake");
                        dispatchGesture("wave_voice");
                    };
                    mainHandler.postDelayed(singleWaveRunnable, 480);
                }
            }
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    private void playTone(String kind) {
        try {
            int tone = ToneGenerator.TONE_PROP_BEEP;
            int dur = 90;
            if ("wake".equals(kind)) {
                tone = ToneGenerator.TONE_PROP_BEEP2;
                dur = 130;
            } else if ("off".equals(kind)) {
                tone = ToneGenerator.TONE_PROP_NACK;
                dur = 110;
            }
            ToneGenerator tg = new ToneGenerator(AudioManager.STREAM_NOTIFICATION, 65);
            tg.startTone(tone, dur);
            mainHandler.postDelayed(tg::release, dur + 120);
        } catch (Exception ignored) {}
    }

    private void dispatchToWeb(final String action) {
        runOnUiThread(() -> {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView != null) {
                webView.evaluateJavascript(
                        "if (window.__tune4meMediaAction) window.__tune4meMediaAction('" + action + "');",
                        null
                );
            }
        });
    }

    private void dispatchVoiceResult(final String text) {
        runOnUiThread(() -> {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView != null) {
                String safe = JSONObject.quote(text != null ? text : "");
                webView.evaluateJavascript(
                        "if (window.__tune4meVoiceResult) window.__tune4meVoiceResult(" + safe + ");",
                        null
                );
            }
        });
    }

    private void dispatchGesture(final String gesture) {
        runOnUiThread(() -> {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView != null) {
                String safe = JSONObject.quote(gesture);
                webView.evaluateJavascript(
                        "if (window.__tune4meGesture) window.__tune4meGesture(" + safe + ");",
                        null
                );
            }
        });
    }

    private void dispatchHandsFreeStatus(final boolean enabled, final String message) {
        runOnUiThread(() -> {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView != null) {
                String safeMsg = JSONObject.quote(message != null ? message : "");
                webView.evaluateJavascript(
                        "if (window.__tune4meHandsFreeStatus) window.__tune4meHandsFreeStatus(" + enabled + ", " + safeMsg + ");",
                        null
                );
            }
        });
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            int code = event.getKeyCode();
            if (code == KeyEvent.KEYCODE_MEDIA_NEXT) {
                dispatchToWeb("next");
                return true;
            } else if (code == KeyEvent.KEYCODE_MEDIA_PREVIOUS) {
                dispatchToWeb("prev");
                return true;
            } else if (code == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE) {
                dispatchToWeb("toggle");
                return true;
            } else if (code == KeyEvent.KEYCODE_MEDIA_PLAY) {
                dispatchToWeb("play");
                return true;
            } else if (code == KeyEvent.KEYCODE_MEDIA_PAUSE) {
                dispatchToWeb("pause");
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onPause() {
        super.onPause();
        if (sensorManager != null) {
            sensorManager.unregisterListener(this);
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (waveGesturesEnabled) {
            updateProximityListener();
        }
    }

    @Override
    public void onDestroy() {
        stopWakeListenerLoop();
        if (sensorManager != null) {
            sensorManager.unregisterListener(this);
        }
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
            mediaSession = null;
        }
        super.onDestroy();
    }

    public class Tune4meNativeBridge {
        @JavascriptInterface
        public String getAppVersion() {
            return "2.7";
        }

        @JavascriptInterface
        public void claimBluetoothFocus() {
            runOnUiThread(() -> {
                if (mediaSession != null) {
                    mediaSession.setActive(true);
                }
            });
        }

        @JavascriptInterface
        public void setDrivingDimMode(final boolean enable) {
            runOnUiThread(() -> {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                if (enable) {
                    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    lp.screenBrightness = 0.08f;
                } else {
                    getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    lp.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
                }
                getWindow().setAttributes(lp);
            });
        }

        @JavascriptInterface
        public void setScreenBrightness(final float level) {
            runOnUiThread(() -> {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                if (level < 0f) {
                    lp.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
                } else {
                    lp.screenBrightness = Math.max(0.05f, Math.min(1.0f, level));
                }
                getWindow().setAttributes(lp);
            });
        }

        @JavascriptInterface
        public void adjustMediaVolume(final String action) {
            runOnUiThread(() -> {
                if (audioManager == null) return;
                int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                int cur = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
                int step = Math.max(1, max / 8);

                if ("up".equals(action)) {
                    int next = Math.min(max, cur + step);
                    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, next, AudioManager.FLAG_SHOW_UI);
                } else if ("down".equals(action)) {
                    int next = Math.max(0, cur - step);
                    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, next, AudioManager.FLAG_SHOW_UI);
                } else if ("max".equals(action)) {
                    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, max, AudioManager.FLAG_SHOW_UI);
                } else if ("half".equals(action)) {
                    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round(max * 0.5f), AudioManager.FLAG_SHOW_UI);
                } else if ("low".equals(action)) {
                    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, Math.max(1, Math.round(max * 0.25f)), AudioManager.FLAG_SHOW_UI);
                } else if ("mute".equals(action)) {
                    if (cur > 0) preMuteVolume = cur;
                    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, 0, AudioManager.FLAG_SHOW_UI);
                } else if ("unmute".equals(action)) {
                    int restore = preMuteVolume > 0 ? preMuteVolume : Math.round(max * 0.6f);
                    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, Math.min(max, restore), AudioManager.FLAG_SHOW_UI);
                }
            });
        }

        @JavascriptInterface
        public void setVolumePercent(final int percent) {
            runOnUiThread(() -> {
                if (audioManager == null) return;
                int clamped = Math.max(0, Math.min(100, percent));
                int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                int target = Math.round((clamped / 100.0f) * max);
                audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, target, AudioManager.FLAG_SHOW_UI);
            });
        }

        @JavascriptInterface
        public void setWaveGesturesEnabled(final boolean enable) {
            runOnUiThread(() -> {
                waveGesturesEnabled = enable;
                updateProximityListener();
            });
        }

        @JavascriptInterface
        public void setHandsFreeWakeWord(final boolean enable) {
            runOnUiThread(() -> {
                if (!enable) {
                    stopWakeListenerLoop();
                    dispatchHandsFreeStatus(false, "Hey Tune Off");
                    return;
                }
                handsFreeEnabled = true;
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                        != PackageManager.PERMISSION_GRANTED) {
                    audioPermLauncher.launch(Manifest.permission.RECORD_AUDIO);
                } else {
                    startWakeListenerLoop();
                    dispatchHandsFreeStatus(true, isMusicPlaying
                            ? "Hey Tune Ready (Wave hand to speak while playing)"
                            : "Say \"Hey Tune\" anytime");
                }
            });
        }

        @JavascriptInterface
        public void playFeedbackTone(final String kind) {
            runOnUiThread(() -> playTone(kind));
        }

        @JavascriptInterface
        public void startVoiceCommand() {
            runOnUiThread(() -> {
                pauseWakeRecognizerForMusic();
                try {
                    Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag());
                    intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Hey Tune — Say volume up, mute, brighten, next, or a song...");
                    voiceLauncher.launch(intent);
                } catch (Exception e) {
                    dispatchVoiceResult("");
                }
            });
        }

        @JavascriptInterface
        public void updatePlayback(final String title, final String artist, final String album, final boolean playing, final long durationMs, final long positionMs) {
            runOnUiThread(() -> {
                isMusicPlaying = playing;
                if (playing) {
                    // Immediately stop background SpeechRecognizer so it never steals audio focus
                    pauseWakeRecognizerForMusic();
                } else if (handsFreeEnabled) {
                    // Music is paused — safely resume listening for "Hey Tune"
                    scheduleWakeListen(900);
                }

                if (mediaSession == null) return;
                if (playing && !mediaSession.isActive()) {
                    mediaSession.setActive(true);
                }

                MediaMetadata.Builder meta = new MediaMetadata.Builder()
                        .putString(MediaMetadata.METADATA_KEY_TITLE, title != null ? title : "Tune4me")
                        .putString(MediaMetadata.METADATA_KEY_ARTIST, artist != null ? artist : "")
                        .putString(MediaMetadata.METADATA_KEY_ALBUM, album != null ? album : "Tune4me");
                if (durationMs > 0) {
                    meta.putLong(MediaMetadata.METADATA_KEY_DURATION, durationMs);
                }
                mediaSession.setMetadata(meta.build());

                int state = playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
                PlaybackState playbackState = new PlaybackState.Builder()
                        .setActions(SUPPORTED_ACTIONS)
                        .setState(state, Math.max(0, positionMs), playing ? 1.0f : 0.0f, SystemClock.elapsedRealtime())
                        .build();
                mediaSession.setPlaybackState(playbackState);
            });
        }
    }
}
