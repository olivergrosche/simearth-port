package io.github.olivergrosche.simearth;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/** Full screen WebView around assets/www/index.html. The page has no network access: only its own host is served, from the assets. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private ValueCallback<Uri[]> wahl;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28)
            w.getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        web = new WebView(this);
        web.setBackgroundColor(0xff000000);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> !(web.getHitTestResult().getType() == WebView.HitTestResult.EDIT_TEXT_TYPE));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
            if (Build.VERSION.SDK_INT >= 27 && getIntent().getBooleanExtra("stumm", false)) { setShowWhenLocked(true); setTurnScreenOn(true); }   /* test builds only: silent tests while the tablet is locked */
        }
        web.addJavascriptInterface(new Geraet(), "Geraet");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost()) && ("/index.html".equals(u.getPath()) || "/".equals(u.getPath())))
                    try { return new WebResourceResponse("text/html", "utf-8", getAssets().open("www/index.html")); } catch (IOException e) { /* falls through */ }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
        });
        /* file chooser for the original's saved games and for ZIPs of the game */
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> c, FileChooserParams p) {
                if (wahl != null) wahl.onReceiveValue(null);
                wahl = c;
                try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE), 1); return true; }
                catch (Exception e) { wahl = null; return false; }
            }
        });
        vollbild();
        String q = getIntent().getBooleanExtra("stumm", false) ? "?stumm" : "";
        web.loadUrl("https://" + HOST + "/index.html" + q);
    }

    @Override @SuppressWarnings("deprecation")
    protected void onActivityResult(int r, int ergebnis, Intent d) {
        super.onActivityResult(r, ergebnis, d);
        if (r == 2) {                                                   /* folder with the player's game */
            if (ergebnis == RESULT_OK && d != null && d.getData() != null) {
                Uri baum = d.getData();
                new Thread(() -> { try { hole(baum); } catch (Exception e) { /* the page reports what is missing */ } runOnUiThread(() -> web.evaluateJavascript("window.ordnerDa&&ordnerDa()", null)); }).start();
            }
            return;
        }
        if (wahl == null) return;
        Uri[] u = null;
        if (ergebnis == RESULT_OK && d != null) {
            ClipData c = d.getClipData();
            if (c != null) { u = new Uri[c.getItemCount()]; for (int i = 0; i < u.length; i++) u[i] = c.getItemAt(i).getUri(); }
            else if (d.getData() != null) u = new Uri[]{ d.getData() };
        }
        wahl.onReceiveValue(u);
        wahl = null;
    }

    /* ---- the player's own game files, in files/Game/windows and files/Game/dos ---- */
    private static final List<String> NAMEN = Arrays.asList("WGAIA.EXE", "HCEGAIA.DAT", "HCEGAIA.NDX", "SHARED.DAT", "SHARED.NDX", "SIMEARTH.EXE", "LANGUAGE.DAT", "LANGUAGE.NDX");
    private File spiel() { return new File(getFilesDir(), "Game"); }
    private static void kopiere(InputStream i, File ziel) throws IOException {
        File n = new File(ziel.getPath() + ".neu");
        try (InputStream e = i; FileOutputStream o = new FileOutputStream(n)) { byte[] b = new byte[65536]; for (int k; (k = e.read(b)) > 0; ) o.write(b, 0, k); }
        if (!n.renameTo(ziel)) throw new IOException();
    }
    /** copies the first Windows version (folder with WGAIA.EXE) and the first DOS version (folder with SIMEARTH.EXE) below the chosen folder; nothing from other folders */
    private void hole(Uri baum) throws IOException {
        List<String> ordner = new ArrayList<>(), tiefe = new ArrayList<>();
        ordner.add(DocumentsContract.getTreeDocumentId(baum)); tiefe.add("");
        boolean win = false, dos = false;
        String[] sp = { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE };
        for (int k = 0; k < ordner.size() && k < 600 && !(win && dos); k++) {
            List<String[]> da = new ArrayList<>(); boolean w = false, s = false;
            try (Cursor c = getContentResolver().query(DocumentsContract.buildChildDocumentsUriUsingTree(baum, ordner.get(k)), sp, null, null, null)) {
                while (c != null && c.moveToNext()) {
                    String n = c.getString(1).toUpperCase(Locale.ROOT);
                    if (DocumentsContract.Document.MIME_TYPE_DIR.equals(c.getString(2))) { if (tiefe.get(k).length() < 4) { ordner.add(c.getString(0)); tiefe.add(tiefe.get(k) + "."); } }
                    else if (NAMEN.contains(n)) { da.add(new String[]{ c.getString(0), n }); w |= n.equals("WGAIA.EXE"); s |= n.equals("SIMEARTH.EXE"); }
                }
            }
            if (w ? win : !s || dos) continue;
            File z = new File(spiel(), w ? "windows" : "dos"); z.mkdirs();
            for (String[] f : da) kopiere(getContentResolver().openInputStream(DocumentsContract.buildDocumentUriUsingTree(baum, f[0])), new File(z, f[1]));
            if (w) win = true; else dos = true;
        }
    }

    /** what the page may ask the device for */
    private class Geraet {
        private File stand(String k) { return k.matches("[a-z0-9.]{1,40}") ? new File(getFilesDir(), k + ".json") : null; }
        @JavascriptInterface
        public synchronized boolean schreibe(String k, String t) {
            File f = stand(k), n = new File(getFilesDir(), "neu.tmp");
            if (f == null) return false;
            try (FileOutputStream o = new FileOutputStream(n)) { o.write(t.getBytes(StandardCharsets.UTF_8)); o.getFD().sync(); } catch (IOException e) { return false; }
            return n.renameTo(f);
        }
        @JavascriptInterface
        public synchronized String lies(String k) {
            File f = stand(k);
            if (f == null || !f.exists()) return null;
            try { return new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8); } catch (IOException e) { return null; }
        }
        @JavascriptInterface
        public synchronized void loesche(String k) { File f = stand(k); if (f != null) f.delete(); }
        /** stored game files as a JSON list of "windows/NAME", "dos/NAME" */
        @JavascriptInterface
        public String dateien() {
            StringBuilder s = new StringBuilder("[");
            for (String o : new String[]{ "windows", "dos" }) for (String n : NAMEN) if (new File(spiel(), o + "/" + n).exists()) s.append(s.length() > 1 ? "," : "").append('"').append(o).append('/').append(n).append('"');
            return s.append("]").toString();
        }
        private File spieldatei(String p) { int i = p.indexOf('/'); return (p.startsWith("windows/") || p.startsWith("dos/")) && NAMEN.contains(p.substring(i + 1)) ? new File(spiel(), p) : null; }
        @JavascriptInterface
        public String datei(String p) {
            File f = spieldatei(p);
            try { return f == null ? null : Base64.encodeToString(Files.readAllBytes(f.toPath()), Base64.NO_WRAP); } catch (IOException e) { return null; }
        }
        @JavascriptInterface
        public boolean legeAb(String p, String b64) {
            File f = spieldatei(p);
            if (f == null) return false;
            f.getParentFile().mkdirs();
            try { kopiere(new ByteArrayInputStream(Base64.decode(b64, Base64.DEFAULT)), f); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface
        public void ordner() { runOnUiThread(() -> { Uri t = getIntent().getData();
            if (t != null && (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) { onActivityResult(2, RESULT_OK, new Intent().setData(t)); return; }   /* test builds: folder given by adb */
            try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), 2); } catch (Exception e) { /* no file manager */ } }); }
        @JavascriptInterface
        public boolean bild(String name, String png) {
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                if (Build.VERSION.SDK_INT >= 29) v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/SimEarth");
                Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (u == null) return false;
                try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(Base64.decode(png, Base64.DEFAULT)); }
                return true;
            } catch (Exception e) { return false; }
        }
    }

    private void vollbild() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else getWindow().getDecorView().setSystemUiVisibility(0x1706);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) vollbild(); }

    @Override @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("(window.zurueck&&window.zurueck())?'1':'0'", v -> { if (v == null || !v.contains("1")) moveTaskToBack(true); });
    }

    /* the page saves the running planet before it is put to sleep */
    private boolean wach;                                               /* back again before the answer arrives: do not pause the view any more, it would stay frozen */
    @Override protected void onPause() { wach = false; web.evaluateJavascript("window.ruhe&&window.ruhe()", v -> { if (!wach) web.onPause(); }); super.onPause(); }
    @Override protected void onResume() { super.onResume(); wach = true; web.onResume(); web.evaluateJavascript("window.weiter&&window.weiter()", null); vollbild(); }
}
