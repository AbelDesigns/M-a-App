package com.abeldesigns.mia;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "MiaWidgets")
public class MiaWidgetsPlugin extends Plugin {

    @PluginMethod
    public void refreshWidgets(PluginCall call) {
        MiaStorageHelper.notifyAllWidgets(getContext());
        call.resolve();
    }
}
