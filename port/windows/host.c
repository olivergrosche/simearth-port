/* Window around www/index.html for Windows, using the WebView2 runtime that is part of Windows 11 (and of Windows 10 with Edge).
   Gives the page (as "geraet", see port/web/ui/start.js) files next to the program:
     Game\    the player's own SimEarth files       Saves\  saved planets and settings       Saves\Browser\  data of the web view
   SimEarthTouch.exe [--mute] [--window]            build: build.sh */
#define COBJMACROS
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shlobj.h>
#include <shobjidl.h>
#include <oleauto.h>
#include <dwmapi.h>
#include <stdio.h>
#include <stdint.h>
#include <wchar.h>

/* ---- the few WebView2 interfaces used, by position in their tables ---- */
typedef struct { void **v; } Com;
#define CALL(o, n, ...) ((HRESULT(STDMETHODCALLTYPE *)(void *, ##__VA_ARGS__))((Com *)(o))->v[n])
#define FN(o, n, types) ((HRESULT(STDMETHODCALLTYPE *) types)((Com *)(o))->v[n])
static const GUID IID_WV3 = { 0xA0D6DF20, 0x3B92, 0x416D, { 0xAA, 0x0C, 0x43, 0x7A, 0x9C, 0x72, 0x78, 0x57 } };
static const GUID IID_CTRL2 = { 0xC979903E, 0xD4CA, 0x4228, { 0x92, 0xEB, 0x47, 0xEE, 0x3F, 0xA9, 0x6E, 0xAB } };
enum { ENV_CREATE = 3, CTRL_VISIBLE = 4, CTRL_BOUNDS = 6, CTRL_FOCUS = 12, CTRL_MOVED = 23, CTRL_CLOSE = 24, CTRL_VIEW = 25, CTRL2_COLOR = 27,
       WV_SETTINGS = 3, WV_NAVIGATE = 5, WV_FAILED = 25, WV_SCRIPT = 29, WV_HOSTOBJECT = 49, WV3_FOLDER = 71,
       SET_STATUSBAR = 10, SET_DEVTOOLS = 12, SET_MENUS = 14, SET_ZOOM = 18 };
typedef HRESULT(STDAPICALLTYPE *CreateEnv)(PCWSTR, PCWSTR, void *, void *);
typedef HRESULT(STDAPICALLTYPE *RuntimeVersion)(PCWSTR, LPWSTR *);

static HWND win;
static Com *ctrl, *view;
static WCHAR dir[MAX_PATH], url[200] = L"https://simearth.example/index.html";
static int full, closing, test_window;
static WINDOWPLACEMENT place = { sizeof place };
static HICON face;
enum { M_FOLDER = WM_APP + 1, M_FULL, M_QUIT };

static int german(void) { return PRIMARYLANGID(GetUserDefaultUILanguage()) == LANG_GERMAN; }
static void stop(const WCHAR *de, const WCHAR *en) { MessageBoxW(win, german() ? de : en, L"SimEarth", MB_ICONERROR); ExitProcess(1); }
static void join(WCHAR *o, const WCHAR *a, const WCHAR *b) { _snwprintf(o, MAX_PATH - 1, L"%ls\\%ls", a, b); o[MAX_PATH - 1] = 0; }

