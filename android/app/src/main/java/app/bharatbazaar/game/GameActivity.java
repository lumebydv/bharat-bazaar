package app.bharatbazaar.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;

import com.google.android.gms.auth.api.identity.AuthorizationClient;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.ClearTokenRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;

import org.json.JSONObject;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Locale;

/** The whole app: one full screen that shows the game, which is packed inside, and four things only Android can do for it. */
public class GameActivity extends ComponentActivity {
    private static final String HOST = WebViewAssetLoader.DEFAULT_DOMAIN;
    private static final String START = "https://" + HOST + "/game/index.html";
    private static final String DRIVE = "https://www.googleapis.com/auth/drive.appdata";

    private FrameLayout root;
    private WebView web;
    private Insets safe = Insets.NONE;
    private ValueCallback<Uri[]> picking;
    private String toSave, lastToken;

    private final ActivityResultLauncher<IntentSenderRequest> consent = registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), r -> {
        if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null) { answer(null, "cancelled"); return; }
        try { got(Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(r.getData())); } catch (Exception e) { answer(null, e.getMessage()); }
    });
    private final ActivityResultLauncher<String[]> open = registerForActivityResult(new ActivityResultContracts.OpenDocument(), u -> {
        if (picking != null) picking.onReceiveValue(u == null ? null : new Uri[]{u});
        picking = null;
    });
    private final ActivityResultLauncher<String> create = registerForActivityResult(new ActivityResultContracts.CreateDocument("application/octet-stream"), u -> {
        String data = toSave;
        toSave = null;
        if (u == null || data == null) return;
        try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
            if (o == null) throw new IOException("no stream");
            o.write(data.getBytes(StandardCharsets.UTF_8));
            say(R.string.saved);
        } catch (IOException | SecurityException e) { say(R.string.not_saved); }
    });

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        root = new FrameLayout(this);
        root.setBackgroundResource(R.color.sky);
        setContentView(root);
        hideBars();
        // round corners, notches and the keyboard: the game keeps its buttons clear of them
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, w) -> {
            Insets in = w.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            int keys = w.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            boolean typing = keys > 0;
            root.setPadding(0, 0, 0, keys);
            safe = typing ? Insets.of(in.left, in.top, in.right, 0) : in;
            tellInsets();
            return WindowInsetsCompat.CONSUMED;
        });
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (web == null) { finish(); return; }
                // the game closes a page or a card first. On the bare map, Back leaves without ending anything
                web.evaluateJavascript("!!(window.__back && window.__back())", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
            }
        });
        if (tooOld()) {
            TextView t = new TextView(this);
            int p = Math.round(32 * getResources().getDisplayMetrics().density);
            t.setPadding(p, p * 3, p, p);
            t.setTextSize(20);
            t.setTextColor(Color.BLACK);
            t.setText(R.string.webview_old);
            root.addView(t);
            return;
        }
        show();
    }

    private boolean tooOld() {
        PackageInfo p = WebViewCompat.getCurrentWebViewPackage(this);
        if (p == null || p.versionName == null) return false;
        try { return Integer.parseInt(p.versionName.split("\\.")[0]) < 84; } catch (NumberFormatException e) { return false; }
    }

    // only the game's own files are ever shown here, so giving the page these few abilities is safe
    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void show() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.sky));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setLongClickable(true);
        web.setOnLongClickListener(v -> true);
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setSupportZoom(false);
        s.setTextZoom(Math.round(100 * Math.min(1.15f, Math.max(1f, getResources().getConfiguration().fontScale))));
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        WebViewAssetLoader files = new WebViewAssetLoader.Builder().addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return files.shouldInterceptRequest(r.getUrl()); }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { say(R.string.no_app); }
                return true;
            }

            @Override
            public void onPageFinished(WebView v, String url) { tellInsets(); }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // Android took the memory back. The company was saved, so start the page again
                root.removeView(v);
                v.destroy();
                web = null;
                if (!isFinishing()) show();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null);
                picking = cb;
                try { open.launch(new String[]{"*/*"}); } catch (ActivityNotFoundException e) { picking = null; say(R.string.no_app); return false; }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "BazaarApp");
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl(START);
    }

    private void hideBars() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }

    private void tellInsets() {
        if (web == null) return;
        float d = getResources().getDisplayMetrics().density;
        web.evaluateJavascript(String.format(Locale.ROOT, "(function(s){s.setProperty('--st','%.1fpx');s.setProperty('--sb','%.1fpx');s.setProperty('--sl','%.1fpx');s.setProperty('--sr','%.1fpx')})(document.documentElement.style)", safe.top / d, safe.bottom / d, safe.left / d, safe.right / d), null);
    }

    @Override
    public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) hideBars(); }

    @Override
    protected void onPause() {
        // the page hears that it is hidden, saves, and falls silent before its clocks stop
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() { super.onResume(); if (web != null) web.onResume(); }

    @Override
    protected void onDestroy() {
        if (web != null) { root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }

    private void say(int text) { Toast.makeText(this, text, Toast.LENGTH_SHORT).show(); }

    // ---------- Google: a one-hour key to a private folder in the player's own Drive. No password ever passes through here
    private void ask(boolean quiet) {
        AuthorizationClient c = Identity.getAuthorizationClient(this);
        AuthorizationRequest q = AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope(DRIVE))).build();
        c.authorize(q).addOnSuccessListener(this, r -> {
            if (!r.hasResolution()) { got(r); return; }
            if (quiet || r.getPendingIntent() == null) { answer(null, "cancelled"); return; }
            consent.launch(new IntentSenderRequest.Builder(r.getPendingIntent().getIntentSender()).build());
        }).addOnFailureListener(this, e -> answer(null, e.getMessage()));
    }

    private void got(AuthorizationResult r) { lastToken = r.getAccessToken(); answer(lastToken, lastToken == null ? "cancelled" : null); }

    private void answer(String token, String error) {
        if (web == null) return;
        String t = token == null ? "null" : JSONObject.quote(token), e = error == null ? "null" : JSONObject.quote(error);
        web.evaluateJavascript("window.__google && window.__google(" + t + "," + e + ")", null);
    }

    private void forget(Runnable next) {
        if (lastToken == null) { if (next != null) next.run(); return; }
        String t = lastToken;
        lastToken = null;
        Identity.getAuthorizationClient(this).clearToken(ClearTokenRequest.builder().setToken(t).build()).addOnCompleteListener(this, x -> { if (next != null) next.run(); });
    }

    /** What the page can ask for. Calls arrive on another thread. */
    private final class Bridge {
        // the page asks again only when the last key has run out, so drop that one first
        @JavascriptInterface
        public void signIn(boolean quiet) { runOnUiThread(() -> forget(() -> ask(quiet))); }

        @JavascriptInterface
        public void signOut() { runOnUiThread(() -> forget(null)); }

        @JavascriptInterface
        public void saveFile(String name, String data) {
            runOnUiThread(() -> {
                toSave = data;
                try { create.launch(name); } catch (ActivityNotFoundException e) { toSave = null; say(R.string.no_app); }
            });
        }
    }
}
