package app.stipsplus;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Stips++ for Android: stips.co.il itself (the web version), with the Stips++
 * add-on inside it, in an app that feels like one:
 *  - the add-on (assets/stips-plus.js, made by tools/build.js) runs in every
 *    Stips page before Stips's own scripts, as the browser add-on does;
 *  - the keyboard's GIF button and "Share to Stips++" put GIFs in posts;
 *  - export can save files and print (to PDF); links to other sites open outside;
 *  - its own splash, status bar in Stips's colors, back button, offline screen.
 *
 * Only stips.co.il gets the add-on and the bridge to the app ("StipsPlusNative").
 */
public class MainActivity extends Activity {

    static final String HOME = "https://stips.co.il/";
    static final Set<String> ORIGINS = new HashSet<>(Arrays.asList("https://stips.co.il", "https://www.stips.co.il"));
    /** Other sites the page may ask the app to read (GET, no cookies): picture pages and Tenor GIF pages. */
    static final Pattern READ = Pattern.compile("^https://(?:ibb\\.co|postimg\\.cc|api\\.streamable\\.com|(?:www\\.)?tenor\\.com)/[^\\s]*$");
    static final Pattern URL_IN_TEXT = Pattern.compile("https://[^\\s<>\"']+");
    static final int REQ_FILE = 1;
    static final int REQ_SAVE = 2;

    private final ExecutorService io = Executors.newCachedThreadPool();
    private FrameLayout root;
    private FrameLayout content;
    private View statusStrip;
    private StipsWebView web;
    private View splash;
    private View offline;
    private ProgressBar progress;
    private boolean addOnAtStart;
    private boolean ready;
    private boolean failed;
    private String pendingGif;
    private ValueCallback<Uri[]> filePick;
    private byte[] saveData;
    private WebView printWeb;
    private View fullscreen;
    private WebChromeClient.CustomViewCallback fullscreenDone;
    private int barColor;
    private int pageColor;
    private String addOn;
    private Updater updater;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        barColor = getColor(R.color.stips_green);
        pageColor = getColor(R.color.page);
        addOn = deviceInfo() + readAsset("stips-plus.js");
        updater = new Updater(this, io, this::updateStatus);
        buildViews();
        setupWeb();
        applyColors();

