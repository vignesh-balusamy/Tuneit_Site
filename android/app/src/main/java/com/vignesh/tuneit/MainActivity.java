package com.vignesh.tuneit;

import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.speech.RecognizerIntent;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Locale;

public class MainActivity extends BridgeActivity {
    private MediaSession mediaSession;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private boolean hasAudioFocus = false;
    private ActivityResultLauncher<Intent> voiceLauncher;

    private static final long SUPPORTED_ACTIONS =
            PlaybackState.ACTION_PLAY |
            PlaybackState.ACTION_PAUSE |
            PlaybackState.ACTION_PLAY_PAUSE |
            PlaybackState.ACTION_SKIP_TO_NEXT |
            PlaybackState.ACTION_SKIP_TO_PREVIOUS |
            PlaybackState.ACTION_STOP;

    private final AudioManager.OnAudioFocusChangeListener focusChangeListener = focusChange -> {
        switch (focusChange) {
            case AudioManager.AUDIOFOCUS_LOSS:
                hasAudioFocus = false;
                dispatchToWeb("pause");
                break;
            case AudioManager.AUDIOFOCUS_LOSS_TRANSIENT:
                dispatchToWeb("pause");
                break;
            case AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK:
                dispatchToWeb("duck");
                break;
            case AudioManager.AUDIOFOCUS_GAIN:
                hasAudioFocus = true;
                dispatchToWeb("unduck");
                break;
        }
    };

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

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
                }
        );

        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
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
            @Override
            public void onPlay() {
                requestAudioFocus();
                dispatchToWeb("play");
            }

            @Override
            public void onPause() {
                dispatchToWeb("pause");
            }

            @Override
            public void onSkipToNext() {
                requestAudioFocus();
                dispatchToWeb("next");
            }

            @Override
            public void onSkipToPrevious() {
                requestAudioFocus();
                dispatchToWeb("prev");
            }

            @Override
            public void onStop() {
                dispatchToWeb("pause");
            }

            @Override
            public boolean onMediaButtonEvent(Intent mediaButtonIntent) {
                if (mediaButtonIntent != null) {
                    KeyEvent event = mediaButtonIntent.getParcelableExtra(Intent.EXTRA_KEY_EVENT);
                    if (event != null && event.getAction() == KeyEvent.ACTION_DOWN) {
                        int keyCode = event.getKeyCode();
                        if (keyCode == KeyEvent.KEYCODE_MEDIA_PLAY) {
                            requestAudioFocus();
                            dispatchToWeb("play");
                            return true;
                        } else if (keyCode == KeyEvent.KEYCODE_MEDIA_PAUSE) {
                            dispatchToWeb("pause");
                            return true;
                        } else if (keyCode == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || keyCode == KeyEvent.KEYCODE_HEADSETHOOK) {
                            requestAudioFocus();
                            dispatchToWeb("toggle");
                            return true;
                        } else if (keyCode == KeyEvent.KEYCODE_MEDIA_NEXT) {
                            requestAudioFocus();
                            dispatchToWeb("next");
                            return true;
                        } else if (keyCode == KeyEvent.KEYCODE_MEDIA_PREVIOUS) {
                            requestAudioFocus();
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

    private void requestAudioFocus() {
        if (audioManager == null) return;
        int result;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (audioFocusRequest == null) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build();
                audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(attrs)
                        .setAcceptsDelayedFocusGain(true)
                        .setOnAudioFocusChangeListener(focusChangeListener)
                        .build();
            }
            result = audioManager.requestAudioFocus(audioFocusRequest);
        } else {
            result = audioManager.requestAudioFocus(
                    focusChangeListener,
                    AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN
            );
        }
        hasAudioFocus = (result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED);
        if (mediaSession != null && !mediaSession.isActive()) {
            mediaSession.setActive(true);
        }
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
    public void onDestroy() {
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
            mediaSession = null;
        }
        if (audioManager != null && hasAudioFocus) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
                audioManager.abandonAudioFocusRequest(audioFocusRequest);
            } else {
                audioManager.abandonAudioFocus(focusChangeListener);
            }
        }
        super.onDestroy();
    }

    public class Tune4meNativeBridge {
        @JavascriptInterface
        public void claimBluetoothFocus() {
            runOnUiThread(() -> {
                requestAudioFocus();
                if (mediaSession != null) {
                    mediaSession.setActive(true);
                }
            });
        }

        // Keep screen on in low-power dimmed mode (off by default so screen sleeps normally)
        @JavascriptInterface
        public void setDrivingDimMode(final boolean enable) {
            runOnUiThread(() -> {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                if (enable) {
                    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    lp.screenBrightness = 0.08f; // Ultra-low 8% brightness for battery & night driving
                } else {
                    getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    lp.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
                }
                getWindow().setAttributes(lp);
            });
        }

        // Launch Android native voice recognizer (works offline/online, no extra permissions needed)
        @JavascriptInterface
        public void startVoiceCommand() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault());
                    intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Say: Next, Pause, Night Drive, Retro, or a song/artist...");
                    voiceLauncher.launch(intent);
                } catch (Exception e) {
                    dispatchVoiceResult("");
                }
            });
        }

        @JavascriptInterface
        public void updatePlayback(final String title, final String artist, final String album, final boolean playing, final long durationMs, final long positionMs) {
            runOnUiThread(() -> {
                if (mediaSession == null) return;
                if (playing) {
                    requestAudioFocus();
                    if (!mediaSession.isActive()) {
                        mediaSession.setActive(true);
                    }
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
