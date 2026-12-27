package com.darderdor.batagorslayer;

import android.app.Activity;
import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DisplayInsets")
public class DisplayInsetsPlugin extends Plugin {
    private double lastTop = -1;
    private double lastBottom = -1;
    private double lastLeft = -1;
    private double lastRight = -1;

    @Override
    public void load() {
        Activity activity = getActivity();
        if (activity == null) {
            return;
        }
        activity.runOnUiThread(() -> {
            View decorView = activity.getWindow().getDecorView();
            ViewCompat.setOnApplyWindowInsetsListener(decorView, (v, insets) -> {
                JSObject payload = extractInsetsDp(insets);
                emitIfChanged(payload);
                return ViewCompat.onApplyWindowInsets(v, insets);
            });
            ViewCompat.requestApplyInsets(decorView);
        });
    }

    @PluginMethod
    public void getInsets(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve(emptyInsets());
            return;
        }
        activity.runOnUiThread(() -> {
            View decorView = activity.getWindow().getDecorView();
            WindowInsetsCompat rootInsets = ViewCompat.getRootWindowInsets(decorView);
            if (rootInsets == null) {
                call.resolve(emptyInsets());
                return;
            }
            JSObject payload = extractInsetsDp(rootInsets);
            call.resolve(payload);
        });
    }

    private JSObject emptyInsets() {
        JSObject obj = new JSObject();
        obj.put("top", 0);
        obj.put("bottom", 0);
        obj.put("left", 0);
        obj.put("right", 0);
        return obj;
    }

    private JSObject extractInsetsDp(WindowInsetsCompat insets) {
        Insets cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
        Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
        Insets gestures = insets.getInsets(WindowInsetsCompat.Type.mandatorySystemGestures());
        float density = getContext().getResources().getDisplayMetrics().density;
        if (density <= 0f) {
            density = 1f;
        }

        double top = Math.max(cutout.top, bars.top) / density;
        double bottom = Math.max(cutout.bottom, Math.max(bars.bottom, gestures.bottom)) / density;
        double left = Math.max(cutout.left, bars.left) / density;
        double right = Math.max(cutout.right, bars.right) / density;

        JSObject obj = new JSObject();
        obj.put("top", top);
        obj.put("bottom", bottom);
        obj.put("left", left);
        obj.put("right", right);
        return obj;
    }

    private void emitIfChanged(JSObject payload) {
        double top = payload.optDouble("top", 0.0);
        double bottom = payload.optDouble("bottom", 0.0);
        double left = payload.optDouble("left", 0.0);
        double right = payload.optDouble("right", 0.0);
        if (
            Math.abs(top - lastTop) > 0.5 ||
            Math.abs(bottom - lastBottom) > 0.5 ||
            Math.abs(left - lastLeft) > 0.5 ||
            Math.abs(right - lastRight) > 0.5
        ) {
            lastTop = top;
            lastBottom = bottom;
            lastLeft = left;
            lastRight = right;
            notifyListeners("insetsChanged", payload);
        }
    }
}