        if (saved != null && web.restoreState(saved) != null) {
            hideSplash();
        } else {
            Uri start = stipsLink(getIntent());
            web.loadUrl(start != null ? start.toString() : HOME);
        }
        takeShared(getIntent());
    }

    // ------------------------------------------------------------------ views ---

    private int dp(float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private void buildViews() {
        root = new FrameLayout(this);
        content = new FrameLayout(this);
        root.addView(content, new FrameLayout.LayoutParams(-1, -1));
        statusStrip = new View(this);
        root.addView(statusStrip, new FrameLayout.LayoutParams(-1, 0, Gravity.TOP));

        web = new StipsWebView(this);
        content.addView(web, new FrameLayout.LayoutParams(-1, -1));

        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        progress.setIndeterminate(false);
        progress.setProgressTintList(android.content.res.ColorStateList.valueOf(getColor(R.color.stips_green)));
        progress.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.TRANSPARENT));
        FrameLayout.LayoutParams pl = new FrameLayout.LayoutParams(-1, dp(3), Gravity.TOP);
        pl.topMargin = -dp(1);
        content.addView(progress, pl);
        progress.setVisibility(View.GONE);

        // offline screen
        LinearLayout off = new LinearLayout(this);
        off.setOrientation(LinearLayout.VERTICAL);
        off.setGravity(Gravity.CENTER);
        off.setBackgroundColor(getColor(R.color.page));
        off.setPadding(dp(32), dp(32), dp(32), dp(32));
        ImageView offIcon = new ImageView(this);
        offIcon.setImageResource(R.drawable.ic_launcher_foreground);
        offIcon.setColorFilter(getColor(R.color.stips_green));
        off.addView(offIcon, new LinearLayout.LayoutParams(dp(120), dp(120)));
        TextView t1 = new TextView(this);
        t1.setText(R.string.offline_title);
        t1.setTextSize(20);
        t1.setTextColor(getColor(R.color.text));
        t1.setGravity(Gravity.CENTER);
        off.addView(t1);
        TextView t2 = new TextView(this);
        t2.setText(R.string.offline_text);
        t2.setTextSize(15);
        t2.setTextColor(getColor(R.color.text));
        t2.setAlpha(0.7f);
        t2.setGravity(Gravity.CENTER);
        t2.setPadding(0, dp(6), 0, dp(20));
        off.addView(t2);
        Button retry = new Button(this);
        retry.setText(R.string.retry);
        retry.setTextColor(Color.WHITE);
        retry.setBackgroundTintList(android.content.res.ColorStateList.valueOf(getColor(R.color.stips_green)));
        retry.setOnClickListener(v -> {
            failed = false;
            offline.setVisibility(View.GONE);
            web.reload();
        });
        off.addView(retry, new LinearLayout.LayoutParams(-2, -2));
        offline = off;
        offline.setVisibility(View.GONE);
        content.addView(offline, new FrameLayout.LayoutParams(-1, -1));

        // our splash, until Stips has drawn its page
        FrameLayout sp = new FrameLayout(this);
        sp.setBackgroundColor(getColor(R.color.stips_green));
        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_launcher_foreground);
        sp.addView(mark, new FrameLayout.LayoutParams(dp(192), dp(192), Gravity.CENTER));
        splash = sp;
        root.addView(splash, new FrameLayout.LayoutParams(-1, -1));
        root.postDelayed(this::hideSplash, 10000);

        setContentView(root);

        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 35) {
            // Android 15+: the app draws under the bars, and makes room for them itself
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets ime = insets.getInsets(WindowInsets.Type.ime());
                content.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
                ViewGroup.LayoutParams lp = statusStrip.getLayoutParams();
                if (lp.height != bars.top) {
                    lp.height = bars.top;
                    statusStrip.setLayoutParams(lp);
                }
                return WindowInsets.CONSUMED;
            });
        }
        w.setBackgroundDrawable(null);
    }

    private void hideSplash() {
        if (splash == null || splash.getVisibility() != View.VISIBLE) return;
        splash.animate().alpha(0f).setDuration(220).withEndAction(() -> splash.setVisibility(View.GONE)).start();
    }

    /** The status bar in the color of Stips's top bar, the navigation bar in the page's. */
    @SuppressWarnings("deprecation")
    private void applyColors() {
        Window w = getWindow();
        root.setBackgroundColor(pageColor);
        statusStrip.setBackgroundColor(barColor);
        if (Build.VERSION.SDK_INT < 35) {
            w.setStatusBarColor(barColor);
            w.setNavigationBarColor(pageColor);
        }
        boolean lightBar = isLight(barColor);
        boolean lightPage = isLight(pageColor);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.setSystemBarsAppearance(lightBar ? WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS : 0, WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS);
                c.setSystemBarsAppearance(lightPage ? WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS : 0, WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
            }
        } else {
            View d = w.getDecorView();
            int f = d.getSystemUiVisibility();
            f = lightBar ? f | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : f & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            f = lightPage ? f | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : f & ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            d.setSystemUiVisibility(f);
        }
    }

    private static boolean isLight(int c) {
        double l = 0.2126 * Color.red(c) + 0.7152 * Color.green(c) + 0.0722 * Color.blue(c);
        return l > 170;
    }

    /** "rgb(9, 194, 134)" / "rgba(0, 0, 0, 0)" -> color, or null when see-through or not a color. */
    static Integer cssColor(String s) {
        if (s == null) return null;
        Matcher m = Pattern.compile("rgba?\\(\\s*(\\d+)[,\\s]+(\\d+)[,\\s]+(\\d+)(?:[,\\s/]+([\\d.]+))?").matcher(s);
        if (!m.find()) return null;
        if (m.group(4) != null && Double.parseDouble(m.group(4)) < 0.5) return null;
        return Color.rgb(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), Integer.parseInt(m.group(3)));
    }

    // -------------------------------------------------------------------- web ---

    @SuppressLint("SetJavaScriptEnabled")
    private void setupWeb() {
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setSupportMultipleWindows(false); // target=_blank and window.open go through shouldOverrideUrlLoading
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " StipsPlusApp/" + versionName());
        CookieManager.getInstance().setAcceptCookie(true);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setBackgroundColor(pageColor);

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "StipsPlusNative", ORIGINS, this::onPageMessage);
        }
        addOnAtStart = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT);
        if (addOnAtStart) WebViewCompat.addDocumentStartJavaScript(web, addOn, ORIGINS);

        web.setGifListener((link, title, picture) -> sendGif(link != null ? link.toString() : "", title, picture));

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                if (!req.isForMainFrame()) return false;
                Uri u = req.getUrl();
                if (isStips(u)) return false;
                openOutside(u);
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                ready = false;
                // an old WebView without document-start scripts: as early as it gets
                if (!addOnAtStart && isStips(Uri.parse(url))) view.evaluateJavascript(addOn, null);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progress.setVisibility(View.GONE);
                if (!failed) offline.setVisibility(View.GONE);
                root.postDelayed(MainActivity.this::hideSplash, 1500);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (!req.isForMainFrame()) return;
                failed = true;
                offline.setVisibility(View.VISIBLE);
                hideSplash();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int p) {
                progress.setProgress(p);
                progress.setVisibility(p < 100 ? View.VISIBLE : View.GONE);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (filePick != null) filePick.onReceiveValue(null);
                filePick = cb;
                try {
                    startActivityForResult(params.createIntent(), REQ_FILE);
                } catch (ActivityNotFoundException e) {
                    filePick = null;
                    return false;
                }
                return true;
            }

            @Override
            public void onShowCustomView(View view, CustomViewCallback done) {
                if (fullscreen != null) {
                    done.onCustomViewHidden();
                    return;
                }
                fullscreen = view;
                fullscreenDone = done;
                root.addView(view, new FrameLayout.LayoutParams(-1, -1));
                if (Build.VERSION.SDK_INT >= 30 && getWindow().getInsetsController() != null) {
                    getWindow().getInsetsController().hide(WindowInsets.Type.systemBars());
                }
            }

            @Override
            public void onHideCustomView() {
                if (fullscreen == null) return;
                root.removeView(fullscreen);
                fullscreen = null;
                if (fullscreenDone != null) fullscreenDone.onCustomViewHidden();
                fullscreenDone = null;
                if (Build.VERSION.SDK_INT >= 30 && getWindow().getInsetsController() != null) {
                    getWindow().getInsetsController().show(WindowInsets.Type.systemBars());
                }
            }
        });

        web.setDownloadListener((url, ua, disposition, mime, length) -> {
            Uri u = Uri.parse(url);
            if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) openOutside(u);
        });
    }

    static boolean isStips(Uri u) {
        if (u == null) return false;
        String host = u.getHost();
        return ("https".equals(u.getScheme()) || "http".equals(u.getScheme()))
                && ("stips.co.il".equals(host) || "www.stips.co.il".equals(host));
    }

    /** Links to other sites (and whatsapp:, mailto:, intent:) open in their apps. */
    private void openOutside(Uri u) {
        try {
            Intent i;
            if ("intent".equals(u.getScheme())) {
                i = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME);
                i.addCategory(Intent.CATEGORY_BROWSABLE);
                i.setComponent(null);
                i.setSelector(null);
            } else {
                i = new Intent(Intent.ACTION_VIEW, u);
                i.addCategory(Intent.CATEGORY_BROWSABLE);
            }
            startActivity(i);
        } catch (Exception e) {
            if ("intent".equals(u.getScheme())) {
                try {
                    String fallback = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME).getStringExtra("browser_fallback_url");
                    if (fallback != null && fallback.startsWith("https://")) {
                        openOutside(Uri.parse(fallback));
                        return;
                    }
                } catch (Exception ignored) {
                    // nothing else to try
                }
            }
            Toast.makeText(this, R.string.no_app, Toast.LENGTH_SHORT).show();
        }
    }

    // --------------------------------------------------- messages from the page ---

    private void onPageMessage(WebView view, WebMessageCompat msg, Uri origin, boolean mainFrame, JavaScriptReplyProxy reply) {
        if (!mainFrame || msg.getData() == null) return;
        try {
            JSONObject j = new JSONObject(msg.getData());
            switch (j.optString("t")) {
                case "ready":
                    ready = true;
                    hideSplash();
                    if (pendingGif != null) {
                        sendGif(pendingGif, "", "");
                        pendingGif = null;
                    }
                    break;
                case "colors": {
                    Integer bar = cssColor(j.optString("bar"));
                    Integer bg = cssColor(j.optString("bg"));
                    if (bar != null) barColor = bar;
                    if (bg != null) pageColor = bg;
                    applyColors();
                    break;
                }
                case "fetch":
                    readSite(j.optInt("id"), j.optString("url"), reply);
                    break;
                case "save":
                    saveFile(j.optString("name", "stips.txt"), j.optString("type", "application/octet-stream"), j.optString("data"));
                    break;
                case "print":
                    print(j.optString("html"));
                    break;
                case "update":
                    updater.start(j.optString("url"));
                    break;
                case "security-settings":
                    openSecuritySettings();
                    break;
                default:
                    break;
            }
        } catch (Exception ignored) {
            // not ours
        }
    }

    /** Reads a picture page / GIF page for the page (only the sites in READ, no cookies). */
    private void readSite(int id, String url, JavaScriptReplyProxy reply) {
        io.execute(() -> {
            int status = 0;
            String body = "";
            try {
                String at = url;
                for (int hop = 0; hop < 4 && READ.matcher(at).matches(); hop++) {
                    HttpURLConnection c = (HttpURLConnection) new URL(at).openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(10000);
                    c.setReadTimeout(15000);
                    c.setRequestProperty("User-Agent", web.getSettings().getUserAgentString());
                    c.setRequestProperty("Accept-Language", "he,en;q=0.8");
                    status = c.getResponseCode();
                    String next = c.getHeaderField("Location");
                    if (status >= 300 && status < 400 && next != null) {
                        at = new URL(new URL(at), next).toString();
                        c.disconnect();
                        status = 0;
                        continue;
                    }
                    if (status >= 200 && status < 300) body = readAll(c.getInputStream(), 400000);
                    c.disconnect();
                    break;
                }
            } catch (Exception e) {
                status = 0;
            }
            try {
                JSONObject r = new JSONObject();
                r.put("t", "fetch");
                r.put("id", id);
                r.put("status", status);
                r.put("body", body);
                String out = r.toString();
                runOnUiThread(() -> {
                    try {
                        reply.postMessage(out);
                    } catch (Exception ignored) {
                        // the page went away
                    }
                });
            } catch (Exception ignored) {
                // can't happen
            }
        });
    }

    private static String readAll(InputStream in, int max) throws java.io.IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0 && out.size() < max) out.write(buf, 0, n);
        in.close();
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }

    /** A GIF (from the keyboard or shared to the app) into the page's text box in use. */
    private void sendGif(String link, String title, String picture) {
        if (!ready || !isStips(Uri.parse(String.valueOf(web.getUrl())))) {
            if (!link.isEmpty()) pendingGif = link;
            return;
        }
        String js = "window.StipsGifs && window.StipsGifs.gifFromOutside(" + JSONObject.quote(link) + "," + JSONObject.quote(title) + "," + JSONObject.quote(picture == null ? "" : picture) + ")";
        web.evaluateJavascript(js, null);
    }

    // ------------------------------------------------------- export: save, print ---

    private void saveFile(String name, String type, String data) {
        try {
            saveData = Base64.decode(data, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            return;
        }
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType(type.isEmpty() ? "application/octet-stream" : type);
        i.putExtra(Intent.EXTRA_TITLE, name.replaceAll("[\\\\/:*?\"<>|]", "_"));
        try {
            startActivityForResult(i, REQ_SAVE);
        } catch (ActivityNotFoundException e) {
            saveData = null;
            Toast.makeText(this, R.string.save_failed, Toast.LENGTH_SHORT).show();
        }
    }

    /** Export's "PDF": Android's print screen, where "Save as PDF" is one of the printers. */
    @SuppressLint("SetJavaScriptEnabled")
    private void print(String html) {
        WebView p = new WebView(this);
        p.getSettings().setJavaScriptEnabled(false);
        p.getSettings().setAllowFileAccess(false);
        p.setWebViewClient(new WebViewClient() {
            private boolean done;

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return true; // nothing to follow in a printout
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (done) return;
                done = true;
                view.postDelayed(() -> {
                    PrintManager pm = getSystemService(PrintManager.class);
                    if (pm != null) pm.print("Stips++", view.createPrintDocumentAdapter("Stips++"), new PrintAttributes.Builder().build());
                }, 600);
            }
        });
        printWeb = p; // kept until the next print, so it isn't collected while printing
        p.loadDataWithBaseURL(HOME, html, "text/html", "utf-8", null);
    }

    @Override
    protected void onActivityResult(int req, int result, Intent data) {
        super.onActivityResult(req, result, data);
        if (req == REQ_FILE) {
            if (filePick != null) filePick.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            filePick = null;
        } else if (req == REQ_SAVE) {
            byte[] bytes = saveData;
            saveData = null;
            if (result != RESULT_OK || data == null || data.getData() == null || bytes == null) return;
            try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                if (out == null) throw new java.io.IOException("no stream");
                out.write(bytes);
                Toast.makeText(this, R.string.saved, Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, R.string.save_failed, Toast.LENGTH_SHORT).show();
            }
        }
    }

    // -------------------------------------------------------------- intents ---

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (updater.onResult(intent)) return; // Android's installer, about an update
        setIntent(intent);
        Uri u = stipsLink(intent);
        if (u != null) web.loadUrl(u.toString());
        takeShared(intent);
    }

    private static Uri stipsLink(Intent i) {
        if (i == null || !Intent.ACTION_VIEW.equals(i.getAction())) return null;
        Uri u = i.getData();
        return isStips(u) ? u : null;
    }

    /** "Share" to Stips++: a GIF link goes into the text box in use (or the next one opened). */
    private void takeShared(Intent i) {
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return;
        String text = i.getStringExtra(Intent.EXTRA_TEXT);
        if (text == null) return;
        Matcher m = URL_IN_TEXT.matcher(text);
        if (!m.find()) return;
        String link = m.group();
        i.setAction(null); // once
        if (ready) sendGif(link, "", "");
        else pendingGif = link;
    }

    /** What the page needs to know about the phone (updates.js: Samsung's Auto Blocker). */
    private static String deviceInfo() {
        try {
            JSONObject d = new JSONObject();
            d.put("samsung", "samsung".equalsIgnoreCase(Build.MANUFACTURER));
            d.put("sdk", Build.VERSION.SDK_INT);
            return "window.__stxDevice=" + d + ";";
        } catch (Exception e) {
            return "";
        }
    }

    /** Android's security settings (on Samsung phones, where Auto Blocker is). */
    private void openSecuritySettings() {
        for (String action : new String[] {android.provider.Settings.ACTION_SECURITY_SETTINGS, android.provider.Settings.ACTION_SETTINGS}) {
            try {
                startActivity(new Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return;
            } catch (Exception ignored) {
                // the next one
            }
        }
    }

    /** How the update goes, for the bar in the page (updates.js). */
    private void updateStatus(String st) {
        if (web == null) return;
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('stx:update-status',{detail:" + JSONObject.quote(st) + "}))", null);
    }

    // ----------------------------------------------------------------- misc ---

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (fullscreen != null) {
            web.getWebChromeClient().onHideCustomView();
        } else if (web.canGoBack()) {
            web.goBack();
        } else {
            moveTaskToBack(true); // like other apps: Stips stays where it was
        }
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        applyColors();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onPause() {
        web.onPause();
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        io.shutdownNow();
        if (printWeb != null) printWeb.destroy();
        web.destroy();
        super.onDestroy();
    }

    private String versionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "0";
        }
    }

    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name)) {
            return readAll(in, Integer.MAX_VALUE);
        } catch (Exception e) {
            return "";
        }
    }
}
