package main

// The app window: no title bar, can't be resized. It shows the page using WebView2,
// the browser that comes with Windows.

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"unsafe"
)

const (
	winWidth, winHeight = 560, 680
	msgDrag             = 0x8001
	msgMinimise         = 0x8002
)

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	ole32    = syscall.NewLazyDLL("ole32.dll")
	dwm      = syscall.NewLazyDLL("dwmapi.dll")
	kernel32 = syscall.NewLazyDLL("kernel32.dll")

	mainWindow uintptr
	controller uintptr
	pageURL    string
	windowErr  error
)

type rect struct{ left, top, right, bottom int32 }

func init() { runtime.LockOSThread() } // Windows wants all window code on one thread

func call(dll *syscall.LazyDLL, name string, args ...uintptr) uintptr {
	p := dll.NewProc(name)
	if p.Find() != nil {
		return 0 // older Windows without this feature
	}
	r, _, _ := p.Call(args...)
	return r
}

var kept []*uint16 // stops Go from tidying away words Windows is still using

func text(s string) uintptr {
	p, _ := syscall.UTF16PtrFromString(s)
	kept = append(kept, p)
	return uintptr(unsafe.Pointer(p))
}

// ---- talking to WebView2 (it uses COM: objects with numbered methods) ----

func method(obj uintptr, n int, args ...uintptr) uint32 {
	table := *(*uintptr)(unsafe.Pointer(obj))
	fn := *(*uintptr)(unsafe.Pointer(table + uintptr(n)*unsafe.Sizeof(table)))
	r, _, _ := syscall.SyscallN(fn, append([]uintptr{obj}, args...)...)
	return uint32(r)
}

type handler struct {
	table *[4]uintptr
	id    syscall.GUID
	done  func(result uint32, obj uintptr)
}

var (
	iidUnknown    = syscall.GUID{Data4: [8]byte{0xC0, 0, 0, 0, 0, 0, 0, 0x46}}
	handlerTable  *[4]uintptr
	onEnvironment = &handler{id: syscall.GUID{Data1: 0x4E8A3389, Data2: 0xC9D8, Data3: 0x4BD2, Data4: [8]byte{0xB6, 0xB5, 0x12, 0x4F, 0xEE, 0x6C, 0xC1, 0x4D}}}
	onController  = &handler{id: syscall.GUID{Data1: 0x6C4819F3, Data2: 0xC9B7, Data3: 0x4260, Data4: [8]byte{0x81, 0x27, 0xC9, 0xF5, 0xBD, 0xE7, 0xF6, 0x8C}}}
)

func makeHandlers() {
	one := syscall.NewCallback(func(this uintptr) uintptr { return 1 })
	handlerTable = &[4]uintptr{
		syscall.NewCallback(func(this *handler, id *syscall.GUID, out *uintptr) uintptr {
			if *id == iidUnknown || *id == this.id {
				*out = uintptr(unsafe.Pointer(this))
				return 0
			}
			*out = 0
			return 0x80004002 // "I'm not one of those"
		}),
		one, one,
		syscall.NewCallback(func(this *handler, result, obj uintptr) uintptr {
			this.done(uint32(result), obj)
			return 0
		}),
	}
	onEnvironment.table, onController.table = handlerTable, handlerTable
}

func fail(err error) {
	windowErr = err
	call(user32, "DestroyWindow", mainWindow)
}

func findWebView() string {
	best, bestV := "", []int{}
	for _, base := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), local} {
		found, _ := filepath.Glob(filepath.Join(base, `Microsoft\EdgeWebView\Application\*\EBWebView\x64\EmbeddedBrowserWebView.dll`))
		for _, f := range found {
			v := numbers(filepath.Base(strings.TrimSuffix(f, `\EBWebView\x64\EmbeddedBrowserWebView.dll`)))
			if best == "" || newer(v, bestV) {
				best, bestV = f, v
			}
		}
	}
	if best == "" {
		if f := filepath.Join(os.Getenv("SystemRoot"), `System32\Microsoft-Edge-WebView\EBWebView\x64\EmbeddedBrowserWebView.dll`); exists(f) {
			best = f
		}
	}
	return best
}

func startWebView() error {
	dll := findWebView()
	if dll == "" {
		return errors.New("WebView2 isn't on this PC")
	}
	lib, err := syscall.LoadLibrary(dll)
	if err != nil {
		return err
	}
	create, err := syscall.GetProcAddress(lib, "CreateWebViewEnvironmentWithOptionsInternal")
	if err != nil {
		return err
	}
	makeHandlers()
	onEnvironment.done = func(result uint32, env uintptr) {
		if result != 0 || env == 0 {
			fail(fmt.Errorf("WebView2 environment failed: %x", result))
			return
		}
		if r := method(env, 3, mainWindow, uintptr(unsafe.Pointer(onController))); r != 0 {
			fail(fmt.Errorf("WebView2 wouldn't start: %x", r))
		}
	}
	onController.done = func(result uint32, c uintptr) {
		if result != 0 || c == 0 {
			fail(fmt.Errorf("WebView2 failed: %x", result))
			return
		}
		method(c, 1) // keep it
		controller = c
		fitPage()
		var view, settings uintptr
		method(c, 25, uintptr(unsafe.Pointer(&view)))
		if view == 0 {
			fail(errors.New("WebView2 gave no page"))
			return
		}
		method(view, 3, uintptr(unsafe.Pointer(&settings)))
		if settings != 0 { // turn off: status bar, dev tools, right-click menu, zooming
			for _, n := range []int{10, 12, 14, 18} {
				method(settings, n, 0)
			}
		}
		method(view, 5, text(pageURL))
		method(c, 12, 0) // focus
	}
	os.Setenv("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", "FF06050D") // no white flash
	r, _, _ := syscall.SyscallN(create, 1, 0, text(filepath.Join(modDir, "window2")), 0, uintptr(unsafe.Pointer(onEnvironment)))
	if uint32(r) != 0 {
		return fmt.Errorf("WebView2 said no: %x", uint32(r))
	}
	return nil
}

