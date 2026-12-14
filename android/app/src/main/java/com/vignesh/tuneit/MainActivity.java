package com.vignesh.tuneit;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.ToneGenerator;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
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
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.RecognitionListener;
import org.vosk.android.SpeechService;
import org.vosk.android.StorageService;

import java.util.ArrayList;
import java.util.Locale;

public class MainActivity extends BridgeActivity implements RecognitionListener {
    private MediaSession mediaSession;
    private AudioManager audioManager;
    private ActivityResultLauncher<String> audioPermLauncher;

    // True Offline Vosk Wake-Word Engine ("Hey Tune" / "OK Tune" / "Tune for me")
    // Runs on raw AudioRecord: ZERO Google "tu-dum" chimes, ZERO audio-focus stealing while music plays!
    private static final String WAKE_GRAMMAR =
            "[\"hey tune\", \"ok tune\", \"hi tune\", \"tune for me\", \"hey tune for me\", \"[unk]\"]";
    private Model voskModel;
    private SpeechService voskSpeechService;
    private boolean voskLoading = false;
    private boolean handsFreeEnabled = false;
    private long lastWakeTriggerMs = 0L;

    // Headless 1-shot command recognizer (NO Google popup dialog, auto-closes cleanly, never sticks on "Try again")
    private SpeechRecognizer commandRecognizer;
    private boolean commandListening = false;
    private boolean pendingOneShotAfterPerm = false;
    private Runnable commandTimeoutRunnable;

    // Crisp spoken confirmation ("Playing next song", "Volume up", etc.)
    private TextToSpeech tts;
    private boolean ttsReady = false;

