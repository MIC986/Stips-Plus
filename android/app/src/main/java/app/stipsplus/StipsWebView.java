package app.stipsplus;

import android.content.ClipDescription;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.view.inputmethod.InputConnectionWrapper;
import android.view.inputmethod.InputContentInfo;
import android.webkit.WebView;

/**
 * The page, plus the keyboard's GIF button: a text box in the page tells the
 * keyboard it takes GIFs, and a GIF picked there goes to the page by its link
 * (Stips posts hold links, not files). A keyboard that sends only the picture
 * (Samsung Keyboard, some GIFs of Gboard): the page gets a small copy of it,
 * made here, to find the same GIF in its GIF search. It never leaves the phone.
 */
public class StipsWebView extends WebView {

    /** Gets a GIF from the keyboard: its link (may be null), its name, and a small copy (a data: address) when there is no link. */
    public interface GifListener {
        void onKeyboardGif(Uri link, String title, String picture);
    }

    private GifListener gifListener;

    public StipsWebView(Context context) {
        super(context);
    }

    public void setGifListener(GifListener l) {
        gifListener = l;
    }

    @Override
    public InputConnection onCreateInputConnection(EditorInfo outAttrs) {
        InputConnection ic = super.onCreateInputConnection(outAttrs);
        if (ic == null || gifListener == null) return ic;
        // Every kind of picture, so no keyboard greys out its GIF or sticker
        // buttons (stickers come as PNG, WebP, WhatsApp's "image/webp.wasticker"…).
        // What can't go into a post (no link) gets a message in the page.
        String[] types = {"image/*", "image/gif", "image/webp", "image/png", "image/jpeg", "image/webp.wasticker", "video/mp4"};
        outAttrs.contentMimeTypes = types;
        // Keyboards built on the support libraries read the same list from here.
        if (outAttrs.extras == null) outAttrs.extras = new Bundle();
        outAttrs.extras.putStringArray("androidx.core.view.inputmethod.EditorInfoCompat.CONTENT_MIME_TYPES", types);
        outAttrs.extras.putStringArray("android.support.v13.view.inputmethod.EditorInfoCompat.CONTENT_MIME_TYPES", types);
        return new InputConnectionWrapper(ic, false) {
            @Override
            public boolean commitContent(InputContentInfo info, int flags, Bundle opts) {
                Uri link = info.getLinkUri();
                ClipDescription d = info.getDescription();
                CharSequence label = d != null ? d.getLabel() : null;
                final String title = label != null ? label.toString() : "";
                if (link != null) {
                    post(() -> gifListener.onKeyboardGif(link, title, ""));
                    return true;
                }
                final boolean ask = (flags & InputConnection.INPUT_CONTENT_GRANT_READ_URI_PERMISSION) != 0;
                new Thread(() -> {
                    String pic = "";
                    try {
                        if (ask) info.requestPermission();
                        pic = smallCopy(info.getContentUri());
                    } catch (Exception ignored) {
                        // no copy: the search still opens
                    } finally {
                        if (ask) {
                            try {
                                info.releasePermission();
                            } catch (Exception ignored) {
                                // already released
                            }
                        }
                    }
                    final String picture = pic;
                    post(() -> gifListener.onKeyboardGif(null, title, picture));
                }).start();
                return true;
            }
        };
    }

    /** The picture's first frame, about 96 pixels wide, as a JPEG data: address (a few KB). */
    private String smallCopy(Uri uri) throws java.io.IOException {
        if (uri == null) return "";
        BitmapFactory.Options size = new BitmapFactory.Options();
        size.inJustDecodeBounds = true;
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            BitmapFactory.decodeStream(in, null, size);
        }
        if (size.outWidth <= 0 || size.outHeight <= 0) return "";
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inSampleSize = 1;
        while (size.outWidth / (o.inSampleSize * 2) >= 96 && size.outHeight / (o.inSampleSize * 2) >= 96) o.inSampleSize *= 2;
        Bitmap b;
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            b = BitmapFactory.decodeStream(in, null, o);
        }
        if (b == null) return "";
        int w = Math.min(160, b.getWidth());
        int h = Math.max(1, Math.round(b.getHeight() * (w / (float) b.getWidth())));
        Bitmap s = Bitmap.createScaledBitmap(b, w, h, true);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        s.compress(Bitmap.CompressFormat.JPEG, 85, out);
        if (s != b) s.recycle();
        b.recycle();
        return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }
}
