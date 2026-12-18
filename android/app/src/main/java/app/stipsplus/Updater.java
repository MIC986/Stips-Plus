package app.stipsplus;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.function.Consumer;
import java.util.regex.Pattern;

/**
 * Updates the app from its GitHub releases, when the user taps "עדכון" in the page.
 *
 *  - downloads only https://github.com/MIC986/Stips-Plus/releases/download/.../*.apk
 *    (and follows GitHub's redirects only to GitHub's own file hosts);
 *  - checks it is this app, a newer version, signed with the same key;
 *  - hands it to Android's installer, which asks the user (Android installs an
 *    update only if it is signed like the app on the phone, too).
 */
final class Updater {

    static final String ACTION_DONE = "app.stipsplus.UPDATE_DONE";
    static final Pattern APK = Pattern.compile("^https://github\\.com/MIC986/Stips-Plus/releases/download/[^/?#]+/[^/?#]+\\.apk$");
    private static final Pattern HOSTS = Pattern.compile("^(?:github\\.com|[a-z0-9.-]+\\.githubusercontent\\.com)$");
    private static final long MAX = 80L * 1024 * 1024;

    private final Activity act;
    private final ExecutorService io;
    // "downloading" / "installing" / "asking" (Android's question is on screen) /
    // "cancelled" / "blocked" (the phone refused it) / "failed" / "same"
    private final Consumer<String> status;
    private boolean busy;
    private volatile int session = -1; // the install we started: only its answer counts

    Updater(Activity act, ExecutorService io, Consumer<String> status) {
        this.act = act;
        this.io = io;
        this.status = status;
        // a file kept from a run before this one is of no use now
        File[] old = act.getCacheDir().listFiles((d, n) -> n.startsWith("update"));
        if (old != null) for (File f : old) //noinspection ResultOfMethodCallIgnored
            f.delete();
    }

    /** The checked file of this version, kept until it's installed: "try again" doesn't download it again. */
    private File fileFor(String url) {
        return new File(act.getCacheDir(), "update-" + Integer.toHexString(url.hashCode()) + ".apk");
    }

    void start(String url) {
        if (busy || url == null || !APK.matcher(url).matches()) {
            if (!busy) status.accept("failed");
            return;
        }
        busy = true;
        status.accept("downloading");
        io.execute(() -> {
            File apk = fileFor(url);
            boolean keep = false;
            try {
                if (!apk.isFile() || apk.length() == 0) download(url, apk);
                else act.runOnUiThread(() -> status.accept("installing"));
                check(apk);
                install(apk);
                keep = true;
                act.runOnUiThread(() -> status.accept("installing"));
            } catch (SameException e) {
                act.runOnUiThread(() -> status.accept("same"));
            } catch (Exception e) {
                act.runOnUiThread(() -> status.accept("failed"));
            } finally {
                busy = false;
                //noinspection ResultOfMethodCallIgnored
                if (!keep) apk.delete();
            }
        });
    }

    private void download(String url, File to) throws Exception {
        String at = url;
        for (int hop = 0; hop < 6; hop++) {
            URL u = new URL(at);
            if (!"https".equals(u.getProtocol()) || !HOSTS.matcher(u.getHost()).matches()) throw new Exception("host");
            HttpURLConnection c = (HttpURLConnection) u.openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setRequestProperty("User-Agent", "StipsPlusApp-Updater");
            int code = c.getResponseCode();
            String next = c.getHeaderField("Location");
            if (code >= 300 && code < 400 && next != null) {
                at = new URL(u, next).toString();
                c.disconnect();
                continue;
            }
            if (code != 200) throw new Exception("http " + code);
            long size = 0;
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(to)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) {
                    size += n;
                    if (size > MAX) throw new Exception("too big");
                    out.write(buf, 0, n);
                }
            } finally {
                c.disconnect();
            }
            return;
        }
        throw new Exception("redirects");
    }

    private static final class SameException extends Exception {
    }

    @SuppressWarnings("deprecation")
    private void check(File apk) throws Exception {
        PackageManager pm = act.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo got = pm.getPackageArchiveInfo(apk.getPath(), flags);
        PackageInfo mine = pm.getPackageInfo(act.getPackageName(), flags);
        if (got == null || !act.getPackageName().equals(got.packageName)) throw new Exception("not this app");
        if (got.getLongVersionCode() <= mine.getLongVersionCode()) throw new SameException();
        if (!Arrays.equals(signatures(got), signatures(mine))) throw new Exception("another key");
    }

    @SuppressWarnings("deprecation")
    private static Signature[] signatures(PackageInfo p) {
        if (Build.VERSION.SDK_INT >= 28 && p.signingInfo != null) {
            return p.signingInfo.hasMultipleSigners() ? p.signingInfo.getApkContentsSigners() : p.signingInfo.getSigningCertificateHistory();
        }
        return p.signatures;
    }

    private void install(File apk) throws Exception {
        PackageInstaller pi = act.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(act.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
        int id = pi.createSession(params);
        session = id;
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new FileInputStream(apk); OutputStream out = s.openWrite("stips-plus.apk", 0, apk.length())) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                s.fsync(out);
            }
            Intent done = new Intent(act, MainActivity.class).setAction(ACTION_DONE);
            int f = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getActivity(act, 7, done, f).getIntentSender());
        }
    }

    /** Android's installer answers here: show its "install?" screen, or say it failed. */
    boolean onResult(Intent i) {
        if (i == null || !ACTION_DONE.equals(i.getAction())) return false;
        // the activity can be opened by other apps: only our own install's answer counts
        if (session < 0 || i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -2) != session) return true;
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            @SuppressWarnings("deprecation")
            Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
            // and only Android's own "install?" screen is opened from it
            if (confirm != null && "android.content.pm.action.CONFIRM_INSTALL".equals(confirm.getAction())) {
                confirm.setFlags(confirm.getFlags() & ~(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                        | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION));
                try {
                    act.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    status.accept("asking");
                    return true;
                } catch (Exception ignored) {
                    // fall through
                }
            }
            status.accept("failed");
        } else {
            session = -1;
            if (st == PackageInstaller.STATUS_FAILURE_ABORTED) status.accept("cancelled");
            else if (st == PackageInstaller.STATUS_FAILURE_BLOCKED) status.accept("blocked");
            else if (st != PackageInstaller.STATUS_SUCCESS) status.accept("failed");
        }
        return true;
    }
}
