package app.storklift;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

/**
 * Nagrywanie wideo natywnie (CameraX), jak aparat w Snapchacie: nie prosi o „audio focus”
 * i nie włącza trybu rozmowy, więc muzyka z innych aplikacji gra dalej.
 * record({facing, label}) otwiera ekran kamery i zwraca {path, dur, facing, audio} albo {cancelled, error}.
 */
@CapacitorPlugin(name = "StorkCam")
public class StorkCamPlugin extends Plugin {

    @PluginMethod
    public void record(PluginCall call) {
        Intent i = new Intent(getContext(), StorkCamActivity.class);
        i.putExtra("facing", call.getString("facing", "environment"));
        i.putExtra("label", call.getString("label", ""));
        startActivityForResult(call, i, "recResult");
    }

    @ActivityCallback
    private void recResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent d = result.getData();
        JSObject r = new JSObject();
        if (d != null && d.getStringExtra("facing") != null) r.put("facing", d.getStringExtra("facing"));
        if (result.getResultCode() == Activity.RESULT_OK && d != null && d.getStringExtra("path") != null) {
            r.put("path", d.getStringExtra("path"));
            r.put("dur", d.getLongExtra("dur", 0));
            r.put("audio", d.getBooleanExtra("audio", false));
        } else {
            r.put("cancelled", true);
            if (d != null && d.getStringExtra("error") != null) r.put("error", d.getStringExtra("error"));
        }
        call.resolve(r);
    }

    /** Usuwa plik nagrania po przeniesieniu go do aplikacji (tylko z folderu nagrań kamery). */
    @PluginMethod
    public void remove(PluginCall call) {
        String p = call.getString("path");
        if (p != null) {
            File f = new File(p);
            File dir = StorkCamActivity.outDir(getContext());
            File parent = f.getParentFile();
            if (parent != null && parent.getAbsolutePath().equals(dir.getAbsolutePath())) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
            }
        }
        call.resolve();
    }
}
