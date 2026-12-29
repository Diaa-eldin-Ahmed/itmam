package app.itmam.qada;

import android.graphics.Color;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SystemBarsTheme")
public class SystemBarsPlugin extends Plugin {

    @PluginMethod
    public void setTheme(PluginCall call) {
        Boolean isDarkObj = call.getBoolean("isDark", false);
        boolean isDark = Boolean.TRUE.equals(isDarkObj);
        String statusHex = call.getString("statusColor", isDark ? "#221B26" : "#FFFFFF");
        String navHex = call.getString("navColor", isDark ? "#28202E" : "#FFFFFF");

        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            try {
                window.setStatusBarColor(Color.parseColor(statusHex));
                window.setNavigationBarColor(Color.parseColor(navHex));
            } catch (IllegalArgumentException ignored) {
            }
            WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(window, window.getDecorView());
            if (controller != null) {
                controller.setAppearanceLightStatusBars(!isDark);
                controller.setAppearanceLightNavigationBars(!isDark);
            }
            call.resolve();
        });
    }
}
