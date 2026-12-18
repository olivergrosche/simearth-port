package io.github.olivergrosche.simearth;

import android.database.Cursor;
import android.database.MatrixCursor;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsContract.Document;
import android.provider.DocumentsProvider;
import java.io.File;
import java.io.FileNotFoundException;

/** Only in test builds (SIMEARTH_PACKAGE): shows files/baum as an Android document folder, so that reading a chosen folder can be checked without the system's folder dialog. */
public class TestOrdner extends DocumentsProvider {
    private File f(String id) { return new File(getContext().getFilesDir(), id); }
    private Cursor zeilen(String[] p, File... L) {
        MatrixCursor c = new MatrixCursor(p != null ? p : new String[]{ Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE });
        int k = getContext().getFilesDir().getPath().length() + 1;
        if (L != null) for (File x : L) c.newRow().add(Document.COLUMN_DOCUMENT_ID, x.getPath().substring(k)).add(Document.COLUMN_DISPLAY_NAME, x.getName()).add(Document.COLUMN_MIME_TYPE, x.isDirectory() ? Document.MIME_TYPE_DIR : "application/octet-stream");
        return c;
    }
    @Override public boolean onCreate() { return true; }
    @Override public Cursor queryRoots(String[] p) { return new MatrixCursor(new String[]{ "root_id" }); }
    @Override public Cursor queryDocument(String id, String[] p) { return zeilen(p, f(id)); }
    @Override public Cursor queryChildDocuments(String id, String[] p, String s) { return zeilen(p, f(id).listFiles()); }
    @Override public ParcelFileDescriptor openDocument(String id, String m, CancellationSignal s) throws FileNotFoundException { return ParcelFileDescriptor.open(f(id), ParcelFileDescriptor.MODE_READ_ONLY); }
    @Override public boolean isChildDocument(String a, String b) { return b.startsWith(a); }
}
