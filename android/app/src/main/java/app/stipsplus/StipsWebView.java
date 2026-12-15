package app.stipsplus;

import android.content.ClipDescription;
import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.view.inputmethod.InputConnectionWrapper;
import android.view.inputmethod.InputContentInfo;
import android.webkit.WebView;

/**
 * The page, plus the keyboard's GIF button: a text box in the page tells the
 * keyboard it takes GIFs, and a GIF picked there goes to the page by its link
 * (Stips posts hold links, not files).
 */
public class StipsWebView extends WebView {

    /** Gets a GIF from the keyboard: its link (may be null) and its name. */
    public interface GifListener {
        void onKeyboardGif(Uri link, String title);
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
                post(() -> gifListener.onKeyboardGif(link, title));
                return true;
            }
        };
    }
}