    private int preMuteVolume = -1;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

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

        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                int langRes = tts.setLanguage(new Locale("en", "IN"));
                if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                    tts.setLanguage(Locale.US);
                }
                tts.setSpeechRate(1.08f);
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String utteranceId) {}
                    @Override
                    public void onDone(String utteranceId) {
                        // Resume silent Vosk wake-word cleanly AFTER Tune4me finishes speaking
                        if (handsFreeEnabled && !commandListening) {
                            mainHandler.postDelayed(() -> resumeVoskWakeWord(), 300);
                        }
                    }
                    @Override
                    public void onError(String utteranceId) {
                        if (handsFreeEnabled && !commandListening) {
                            mainHandler.postDelayed(() -> resumeVoskWakeWord(), 300);
                        }
                    }
                });
                ttsReady = true;
            }
        });

        audioPermLauncher = registerForActivityResult(
                new ActivityResultContracts.RequestPermission(),
                granted -> {
                    if (granted) {
                        if (pendingOneShotAfterPerm) {
                            pendingOneShotAfterPerm = false;
                            startHeadlessOneShotCommand();
                        }
                        if (handsFreeEnabled) {
                            initAndStartVoskWakeWord();
                        }
                    } else {
                        pendingOneShotAfterPerm = false;
                        handsFreeEnabled = false;
                        dispatchHandsFreeStatus(false, "Allow Mic permission for Hey Tune");
                    }
                }
        );

        ActivityResultLauncher<String[]> locationPermLauncher = registerForActivityResult(
                new ActivityResultContracts.RequestMultiplePermissions(),
                result -> {}
        );
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION)
                != PackageManager.PERMISSION_GRANTED) {
            locationPermLauncher.launch(new String[] {
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
            });
        }

        setupNativeMediaSession();

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            WebSettings settings = webView.getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
            webView.addJavascriptInterface(new Tune4meNativeBridge(), "Tune4meNative");
        }
    }

    private void setupNativeMediaSession() {
        mediaSession = new MediaSession(this, "Tune4meMediaSession");
        mediaSession.setFlags(
                MediaSession.FLAG_HANDLES_MEDIA_BUTTONS |
                MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS
        );

        mediaSession.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { dispatchToWeb("play"); }
            @Override public void onPause() { dispatchToWeb("pause"); }
            @Override public void onSkipToNext() { dispatchToWeb("next"); }
            @Override public void onSkipToPrevious() { dispatchToWeb("prev"); }
            @Override public void onStop() { dispatchToWeb("pause"); }

            @Override
            public boolean onMediaButtonEvent(Intent mediaButtonIntent) {
                if (mediaButtonIntent != null) {
                    KeyEvent event = mediaButtonIntent.getParcelableExtra(Intent.EXTRA_KEY_EVENT);
                    if (event != null && event.getAction() == KeyEvent.ACTION_DOWN) {
                        int keyCode = event.getKeyCode();
                        if (keyCode == KeyEvent.KEYCODE_MEDIA_PLAY) { dispatchToWeb("play"); return true; }
                        if (keyCode == KeyEvent.KEYCODE_MEDIA_PAUSE) { dispatchToWeb("pause"); return true; }
                        if (keyCode == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || keyCode == KeyEvent.KEYCODE_HEADSETHOOK) { dispatchToWeb("toggle"); return true; }
                        if (keyCode == KeyEvent.KEYCODE_MEDIA_NEXT) { dispatchToWeb("next"); return true; }
                        if (keyCode == KeyEvent.KEYCODE_MEDIA_PREVIOUS) { dispatchToWeb("prev"); return true; }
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
    // OFFLINE VOSK WAKE-WORD ("HEY TUNE")
    // ==========================================
    private void initAndStartVoskWakeWord() {
        runOnUiThread(() -> {
            if (!handsFreeEnabled) return;
            if (voskModel != null) {
                startVoskService();
                return;
            }
            if (voskLoading) return;
            voskLoading = true;
            dispatchHandsFreeStatus(true, "Loading offline \"Hey Tune\"...");
            StorageService.unpack(
                    this,
                    "vosk-model-en-in",
                    "vosk-model-en-in",
                    model -> {
                        voskLoading = false;
                        voskModel = model;
                        if (handsFreeEnabled && !commandListening) {
                            startVoskService();
                        }
                    },
                    exception -> {
                        voskLoading = false;
                        handsFreeEnabled = false;
                        dispatchHandsFreeStatus(false, "Hey Tune init failed — tap Mic");
                    }
            );
        });
    }

    private void startVoskService() {
        runOnUiThread(() -> {
            if (!handsFreeEnabled || voskModel == null || commandListening) return;
            try {
                if (voskSpeechService != null) {
                    voskSpeechService.stop();
                    voskSpeechService.shutdown();
                    voskSpeechService = null;
                }
                Recognizer rec = new Recognizer(voskModel, 16000.0f, WAKE_GRAMMAR);
                voskSpeechService = new SpeechService(rec, 16000.0f);
                voskSpeechService.startListening(this);
                dispatchHandsFreeStatus(true, "✓ Say \"Hey Tune\" anytime");
            } catch (Exception e) {
                handsFreeEnabled = false;
                dispatchHandsFreeStatus(false, "Mic busy — tap Hey Tune to retry");
            }
        });
    }

    private void releaseVoskMic() {
        // CRITICAL for Samsung S24 / Android 14+: setPause(true) keeps AudioRecord open & locked,
        // which blocks SpeechRecognizer from hearing anything! We must stop() & shutdown() SpeechService
        // to release the mic hardware (voskModel stays cached in RAM so restart takes <20ms).
        if (voskSpeechService != null) {
            try { voskSpeechService.stop(); } catch (Exception ignored) {}
            try { voskSpeechService.shutdown(); } catch (Exception ignored) {}
            voskSpeechService = null;
        }
    }

    private void resumeVoskWakeWord() {
        if (!handsFreeEnabled || commandListening) return;
        if (voskSpeechService == null && voskModel != null) {
            startVoskService();
        }
    }

    private void stopVoskWakeWord() {
        runOnUiThread(() -> {
            handsFreeEnabled = false;
            releaseVoskMic();
        });
    }

    private void checkVoskHypothesis(String jsonStr) {
        if (!handsFreeEnabled || commandListening || jsonStr == null) return;
        String lower = jsonStr.toLowerCase(Locale.US);
        boolean matched = lower.contains("hey tune")
                || lower.contains("ok tune")
                || lower.contains("hi tune")
                || lower.contains("tune for me");
        if (!matched) return;

        long now = SystemClock.elapsedRealtime();
        if (now - lastWakeTriggerMs < 2500L) return;
        lastWakeTriggerMs = now;

        // Release Vosk mic hardware completely, chime once, then start 1-shot command recognizer after 200ms!
        releaseVoskMic();
        runOnUiThread(() -> {
            playTone("wake");
            dispatchGesture("wake_word_ready");
            mainHandler.postDelayed(this::startHeadlessOneShotCommand, 200L);
        });
    }

    @Override public void onPartialResult(String hypothesis) { checkVoskHypothesis(hypothesis); }
    @Override public void onResult(String hypothesis) { checkVoskHypothesis(hypothesis); }
    @Override public void onFinalResult(String hypothesis) { checkVoskHypothesis(hypothesis); }
    @Override
    public void onError(Exception exception) {
        if (handsFreeEnabled && !commandListening) {
            mainHandler.postDelayed(this::startVoskService, 1200);
        }
    }
    @Override public void onTimeout() {}

    // ==========================================
    // HEADLESS 1-SHOT COMMAND RECOGNIZER (NO STUCK POPUP!)
    // ==========================================
    private void startHeadlessOneShotCommand() {
        runOnUiThread(() -> {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                    != PackageManager.PERMISSION_GRANTED) {
                pendingOneShotAfterPerm = true;
                audioPermLauncher.launch(Manifest.permission.RECORD_AUDIO);
                return;
            }
            if (commandListening) return;
            commandListening = true;

            // If Vosk still holds mic (e.g. user tapped Mic button while Hey Tune is ON), release it first
            if (voskSpeechService != null) {
                releaseVoskMic();
                mainHandler.postDelayed(this::beginCommandRecognitionNow, 200L);
            } else {
                beginCommandRecognitionNow();
            }
        });
    }

    private void beginCommandRecognitionNow() {
        if (!commandListening) return;
        destroyCommandRecognizer();

        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            finishOneShotCommand("");
            return;
        }

        try {
            commandRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            commandRecognizer.setRecognitionListener(new android.speech.RecognitionListener() {
                @Override
                public void onReadyForSpeech(Bundle params) {
                    dispatchGesture("command_mic_ready");
                }
                @Override public void onBeginningOfSpeech() {}
                @Override public void onRmsChanged(float rmsdB) {}
                @Override public void onBufferReceived(byte[] buffer) {}
                @Override public void onEndOfSpeech() {}
                @Override public void onPartialResults(Bundle partialResults) {}
                @Override public void onEvent(int eventType, Bundle params) {}

                @Override
                public void onResults(Bundle results) {
                    String spoken = "";
                    if (results != null) {
                        ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        if (matches != null && !matches.isEmpty()) {
                            spoken = matches.get(0);
                        }
                    }
                    finishOneShotCommand(spoken);
                }

                @Override
                public void onError(int error) {
                    finishOneShotCommand("");
                }
            });

            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag());
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1000L);
            commandRecognizer.startListening(intent);

            // Hard 7-second safety timeout so listening ALWAYS closes automatically
            commandTimeoutRunnable = () -> {
                if (commandListening) {
                    finishOneShotCommand("");
                }
            };
            mainHandler.postDelayed(commandTimeoutRunnable, 7000L);
        } catch (Exception e) {
            finishOneShotCommand("");
        }
    }

    private void destroyCommandRecognizer() {
        if (commandTimeoutRunnable != null) {
            mainHandler.removeCallbacks(commandTimeoutRunnable);
            commandTimeoutRunnable = null;
        }
        if (commandRecognizer != null) {
            try { commandRecognizer.cancel(); } catch (Exception ignored) {}
            try { commandRecognizer.destroy(); } catch (Exception ignored) {}
            commandRecognizer = null;
        }
    }

    private void finishOneShotCommand(String spoken) {
        if (!commandListening) return;
        commandListening = false;
        destroyCommandRecognizer();
        dispatchVoiceResult(spoken != null ? spoken : "");
        // Resume silent Vosk wake-word waiting for next "Hey Tune"
        // (if TTS speaks, UtteranceProgressListener will also resume cleanly right after speech ends)
        if (handsFreeEnabled) {
            mainHandler.postDelayed(() -> {
                if (!commandListening && (tts == null || !tts.isSpeaking())) {
                    resumeVoskWakeWord();
                }
            }, 900L);
        }
    }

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
            if (code == KeyEvent.KEYCODE_MEDIA_NEXT) { dispatchToWeb("next"); return true; }
            if (code == KeyEvent.KEYCODE_MEDIA_PREVIOUS) { dispatchToWeb("prev"); return true; }
            if (code == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE) { dispatchToWeb("toggle"); return true; }
            if (code == KeyEvent.KEYCODE_MEDIA_PLAY) { dispatchToWeb("play"); return true; }
            if (code == KeyEvent.KEYCODE_MEDIA_PAUSE) { dispatchToWeb("pause"); return true; }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onDestroy() {
        destroyCommandRecognizer();
        stopVoskWakeWord();
        if (tts != null) {
            try { tts.stop(); tts.shutdown(); } catch (Exception ignored) {}
            tts = null;
        }
        if (voskModel != null) {
            try { voskModel.close(); } catch (Exception ignored) {}
            voskModel = null;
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
            return "3.3";
        }

        @JavascriptInterface
        public void openMapsNavigation(final String destination, final boolean isNearbySearch) {
            runOnUiThread(() -> {
                if (destination == null || destination.trim().isEmpty()) return;
                String encoded = Uri.encode(destination.trim());
                try {
                    Uri uri = isNearbySearch
                            ? Uri.parse("geo:0,0?q=" + encoded)
                            : Uri.parse("google.navigation:q=" + encoded + "&mode=d");
                    Intent mapIntent = new Intent(Intent.ACTION_VIEW, uri);
                    mapIntent.setPackage("com.google.android.apps.maps");
                    mapIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    if (mapIntent.resolveActivity(getPackageManager()) != null) {
                        startActivity(mapIntent);
                        return;
                    }
                } catch (Exception ignored) {}

                try {
                    String webUrl = isNearbySearch
                            ? "https://www.google.com/maps/search/?api=1&query=" + encoded
                            : "https://www.google.com/maps/dir/?api=1&destination=" + encoded + "&travelmode=driving";
                    Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(webUrl));
                    fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(fallback);
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void speakConfirmation(final String message) {
            runOnUiThread(() -> {
                if (!ttsReady || tts == null || message == null || message.trim().isEmpty()) return;
                releaseVoskMic();
                Bundle params = new Bundle();
                params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 0.85f);
                tts.speak(message.trim(), TextToSpeech.QUEUE_FLUSH, params, "tune4me_ack_" + SystemClock.elapsedRealtime());
            });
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
                    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, Math.min(max, cur + step), AudioManager.FLAG_SHOW_UI);
                } else if ("down".equals(action)) {
                    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, Math.max(0, cur - step), AudioManager.FLAG_SHOW_UI);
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
                audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round((clamped / 100.0f) * max), AudioManager.FLAG_SHOW_UI);
            });
        }

        @JavascriptInterface
        public void setWaveGesturesEnabled(final boolean enable) {}

        @JavascriptInterface
        public void setHandsFreeWakeWord(final boolean enable) {
            runOnUiThread(() -> {
                if (!enable) {
                    destroyCommandRecognizer();
                    commandListening = false;
                    stopVoskWakeWord();
                    dispatchHandsFreeStatus(false, "Hey Tune Off");
                    return;
                }
                handsFreeEnabled = true;
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                        != PackageManager.PERMISSION_GRANTED) {
                    audioPermLauncher.launch(Manifest.permission.RECORD_AUDIO);
                } else {
                    initAndStartVoskWakeWord();
                }
            });
        }

        @JavascriptInterface
        public void playFeedbackTone(final String kind) {
            runOnUiThread(() -> playTone(kind));
        }

        @JavascriptInterface
        public void startVoiceCommand() {
            startHeadlessOneShotCommand();
        }

        @JavascriptInterface
        public void updatePlayback(final String title, final String artist, final String album, final boolean playing, final long durationMs, final long positionMs) {
            runOnUiThread(() -> {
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
