package com.titandoom.game;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Full-screen landscape WebView host for the game.
 *
 * The built game (Vite dist/) is packed into assets/www and served from a
 * virtual https origin through shouldInterceptRequest. That gives the page a
 * normal secure origin (ES modules and localStorage work) without enabling
 * file:// access. Any request outside that origin is refused, and navigation
 * away from it is blocked.
 *
 * The page gets five native calls on TitanDoomHost: exit(), for the main
 * menu's Exit button, tilt(), how the phone is held (TiltReader), and saveGet/savePut/saveRemove, a second copy of the
 * save in the app's private preferences (localStorage is flushed lazily and
 * can lose the last seconds when the app is swiped away). Only the game's own origin is ever loaded, so
 * nothing else can reach it.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/index.html";
    /** Largest save the page may store, in characters. */
    private static final int MAX_SAVE = 1_000_000;
    private static final Map<String, String> MIME = new HashMap<>();

    static {
        MIME.put("html", "text/html");
        MIME.put("js", "text/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg");
        MIME.put("jpeg", "image/jpeg");
        MIME.put("webp", "image/webp");
        MIME.put("svg", "image/svg+xml");
        MIME.put("ttf", "font/ttf");
        MIME.put("woff2", "font/woff2");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("ogg", "audio/ogg");
        MIME.put("wav", "audio/wav");
        MIME.put("txt", "text/plain");
    }

    private WebView web;
    private TiltReader tilt;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        tilt = new TiltReader(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);           // localStorage holds the save
        s.setAllowFileAccess(false);            // assets come through the interceptor only
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebViewClient(new AssetClient());
        web.addJavascriptInterface(new HostBridge(), "TitanDoomHost");

        setContentView(web);
        hideBars();
        if (state != null) web.restoreState(state);
        else web.loadUrl(START_URL);
    }

    /** Native calls the game may make. Keep this minimal. */
    private final class HostBridge {
        @JavascriptInterface
        public void exit() {
            runOnUiThread(MainActivity.this::finish);
        }

        @JavascriptInterface
        public String tilt() {
            return tilt.reading();
        }

        @JavascriptInterface
        public String saveGet(String key) {
            return validKey(key) ? saves().getString(key, null) : null;
        }

        @JavascriptInterface
        public void savePut(String key, String value) {
            if (validKey(key) && value != null && value.length() <= MAX_SAVE) saves().edit().putString(key, value).commit();
        }

        @JavascriptInterface
        public void saveRemove(String key) {
            if (validKey(key)) saves().edit().remove(key).commit();
        }

        private SharedPreferences saves() {
            return getSharedPreferences("saves", MODE_PRIVATE);
        }

        private boolean validKey(String key) {
            return key != null && key.matches("titandoom\\.[a-z.]{1,32}");
        }
    }

    /** Serves assets/www for the virtual origin and refuses everything else. */
    private final class AssetClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri url = req.getUrl();
            if (!"https".equals(url.getScheme()) || !HOST.equals(url.getHost())) return blocked();
            String path = url.getPath();
            if (path == null || path.equals("/")) path = "/index.html";
            if (path.contains("..")) return blocked();
            try {
                InputStream in = getAssets().open("www" + path);
                WebResourceResponse res = new WebResourceResponse(mimeOf(path), null, in);
                Map<String, String> headers = new HashMap<>();
                headers.put("Access-Control-Allow-Origin", "https://" + HOST);
                headers.put("X-Content-Type-Options", "nosniff");
                res.setResponseHeaders(headers);
                return res;
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                        new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            // Never leave the game's own origin.
            return !HOST.equals(req.getUrl().getHost());
        }
    }

    private static WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", null,
                new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeOf(String path) {
        int dot = path.lastIndexOf('.');
        String ext = dot >= 0 ? path.substring(dot + 1).toLowerCase() : "";
        String type = MIME.get(ext);
        return type != null ? type : "application/octet-stream";
    }

    private void hideBars() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    /** Back: the game pauses/resumes; it answers 'exit' when nothing is left to close. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.titanDoom ? window.titanDoom.back() : 'exit')", r -> {
            if (r != null && r.contains("exit")) finish();
        });
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.titanDoom && window.titanDoom.pause()", null);
        web.onPause();
        tilt.stop();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        tilt.start();
        hideBars();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }
}
