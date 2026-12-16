package app.storklift;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.OrientationEventListener;
import android.view.Surface;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.Preview;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.video.FallbackStrategy;
import androidx.camera.video.FileOutputOptions;
import androidx.camera.video.PendingRecording;
import androidx.camera.video.Quality;
import androidx.camera.video.QualitySelector;
import androidx.camera.video.Recorder;
import androidx.camera.video.Recording;
import androidx.camera.video.VideoCapture;
import androidx.camera.video.VideoRecordEvent;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.google.common.util.concurrent.ListenableFuture;
import java.io.File;
import java.util.Locale;

/**
 * Ekran kamery Storklift (pełny ekran). Nagrywa przez CameraX z mikrofonu w trybie „kamera”
 * (bez trybu rozmowy i bez zabierania dźwięku innym aplikacjom), plik MP4 w pamięci podręcznej aplikacji.
 * Wyjście z aplikacji albo „wstecz” w trakcie nagrywania kończy i zapisuje nagranie.
 */
public class StorkCamActivity extends AppCompatActivity {
    static File outDir(Context c) { return new File(c.getCacheDir(), "storkcam"); }

    private static final int RED = Color.parseColor("#E63946");
    private static final int RED_LIGHT = Color.parseColor("#FF6B76");

    private PreviewView preview;
    private ProcessCameraProvider provider;
    private VideoCapture<Recorder> videoCapture;
    private Recording recording;
    private boolean back = true, audio = false, finishing = false;
    private long t0 = 0;
    private File out;
    private TextView timeView, flipBtn;
    private View recInner;
    private FrameLayout recBtn;
    private OrientationEventListener orient;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (recording == null) return;
            long s = (System.currentTimeMillis() - t0) / 1000;
            timeView.setText(String.format(Locale.ROOT, "● %d:%02d", s / 60, s % 60));
            handler.postDelayed(this, 500);
        }
    };

    private final ActivityResultLauncher<String[]> perms = registerForActivityResult(
        new ActivityResultContracts.RequestMultiplePermissions(), res -> {
            if (has(Manifest.permission.CAMERA)) startCamera(); else done(null, 0, "perm");
        });

    private boolean has(String p) { return ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED; }
    private int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        back = !"user".equals(getIntent().getStringExtra("facing"));
        buildUi(getIntent().getStringExtra("label"));
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() { if (recording != null) stopRec(); else done(null, 0, null); }
        });
        orient = new OrientationEventListener(this) {
            @Override public void onOrientationChanged(int deg) {
                if (deg == ORIENTATION_UNKNOWN || videoCapture == null || recording != null) return;
                int rot = deg >= 45 && deg < 135 ? Surface.ROTATION_270 : deg >= 135 && deg < 225 ? Surface.ROTATION_180 : deg >= 225 && deg < 315 ? Surface.ROTATION_90 : Surface.ROTATION_0;
                videoCapture.setTargetRotation(rot);
            }
        };
        if (has(Manifest.permission.CAMERA) && has(Manifest.permission.RECORD_AUDIO)) startCamera();
        else perms.launch(new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO});
    }

    private void buildUi(String label) {
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        preview = new PreviewView(this);
        preview.setScaleType(PreviewView.ScaleType.FIT_CENTER);
        root.addView(preview, new FrameLayout.LayoutParams(-1, -1));

        FrameLayout ui = new FrameLayout(this);
        root.addView(ui, new FrameLayout.LayoutParams(-1, -1));

        // góra: zamknij, nazwa ćwiczenia, czas nagrania
        TextView close = roundText("✕", 44);
        close.setOnClickListener(v -> { if (recording != null) stopRec(); else done(null, 0, null); });
        FrameLayout.LayoutParams lpClose = new FrameLayout.LayoutParams(dp(44), dp(44), Gravity.TOP | Gravity.START);
        lpClose.setMargins(dp(12), dp(12), 0, 0);
        ui.addView(close, lpClose);

        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.VERTICAL);
        top.setGravity(Gravity.CENTER_HORIZONTAL);
        TextView lab = new TextView(this);
        lab.setText(label == null ? "" : label);
        lab.setTextColor(Color.WHITE);
        lab.setTextSize(15);
        lab.setTypeface(Typeface.DEFAULT_BOLD);
        lab.setGravity(Gravity.CENTER);
        lab.setShadowLayer(6, 0, 1, Color.BLACK);
        top.addView(lab);
        timeView = new TextView(this);
        timeView.setTextColor(RED_LIGHT);
        timeView.setTextSize(17);
        timeView.setTypeface(Typeface.DEFAULT_BOLD);
        timeView.setShadowLayer(6, 0, 1, Color.BLACK);
        timeView.setVisibility(View.INVISIBLE);
        top.addView(timeView);
        FrameLayout.LayoutParams lpTop = new FrameLayout.LayoutParams(-1, -2, Gravity.TOP);
        lpTop.setMargins(dp(64), dp(16), dp(64), 0);
        ui.addView(top, lpTop);

        // dół: zmiana kamery, duży czerwony przycisk nagrywania
        recBtn = new FrameLayout(this);
        GradientDrawable ring = new GradientDrawable();
        ring.setShape(GradientDrawable.OVAL);
        ring.setStroke(dp(4), Color.WHITE);
        recBtn.setBackground(ring);
        recInner = new View(this);
        recBtn.addView(recInner);
        setRecLook(false);
        recBtn.setContentDescription("Nagrywaj");
        recBtn.setEnabled(false);
        recBtn.setOnClickListener(v -> { if (recording != null) stopRec(); else startRec(); });
        FrameLayout.LayoutParams lpRec = new FrameLayout.LayoutParams(dp(78), dp(78), Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        lpRec.setMargins(0, 0, 0, dp(32));
        ui.addView(recBtn, lpRec);

        flipBtn = roundText("⟲", 52);
        flipBtn.setContentDescription("Zmień kamerę");
        flipBtn.setOnClickListener(v -> { if (recording == null) { back = !back; bindCamera(); } });
        FrameLayout.LayoutParams lpFlip = new FrameLayout.LayoutParams(dp(52), dp(52), Gravity.BOTTOM | Gravity.START);
        lpFlip.setMargins(dp(36), 0, 0, dp(45));
        ui.addView(flipBtn, lpFlip);

        // treść poza paskami systemowymi (Android 15 rysuje od krawędzi do krawędzi)
        ViewCompat.setOnApplyWindowInsetsListener(ui, (v, insets) -> {
            Insets b = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            v.setPadding(b.left, b.top, b.right, b.bottom);
            return insets;
        });
        setContentView(root);
    }

    private TextView roundText(String t, int sizeDp) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextColor(Color.WHITE);
        v.setTextSize(sizeDp > 48 ? 26 : 20);
        v.setGravity(Gravity.CENTER);
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.OVAL);
        bg.setColor(Color.argb(150, 0, 0, 0));
        v.setBackground(bg);
        return v;
    }

    private void setRecLook(boolean on) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(RED);
        int size;
        if (on) { d.setShape(GradientDrawable.RECTANGLE); d.setCornerRadius(dp(6)); size = dp(30); }
        else { d.setShape(GradientDrawable.OVAL); size = dp(58); }
        recInner.setBackground(d);
        recInner.setLayoutParams(new FrameLayout.LayoutParams(size, size, Gravity.CENTER));
        if (flipBtn != null) flipBtn.setAlpha(on ? 0.35f : 1f);
    }

    private void startCamera() {
        audio = has(Manifest.permission.RECORD_AUDIO);
        ListenableFuture<ProcessCameraProvider> f = ProcessCameraProvider.getInstance(this);
        f.addListener(() -> {
            try {
                provider = f.get();
                bindCamera();
            } catch (Exception e) {
                done(null, 0, "camera");
            }
        }, ContextCompat.getMainExecutor(this));
    }

    private void bindCamera() {
        if (provider == null || finishing) return;
        try {
            provider.unbindAll();
            Preview pv = new Preview.Builder().build();
            pv.setSurfaceProvider(preview.getSurfaceProvider());
            Recorder recorder = new Recorder.Builder()
                .setQualitySelector(QualitySelector.from(Quality.HD, FallbackStrategy.lowerQualityOrHigherThan(Quality.SD)))
                .build();
            videoCapture = VideoCapture.withOutput(recorder);
            CameraSelector sel = back ? CameraSelector.DEFAULT_BACK_CAMERA : CameraSelector.DEFAULT_FRONT_CAMERA;
            if (!provider.hasCamera(sel)) { back = !back; sel = back ? CameraSelector.DEFAULT_BACK_CAMERA : CameraSelector.DEFAULT_FRONT_CAMERA; }
            provider.bindToLifecycle(this, sel, pv, videoCapture);
            recBtn.setEnabled(true);
        } catch (Exception e) {
            done(null, 0, "camera");
        }
    }

    @SuppressLint("MissingPermission")
    private void startRec() {
        if (videoCapture == null || recording != null || finishing) return;
        File dir = outDir(this);
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        out = new File(dir, "rec-" + System.currentTimeMillis() + ".mp4");
        PendingRecording pr = videoCapture.getOutput().prepareRecording(this, new FileOutputOptions.Builder(out).build());
        // mikrofon jak w kamerze (CameraX: źródło CAMCORDER), bez audio focus: muzyka gra dalej
        if (audio && ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) pr = pr.withAudioEnabled();
        t0 = System.currentTimeMillis();
        recording = pr.start(ContextCompat.getMainExecutor(this), ev -> {
            if (ev instanceof VideoRecordEvent.Finalize) {
                VideoRecordEvent.Finalize fin = (VideoRecordEvent.Finalize) ev;
                long dur = fin.getRecordingStats().getRecordedDurationNanos() / 1_000_000L;
                recording = null;
                handler.removeCallbacks(tick);
                boolean ok = out != null && out.exists() && out.length() > 0
                    && (fin.getError() == VideoRecordEvent.Finalize.ERROR_NONE || fin.getError() == VideoRecordEvent.Finalize.ERROR_SOURCE_INACTIVE
                        || fin.getError() == VideoRecordEvent.Finalize.ERROR_FILE_SIZE_LIMIT_REACHED || fin.getError() == VideoRecordEvent.Finalize.ERROR_DURATION_LIMIT_REACHED
                        || fin.getError() == VideoRecordEvent.Finalize.ERROR_INSUFFICIENT_STORAGE);
                if (ok) done(out, dur, null);
                else { if (out != null) { //noinspection ResultOfMethodCallIgnored
                    out.delete(); } done(null, 0, "record"); }
            }
        });
        setRecLook(true);
        recBtn.setContentDescription("Zatrzymaj nagrywanie");
        timeView.setText("● 0:00");
        timeView.setVisibility(View.VISIBLE);
        handler.post(tick);
    }

    private void stopRec() {
        if (recording != null) {
            recBtn.setEnabled(false);
            try { recording.stop(); } catch (Exception ignored) { }
        }
    }

    private void done(File file, long dur, String error) {
        if (finishing) return;
        finishing = true;
        Intent r = new Intent();
        r.putExtra("facing", back ? "environment" : "user");
        if (file != null) {
            r.putExtra("path", file.getAbsolutePath());
            r.putExtra("dur", dur);
            r.putExtra("audio", audio);
            setResult(RESULT_OK, r);
        } else {
            if (error != null) r.putExtra("error", error);
            setResult(RESULT_CANCELED, r);
        }
        finish();
    }

    @Override protected void onResume() { super.onResume(); if (orient != null && orient.canDetectOrientation()) orient.enable(); }

    @Override
    protected void onPause() {
        super.onPause();
        if (orient != null) orient.disable();
        if (recording != null && !isChangingConfigurations()) stopRec(); // wyjście z aplikacji: kończymy i zapisujemy
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacks(tick);
        if (recording != null) { try { recording.stop(); } catch (Exception ignored) { } }
        super.onDestroy();
    }
}
