"""Starts a program on its own invisible Windows desktop, so nothing appears or takes the focus:  versteckt.py <exe> [arguments]   (waits for its end)"""
import ctypes,sys,subprocess
from ctypes import wintypes as w
u=ctypes.WinDLL('user32',use_last_error=True);k=ctypes.WinDLL('kernel32',use_last_error=True)
u.CreateDesktopW.restype=w.HANDLE;u.CreateDesktopW.argtypes=[w.LPCWSTR,ctypes.c_void_p,ctypes.c_void_p,w.DWORD,w.DWORD,ctypes.c_void_p]
h=u.CreateDesktopW('simtest',None,None,0,0x10000000,None);assert h,ctypes.get_last_error()
class SI(ctypes.Structure): _fields_=[('cb',w.DWORD),('a',w.LPWSTR),('desk',w.LPWSTR),('t',w.LPWSTR)]+[(n,w.DWORD) for n in('x','y','xs','ys','xc','yc','fa','fl')]+[('sw',w.WORD),('r2',w.WORD),('p2',ctypes.c_void_p),('i',w.HANDLE),('o',w.HANDLE),('e',w.HANDLE)]
class PI(ctypes.Structure): _fields_=[('p',w.HANDLE),('t',w.HANDLE),('pid',w.DWORD),('tid',w.DWORD)]
s=SI();s.cb=ctypes.sizeof(s);s.desk='winsta0\\simtest';p=PI();k.WaitForSingleObject.argtypes=[w.HANDLE,w.DWORD]
assert k.CreateProcessW(None,ctypes.create_unicode_buffer(subprocess.list2cmdline(sys.argv[1:])),None,None,False,0,None,None,ctypes.byref(s),ctypes.byref(p)),ctypes.get_last_error()
k.WaitForSingleObject(p.p,0xffffffff);c=w.DWORD();k.GetExitCodeProcess.argtypes=[w.HANDLE,ctypes.c_void_p];k.GetExitCodeProcess(p.p,ctypes.byref(c));sys.exit(c.value)