func fitPage() {
	if controller != 0 {
		var r rect
		call(user32, "GetClientRect", mainWindow, uintptr(unsafe.Pointer(&r)))
		method(controller, 6, uintptr(unsafe.Pointer(&r)))
	}
}

// ---- the window itself ----

func onMessage(w, msg, a, b uintptr) uintptr {
	switch msg {
	case msgDrag:
		if call(user32, "GetAsyncKeyState", 1)&0x8000 != 0 { // mouse still held down
			call(user32, "ReleaseCapture")
			var p struct{ x, y int32 }
			call(user32, "GetCursorPos", uintptr(unsafe.Pointer(&p)))
			call(user32, "SendMessageW", w, 0xA1, 2, uintptr(uint32(uint16(p.x))|uint32(uint16(p.y))<<16))
		}
		return 0
	case msgMinimise:
		call(user32, "DefWindowProcW", w, 0x0112, 0xF020, 0) // same as clicking a normal minimise button
		return 0
	case 0x0112: // system command
		if c := a & 0xFFF0; c == 0xF030 || c == 0xF000 { // maximise or resize: no
			return 0
		}
	case 0x0005: // size changed
		if a != 1 { // not minimised
			fitPage()
		}
	case 0x0003: // moved
		if controller != 0 {
			method(controller, 23)
		}
	case 0x0007: // focused
		if controller != 0 {
			method(controller, 12, 0)
		}
	case 0x0002: // closed
		call(user32, "PostQuitMessage", 0)
		return 0
	}
	return call(user32, "DefWindowProcW", w, msg, a, b)
}

// showWindow opens the app and waits until it's closed. It returns false if this PC can't show it.
func showWindow(url string) bool {
	pageURL = url
	call(ole32, "CoInitializeEx", 0, 2)
	call(user32, "SetProcessDpiAwarenessContext", ^uintptr(3)) // sharp on big screens
	call(syscall.NewLazyDLL("shell32.dll"), "SetCurrentProcessExplicitAppUserModelID", text("Ziftydev.ZiftyCord"))
	self := call(kernel32, "GetModuleHandleW", 0)

	dpi := int32(call(user32, "GetDpiForSystem"))
	if dpi == 0 {
		dpi = 96
	}
	scale := func(n int32) int32 { return n * dpi / 96 }
	icon := func(size int32) uintptr {
		return call(user32, "LoadImageW", self, 1, 1, uintptr(scale(size)), uintptr(scale(size)), 0)
	}
	class := struct {
		size, style                        uint32
		proc                               uintptr
		extra1, extra2                     int32
		instance, icon, cursor, background uintptr
		menu, name, smallIcon              uintptr
	}{
		style: 0x20000, proc: syscall.NewCallback(onMessage), instance: self,
		icon: icon(32), smallIcon: icon(16), cursor: call(user32, "LoadCursorW", 0, 32512),
		background: call(syscall.NewLazyDLL("gdi32.dll"), "CreateSolidBrush", 0x0D0506), name: text("ZiftyCord"),
	}
	class.size = uint32(unsafe.Sizeof(class))
	call(user32, "RegisterClassExW", uintptr(unsafe.Pointer(&class)))

	w, h := scale(winWidth), scale(winHeight)
	sw, sh := int32(call(user32, "GetSystemMetrics", 0)), int32(call(user32, "GetSystemMetrics", 1))
	x, y := max((sw-w)/2, 0), max((sh-h)/2, 0)
	// popup (no title bar) + close/minimise from the taskbar
	mainWindow = call(user32, "CreateWindowExW", 0x40000, class.name, text("ZiftyCord"), 0x80000000|0x00080000|0x00020000,
		uintptr(x), uintptr(y), uintptr(w), uintptr(h), 0, 0, self, 0)
	if mainWindow == 0 {
		return false
	}
	round := uint32(2) // Windows 11 rounded corners
	call(dwm, "DwmSetWindowAttribute", mainWindow, 33, uintptr(unsafe.Pointer(&round)), 4)

	if err := startWebView(); err != nil {
		fail(err)
	} else {
		call(user32, "ShowWindow", mainWindow, 5)
		call(user32, "SetForegroundWindow", mainWindow)
	}
	var msg struct {
		window        uintptr
		id            uint32
		a, b          uintptr
		time          uint32
		x, y, private int32
	}
	for int32(call(user32, "GetMessageW", uintptr(unsafe.Pointer(&msg)), 0, 0, 0)) > 0 {
		call(user32, "TranslateMessage", uintptr(unsafe.Pointer(&msg)))
		call(user32, "DispatchMessageW", uintptr(unsafe.Pointer(&msg)))
	}
	if windowErr != nil {
		os.MkdirAll(modDir, 0o755)
		os.WriteFile(filepath.Join(modDir, "window-error.txt"), []byte(windowErr.Error()), 0o644)
	}
	return windowErr == nil
}

// windowAction handles the buttons drawn on the page.
func windowAction(what string) {
	id, ok := map[string]uintptr{"drag": msgDrag, "minimise": msgMinimise, "close": 0x0010}[what]
	if ok && mainWindow != 0 {
		call(user32, "PostMessageW", mainWindow, id, 0, 0)
	}
}