/* ---- files ---- */
static BYTE *load(const WCHAR *p, DWORD *n)
{
    HANDLE f = CreateFileW(p, GENERIC_READ, FILE_SHARE_READ, 0, OPEN_EXISTING, 0, 0); LARGE_INTEGER s; BYTE *b = 0; DWORD r = 0;
    if (f == INVALID_HANDLE_VALUE) return 0;
    if (GetFileSizeEx(f, &s) && s.QuadPart < 200 << 20 && (b = malloc((size_t)s.QuadPart + 2))) {
        if (ReadFile(f, b, (DWORD)s.QuadPart, &r, 0) && r == s.QuadPart) { b[r] = b[r + 1] = 0; *n = r; } else { free(b); b = 0; }
    }
    CloseHandle(f); return b;
}
/* first into a neighbour file, then swap: an interrupted write never damages the old one */
static int store(const WCHAR *p, const void *b, DWORD n)
{
    WCHAR t[MAX_PATH]; DWORD w = 0; HANDLE f; int ok;
    _snwprintf(t, MAX_PATH - 1, L"%ls.new", p); t[MAX_PATH - 1] = 0;
    f = CreateFileW(t, GENERIC_WRITE, 0, 0, CREATE_ALWAYS, 0, 0); if (f == INVALID_HANDLE_VALUE) return 0;
    ok = WriteFile(f, b, n, &w, 0) && w == n && FlushFileBuffers(f); CloseHandle(f);
    if (ok) ok = MoveFileExW(t, p, MOVEFILE_REPLACE_EXISTING);
    if (!ok) DeleteFileW(t);
    return ok;
}
static BSTR base64(const BYTE *b, DWORD n)
{
    static const char A[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    BSTR s = SysAllocStringLen(0, (n + 2) / 3 * 4); WCHAR *o = s; if (!s) return 0;
    for (DWORD i = 0; i < n; i += 3) {
        unsigned v = b[i] << 16 | (i + 1 < n ? b[i + 1] << 8 : 0) | (i + 2 < n ? b[i + 2] : 0);
        *o++ = A[v >> 18]; *o++ = A[v >> 12 & 63]; *o++ = i + 1 < n ? A[v >> 6 & 63] : '='; *o++ = i + 2 < n ? A[v & 63] : '=';
    }
    return s;
}
static BYTE *unbase64(const WCHAR *s, DWORD *n)
{
    size_t l = wcslen(s); BYTE *o = malloc(l * 3 / 4 + 4), *p = o; unsigned v = 0; int k = 0; if (!o) return 0;
    for (; *s; s++) {
        int c = *s, d = c >= 'A' && c <= 'Z' ? c - 'A' : c >= 'a' && c <= 'z' ? c - 'a' + 26 : c >= '0' && c <= '9' ? c - '0' + 52 : c == '+' ? 62 : c == '/' ? 63 : -1;
        if (d < 0) continue;
        v = v << 6 | d; k += 6; if (k >= 8) { k -= 8; *p++ = (BYTE)(v >> k); }
    }
    *n = (DWORD)(p - o); return o;
}
/* ---- the player's game files: below Game and, as a convenience, next to the program ---- */
static const WCHAR *NAMES[] = { L"WGAIA.EXE", L"HCEGAIA.DAT", L"HCEGAIA.NDX", L"SHARED.DAT", L"SHARED.NDX", L"SIMEARTH.EXE", L"LANGUAGE.DAT", L"LANGUAGE.NDX" };
static WCHAR found[400][MAX_PATH]; static int nfound;
static int wanted(const WCHAR *n)
{
    size_t l = wcslen(n);
    for (int i = 0; i < 8; i++) if (!_wcsicmp(n, NAMES[i])) return 1;
    return l > 4 && !_wcsicmp(n + l - 4, L".zip") ? 2 : 0;
}
static void scan(const WCHAR *d, int depth)
{
    WCHAR p[MAX_PATH]; WIN32_FIND_DATAW f; HANDLE h; join(p, d, L"*"); h = FindFirstFileW(p, &f); if (h == INVALID_HANDLE_VALUE) return;
    do {
        if (f.cFileName[0] == '.' || wcslen(d) + wcslen(f.cFileName) > MAX_PATH - 8) continue;
        join(p, d, f.cFileName);
        if (f.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) { if (depth > 0 && _wcsicmp(f.cFileName, L"Saves") && _wcsicmp(f.cFileName, L"www")) scan(p, depth - 1); }
        else if (wanted(f.cFileName) && f.nFileSizeHigh == 0 && f.nFileSizeLow < 30 << 20 && nfound < 400) wcscpy(found[nfound++], p);
    } while (FindNextFileW(h, &f));
    FindClose(h);
}
static void scan_all(void) { WCHAR g[MAX_PATH]; nfound = 0; join(g, dir, L"Game"); scan(g, 4); if (!nfound) scan(dir, 3); }
static BSTR found_json(void)
{
    size_t n = 3; WCHAR *t, *o; BSTR s; scan_all();
    for (int i = 0; i < nfound; i++) n += wcslen(found[i]) * 2 + 4;
    t = o = malloc(n * sizeof *t); *o++ = '[';
    for (int i = 0; i < nfound; i++) { if (i) *o++ = ','; *o++ = '"'; for (WCHAR *p = found[i]; *p; p++) { if (*p == '\\') *o++ = '\\'; *o++ = *p; } *o++ = '"'; }
    *o++ = ']'; *o = 0; s = SysAllocString(t); free(t); return s;
}
/* a folder chosen by the player: copy the first Windows version (folder with WGAIA.EXE) and the first DOS version (folder with SIMEARTH.EXE)
   below it into Game. Files of the same name in other folders belong to other games, ZIPs have their own button */
static int same_dir(const WCHAR *a, const WCHAR *b) { size_t l = wcsrchr(a, '\\') - a; return l == (size_t)(wcsrchr(b, '\\') - b) && !_wcsnicmp(a, b, l); }
static int in_dir(const WCHAR *dir_of, const WCHAR *name) { for (int k = 0; k < nfound; k++) if (same_dir(found[k], dir_of) && !_wcsicmp(wcsrchr(found[k], '\\') + 1, name)) return 1; return 0; }
static void take_folder(const WCHAR *src)
{
    WCHAR d[MAX_PATH], p[MAX_PATH], g[MAX_PATH]; int from[2] = { -1, -1 }; nfound = 0; scan(src, 4); join(g, dir, L"Game"); CreateDirectoryW(g, 0);
    for (int i = nfound - 1; i >= 0; i--) {
        const WCHAR *n = wcsrchr(found[i], '\\') + 1;
        if (!_wcsicmp(n, L"WGAIA.EXE")) from[0] = i;
        else if (!_wcsicmp(n, L"SIMEARTH.EXE") && !in_dir(found[i], L"WGAIA.EXE")) from[1] = i;
    }
    for (int k = 0; k < 2; k++) if (from[k] >= 0) {
        join(d, g, k ? L"dos" : L"windows"); CreateDirectoryW(d, 0);
        for (int i = 0; i < nfound; i++) { const WCHAR *n = wcsrchr(found[i], '\\') + 1; if (wanted(n) == 1 && same_dir(found[i], found[from[k]])) { join(p, d, n); CopyFileW(found[i], p, FALSE); SetFileAttributesW(p, FILE_ATTRIBUTE_NORMAL); } }
    }
}
static void run(const WCHAR *js, void *done) { if (view) FN(view, WV_SCRIPT, (void *, PCWSTR, void *))(view, js, done); else if (done) PostMessageW(win, M_QUIT, 1, 0); }
static void choose_folder(void)
{
    IFileOpenDialog *d; IShellItem *it; PWSTR p; DWORD o;
    if (test_window) { WCHAR t[MAX_PATH]; GetEnvironmentVariableW(L"SIMEARTH_TEST", t, MAX_PATH); take_folder(t); run(L"window.ordnerDa&&ordnerDa()", 0); return; }   /* tests name the folder */
    if (FAILED(CoCreateInstance(&CLSID_FileOpenDialog, 0, CLSCTX_INPROC_SERVER, &IID_IFileOpenDialog, (void **)&d))) return;
    IFileOpenDialog_GetOptions(d, &o); IFileOpenDialog_SetOptions(d, o | FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM);
    if (SUCCEEDED(IFileOpenDialog_Show(d, win)) && SUCCEEDED(IFileOpenDialog_GetResult(d, &it))) {
        if (SUCCEEDED(IShellItem_GetDisplayName(it, SIGDN_FILESYSPATH, &p))) { take_folder(p); CoTaskMemFree(p); run(L"window.ordnerDa&&ordnerDa()", 0); }
        IShellItem_Release(it);
    }
    IFileOpenDialog_Release(d);
}
/* ---- "geraet": what the page may ask for ---- */
enum { LIES = 1, SCHREIBE, LOESCHE, BILD, DATEIEN, DATEI, LEGEAB, ORDNER, SYMBOL, VOLLBILD, ENDE };
static const WCHAR *FUNCS[] = { 0, L"lies", L"schreibe", L"loesche", L"bild", L"dateien", L"datei", L"legeAb", L"ordner", L"symbol", L"vollbild", L"ende" };
static int save_path(WCHAR *o, const WCHAR *key)
{
    WCHAR d[MAX_PATH], n[80]; size_t l = wcslen(key); if (l < 1 || l > 60 || key[0] == '.') return 0;
    for (size_t i = 0; i < l; i++) if (!(iswalnum(key[i]) && key[i] < 128) && key[i] != '.') return 0;
    _snwprintf(n, 79, L"%ls.json", key); n[79] = 0; join(d, dir, L"Saves"); CreateDirectoryW(d, 0); join(o, d, n); return 1;
}
static int utf8_store(const WCHAR *p, const WCHAR *s)
{
    int l = (int)wcslen(s), n = WideCharToMultiByte(CP_UTF8, 0, s, l, 0, 0, 0, 0), ok; char *b = malloc(n + 1); if (!b) return 0;
    WideCharToMultiByte(CP_UTF8, 0, s, l, b, n, 0, 0); ok = store(p, b, n); free(b); return ok;
}
static HRESULT STDMETHODCALLTYPE g_query(void *t, REFIID i, void **o) { if (IsEqualIID(i, &IID_IUnknown) || IsEqualIID(i, &IID_IDispatch)) { *o = t; return S_OK; } *o = 0; return E_NOINTERFACE; }
static ULONG STDMETHODCALLTYPE one(void *t) { (void)t; return 1; }
static HRESULT STDMETHODCALLTYPE g_count(void *t, UINT *n) { (void)t; *n = 0; return S_OK; }
static HRESULT STDMETHODCALLTYPE g_info(void *t, UINT i, LCID l, void **o) { (void)t; (void)i; (void)l; *o = 0; return E_NOTIMPL; }
static HRESULT STDMETHODCALLTYPE g_names(void *t, REFIID r, LPOLESTR *n, UINT c, LCID l, DISPID *d)
{
    (void)t; (void)r; (void)l; if (!c) return E_INVALIDARG;
    for (int i = LIES; i <= ENDE; i++) if (!wcscmp(n[0], FUNCS[i])) { d[0] = i; return S_OK; }
    d[0] = DISPID_UNKNOWN; return DISP_E_UNKNOWNNAME;
}
static HRESULT STDMETHODCALLTYPE g_invoke(void *t, DISPID id, REFIID r, LCID l, WORD f, DISPPARAMS *a, VARIANT *o, EXCEPINFO *x, UINT *e)
{
    WCHAR p[MAX_PATH], d[MAX_PATH]; const WCHAR *s[2] = { L"", L"" }; DWORD n; BYTE *b; int ok = 0; VARIANT none; (void)t; (void)r; (void)l; (void)x; (void)e;
    if (id < LIES || id > ENDE || !(f & DISPATCH_METHOD)) return DISP_E_MEMBERNOTFOUND;   /* reading a name without calling it: "is a function" */
    if (!o) o = &none;
    VariantInit(o);
    for (UINT i = 0; i < a->cArgs && i < 2; i++) {                       /* arguments come last one first */
        VARIANT *v = &a->rgvarg[a->cArgs - 1 - i]; while (v->vt == (VT_VARIANT | VT_BYREF)) v = v->pvarVal;
        if (v->vt == VT_BSTR && v->bstrVal) s[i] = v->bstrVal;
    }
    switch (id) {
    case LIES:
        o->vt = VT_NULL;
        if (save_path(p, s[0]) && (b = load(p, &n))) { int m = MultiByteToWideChar(CP_UTF8, 0, (char *)b, n, 0, 0); o->bstrVal = SysAllocStringLen(0, m); o->vt = VT_BSTR; MultiByteToWideChar(CP_UTF8, 0, (char *)b, n, o->bstrVal, m); free(b); }
        return S_OK;
    case SCHREIBE: ok = save_path(p, s[0]) && utf8_store(p, s[1]); break;
    case LOESCHE: ok = save_path(p, s[0]) && DeleteFileW(p); break;
    case BILD:
        if (wcspbrk(s[0], L"\\/:*?\"<>|") || FAILED(SHGetFolderPathW(0, CSIDL_MYPICTURES, 0, 0, p))) break;
        join(d, p, L"SimEarth"); CreateDirectoryW(d, 0); join(p, d, s[0]); if ((b = unbase64(s[1], &n))) { ok = store(p, b, n); free(b); }
        break;
    case DATEIEN: o->vt = VT_BSTR; o->bstrVal = found_json(); return S_OK;
    case DATEI:                                                          /* only what dateien() has listed */
        o->vt = VT_NULL;
        for (int i = 0; i < nfound; i++) if (!wcscmp(found[i], s[0]) && (b = load(found[i], &n))) { o->vt = VT_BSTR; o->bstrVal = base64(b, n); free(b); break; }
        return S_OK;
    case LEGEAB: {                                                       /* "windows/NAME" or "dos/NAME" */
        const WCHAR *q = wcschr(s[0], '/'); int w = q && q - s[0] == 7 && !wcsncmp(s[0], L"windows", 7);
        if (!q || (!w && wcsncmp(s[0], L"dos/", 4)) || wanted(q + 1) != 1) break;
        join(d, dir, L"Game"); CreateDirectoryW(d, 0); join(p, d, w ? L"windows" : L"dos"); CreateDirectoryW(p, 0); join(d, p, q + 1);
        if ((b = unbase64(s[1], &n))) { ok = store(d, b, n); free(b); }
        break; }
    case ORDNER: PostMessageW(win, M_FOLDER, 0, 0); ok = 1; break;
    case SYMBOL:                                                         /* Gaia's face as window icon, drawn by the page from the player's files */
        if ((b = unbase64(s[0], &n))) { HICON i = CreateIconFromResourceEx(b, n, TRUE, 0x30000, 0, 0, 0); if (i) { SendMessageW(win, WM_SETICON, ICON_BIG, (LPARAM)i); SendMessageW(win, WM_SETICON, ICON_SMALL, (LPARAM)i); if (face) DestroyIcon(face); face = i; ok = 1; } free(b); }
        break;
    case VOLLBILD: PostMessageW(win, M_FULL, 0, 0); ok = 1; break;
    case ENDE: PostMessageW(win, WM_CLOSE, 0, 0); ok = 1; break;
    }
    o->vt = VT_BOOL; o->boolVal = ok ? VARIANT_TRUE : VARIANT_FALSE; return S_OK;
}
static void *disp_table[] = { g_query, one, one, g_count, g_info, g_names, g_invoke };
static Com geraet = { disp_table };
/* ---- callbacks of the web view ---- */
static HRESULT STDMETHODCALLTYPE c_query(void *t, REFIID i, void **o) { (void)i; *o = t; return S_OK; }
static void fit(void) { RECT r; if (!ctrl) return; GetClientRect(win, &r); FN(ctrl, CTRL_BOUNDS, (void *, RECT))(ctrl, r); }
static HRESULT STDMETHODCALLTYPE on_failed(void *t, void *s, void *a) { (void)t; (void)s; (void)a; stop(L"Die Anzeige ist abgestürzt. Bitte starten Sie das Programm neu.", L"The display has crashed. Please start the program again."); return S_OK; }
static void *failed_table[] = { c_query, one, one, on_failed }; static Com failed = { failed_table };
static HRESULT STDMETHODCALLTYPE on_quit(void *t, HRESULT h, PCWSTR j) { (void)t; (void)h; (void)j; PostMessageW(win, M_QUIT, 1, 0); return S_OK; }
static void *quit_table[] = { c_query, one, one, on_quit }; static Com quit = { quit_table };
static HRESULT STDMETHODCALLTYPE on_ctrl(void *t, HRESULT h, Com *c)
{
    Com *set = 0, *v3 = 0, *c2 = 0; WCHAR www[MAX_PATH]; VARIANT v; INT64 tok; (void)t;
    if (FAILED(h) || !c) stop(L"Die Anzeige (WebView2) ließ sich nicht starten.", L"The display (WebView2) could not be started.");
    ctrl = c; FN(c, 1, (void *))(c); FN(c, CTRL_VIEW, (void *, Com **))(c, &view);
    if (SUCCEEDED(FN(c, 0, (void *, REFIID, Com **))(c, &IID_CTRL2, &c2))) { FN(c2, CTRL2_COLOR, (void *, DWORD))(c2, 0x000000ff); FN(c2, 2, (void *))(c2); }   /* bytes A,R,G,B */
    FN(view, WV_SETTINGS, (void *, Com **))(view, &set);
    FN(set, SET_STATUSBAR, (void *, BOOL))(set, 0); FN(set, SET_MENUS, (void *, BOOL))(set, 0); FN(set, SET_ZOOM, (void *, BOOL))(set, 0); FN(set, SET_DEVTOOLS, (void *, BOOL))(set, 0); FN(set, 2, (void *))(set);
    v.vt = VT_DISPATCH; v.pdispVal = (IDispatch *)&geraet; FN(view, WV_HOSTOBJECT, (void *, PCWSTR, VARIANT *))(view, L"geraet", &v);
    FN(view, WV_FAILED, (void *, void *, INT64 *))(view, &failed, &tok);
    join(www, dir, L"www");
    if (FAILED(FN(view, 0, (void *, REFIID, Com **))(view, &IID_WV3, &v3)) || FAILED(FN(v3, WV3_FOLDER, (void *, PCWSTR, PCWSTR, int))(v3, L"simearth.example", www, 1)))
        stop(L"Bitte aktualisieren Sie die Microsoft Edge WebView2 Runtime.", L"Please update the Microsoft Edge WebView2 Runtime.");
    FN(v3, 2, (void *))(v3); fit(); FN(view, WV_NAVIGATE, (void *, PCWSTR))(view, url); if (!test_window) FN(ctrl, CTRL_FOCUS, (void *, int))(ctrl, 0);
    return S_OK;
}
static void *ctrl_table[] = { c_query, one, one, on_ctrl }; static Com ctrl_done = { ctrl_table };
static HRESULT STDMETHODCALLTYPE on_env(void *t, HRESULT h, Com *e) { (void)t; if (FAILED(h) || !e) return on_ctrl(0, E_FAIL, 0); return FN(e, ENV_CREATE, (void *, HWND, void *))(e, win, &ctrl_done); }
static void *env_table[] = { c_query, one, one, on_env }; static Com env_done = { env_table };

static void fullscreen(int on)
{
    LONG_PTR s = GetWindowLongPtrW(win, GWL_STYLE); MONITORINFO m = { sizeof m }; if (on == full) return;
    full = on;
    if (on) {
        GetWindowPlacement(win, &place); GetMonitorInfoW(MonitorFromWindow(win, MONITOR_DEFAULTTONEAREST), &m); SetWindowLongPtrW(win, GWL_STYLE, s & ~WS_OVERLAPPEDWINDOW);
        SetWindowPos(win, HWND_TOP, m.rcMonitor.left, m.rcMonitor.top, m.rcMonitor.right - m.rcMonitor.left, m.rcMonitor.bottom - m.rcMonitor.top, SWP_FRAMECHANGED);
    } else { SetWindowLongPtrW(win, GWL_STYLE, s | WS_OVERLAPPEDWINDOW); SetWindowPlacement(win, &place); SetWindowPos(win, 0, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED); }
}
static void mode_path(WCHAR *p) { WCHAR d[MAX_PATH]; join(d, dir, L"Saves"); CreateDirectoryW(d, 0); join(p, d, L"window.txt"); }
static LRESULT CALLBACK proc(HWND h, UINT m, WPARAM w, LPARAM l)
{
    switch (m) {
    case WM_SIZE: fit(); if (ctrl) FN(ctrl, CTRL_VISIBLE, (void *, BOOL))(ctrl, w != SIZE_MINIMIZED); return 0;
    case WM_MOVE: if (ctrl) FN(ctrl, CTRL_MOVED, (void *))(ctrl); return 0;
    case WM_SETFOCUS: if (ctrl && !test_window) FN(ctrl, CTRL_FOCUS, (void *, int))(ctrl, 0); return 0;
    case WM_GETMINMAXINFO: ((MINMAXINFO *)l)->ptMinTrackSize.x = 800; ((MINMAXINFO *)l)->ptMinTrackSize.y = 540; return 0;
    case WM_DPICHANGED: { RECT *r = (RECT *)l; if (!full) SetWindowPos(h, 0, r->left, r->top, r->right - r->left, r->bottom - r->top, SWP_NOZORDER | SWP_NOACTIVATE); return 0; }
    case M_FOLDER: choose_folder(); return 0;
    case M_FULL: fullscreen(!full); return 0;
    case WM_QUERYENDSESSION: run(L"window.ruhe&&ruhe()", 0); return TRUE;
    case WM_CLOSE:                                                       /* let the page save the planet first, at most 3 s */
        if (!closing) { closing = 1; SetTimer(h, 1, 3000, 0); run(L"window.ruhe&&ruhe()", &quit); }
        return 0;
    case WM_TIMER: case M_QUIT: if (closing) { if (!test_window) { WCHAR p[MAX_PATH]; mode_path(p); store(p, full ? "fullscreen" : "window", full ? 10 : 6); } KillTimer(h, 1); if (ctrl) { Com *c = ctrl; ctrl = 0; FN(c, CTRL_CLOSE, (void *))(c); } DestroyWindow(h); } return 0;
    case WM_DESTROY: PostQuitMessage(0); return 0;
    }
    return DefWindowProcW(h, m, w, l);
}
int WINAPI wWinMain(HINSTANCE in, HINSTANCE pr, PWSTR cmd, int show)
{
    WNDCLASSW c = { 0 }; MSG m; WCHAR p[MAX_PATH], saves[MAX_PATH], args[1200], old[1000] = L""; HMODULE lib; CreateEnv create; RuntimeVersion version; LPWSTR ver = 0; HANDLE f; BOOL dark = TRUE; BYTE *b; DWORD n; (void)pr;
    GetModuleFileNameW(0, dir, MAX_PATH); *wcsrchr(dir, '\\') = 0;
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2); CoInitializeEx(0, COINIT_APARTMENTTHREADED); SetCurrentProcessExplicitAppUserModelID(L"SimEarthTouch");
    if (wcsstr(cmd, L"--mute")) wcscat(url, L"?stumm");
    join(saves, dir, L"Saves"); CreateDirectoryW(saves, 0); join(p, saves, L"probe.tmp"); f = CreateFileW(p, GENERIC_WRITE, 0, 0, CREATE_ALWAYS, FILE_FLAG_DELETE_ON_CLOSE, 0);
    if (f == INVALID_HANDLE_VALUE) stop(L"Das Programm braucht einen Ordner, in den es schreiben darf. Bitte entpacken Sie es zum Beispiel unter „Dokumente“.", L"The program needs a folder it can write to. Please unpack it, for example, in Documents.");
    CloseHandle(f);
    join(p, dir, L"WebView2Loader.dll"); lib = LoadLibraryW(p); create = lib ? (CreateEnv)(void *)GetProcAddress(lib, "CreateCoreWebView2EnvironmentWithOptions") : 0; version = lib ? (RuntimeVersion)(void *)GetProcAddress(lib, "GetAvailableCoreWebView2BrowserVersionString") : 0;
    if (!create || !version) stop(L"WebView2Loader.dll fehlt. Bitte entpacken Sie das ganze ZIP.", L"WebView2Loader.dll is missing. Please unpack the whole ZIP.");
    if (FAILED(version(0, &ver)) || !ver) stop(L"Es fehlt die „Microsoft Edge WebView2 Runtime“. Sie gehört zu Windows 11; für Windows 10 gibt es sie kostenlos bei Microsoft.", L"The \"Microsoft Edge WebView2 Runtime\" is missing. It is part of Windows 11; for Windows 10 it is a free download from Microsoft.");
    CoTaskMemFree(ver);
    GetEnvironmentVariableW(L"WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", old, 1000); _snwprintf(args, 1199, L"--autoplay-policy=no-user-gesture-required %ls", old); args[1199] = 0; SetEnvironmentVariableW(L"WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", args);
    c.lpfnWndProc = proc; c.hInstance = in; c.lpszClassName = L"SimEarthTouch"; c.hCursor = LoadCursorW(0, IDC_ARROW); c.hbrBackground = GetStockObject(BLACK_BRUSH); c.hIcon = LoadIconW(in, MAKEINTRESOURCEW(1)); RegisterClassW(&c);
    { UINT d = GetDpiForSystem(); int w = MulDiv(1280, d, 96), h = MulDiv(840, d, 96), sw = GetSystemMetrics(SM_CXSCREEN), sh = GetSystemMetrics(SM_CYSCREEN); if (w > sw * 9 / 10) w = sw * 9 / 10; if (h > sh * 9 / 10) h = sh * 9 / 10;
      test_window = GetEnvironmentVariableW(L"SIMEARTH_TEST", p, MAX_PATH) > 0;          /* automatic tests: never in front, never on the visible desktop area */
      win = CreateWindowExW(test_window ? WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW : 0, c.lpszClassName, L"SimEarth", WS_OVERLAPPEDWINDOW, test_window ? -20000 : (sw - w) / 2, test_window ? 0 : (sh - h) / 2, w, h, 0, 0, in, 0); }
    DwmSetWindowAttribute(win, 20, &dark, sizeof dark);
    if (test_window) ShowWindow(win, SW_SHOWNOACTIVATE);
    else { mode_path(p); b = load(p, &n); ShowWindow(win, show); if (b && !strncmp((char *)b, "fullscreen", 10) && !wcsstr(cmd, L"--window")) fullscreen(1); free(b); }
    join(p, saves, L"Browser");
    if (FAILED(create(0, p, 0, &env_done))) on_ctrl(0, E_FAIL, 0);
    while (GetMessageW(&m, 0, 0, 0) > 0) { TranslateMessage(&m); DispatchMessageW(&m); }
    return 0;
}
