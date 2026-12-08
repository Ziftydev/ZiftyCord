// Ziftycord installer: puts the mod into Discord, or takes it out again.
package main

import (
	"crypto/rand"
	"embed"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

//go:embed mod
var modFiles embed.FS

//go:embed ui
var uiFiles embed.FS

var (
	local   = os.Getenv("LOCALAPPDATA")
	modDir  = filepath.Join(local, "Ziftycord")
	discord = filepath.Join(local, "Discord")
)

func exists(p string) bool { _, err := os.Lstat(p); return err == nil }

// findResources finds the newest Discord\app-1.0.xxxx\resources folder.
func findResources() (string, error) {
	dirs, _ := filepath.Glob(filepath.Join(discord, "app-*"))
	best, bestV := "", []int{}
	for _, d := range dirs {
		r := filepath.Join(d, "resources")
		if !exists(filepath.Join(r, "app.asar")) && !exists(filepath.Join(r, "_app.asar")) {
			continue
		}
		v := []int{}
		for _, n := range strings.Split(strings.TrimPrefix(filepath.Base(d), "app-"), ".") {
			i, _ := strconv.Atoi(n)
			v = append(v, i)
		}
		if best == "" || newer(v, bestV) {
			best, bestV = r, v
		}
	}
	if best == "" {
		return "", errors.New("couldn't find Discord. Install the normal Discord app and open it once first")
	}
	return best, nil
}

func newer(a, b []int) bool {
	for i := 0; i < len(a) && i < len(b); i++ {
		if a[i] != b[i] {
			return a[i] > b[i]
		}
	}
	return len(a) > len(b)
}

// isOurs checks whether an app.asar is the tiny loader this program makes.
func isOurs(p string) bool {
	st, err := os.Lstat(p)
	if err != nil || !st.Mode().IsRegular() || st.Size() > 64*1024 {
		return false
	}
	b, _ := os.ReadFile(p)
	return strings.Contains(string(b), "ziftycord-loader")
}

// makeAsar builds a tiny app.asar whose only job is to load patcher.js.
func makeAsar(patcher string) []byte {
	q, _ := json.Marshal(patcher)
	index := "/* ziftycord-loader */ require(" + string(q) + ");"
	pkg := `{"name":"discord","main":"index.js"}`
	head := fmt.Sprintf(`{"files":{"index.js":{"size":%d,"offset":"0"},"package.json":{"size":%d,"offset":"%d"}}}`, len(index), len(pkg), len(index))
	n := uint32(len(head))
	pad := (4 - n%4) % 4
	out := []byte{}
	for _, v := range []uint32{4, n + pad + 8, n + pad + 4, n} {
		out = binary.LittleEndian.AppendUint32(out, v)
	}
	out = append(out, head...)
	out = append(out, make([]byte, pad)...)
	return append(append(out, index...), pkg...)
}

func copyMod() error {
	return fs.WalkDir(modFiles, "mod", func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		to := filepath.Join(modDir, filepath.FromSlash(strings.TrimPrefix(p, "mod")))
		if d.IsDir() {
			return os.MkdirAll(to, 0o755)
		}
		if strings.HasSuffix(p, "my-plugin.js") && exists(to) {
			return nil // never overwrite your own plugin
		}
		b, err := modFiles.ReadFile(p)
		if err != nil {
			return err
		}
		return os.WriteFile(to, b, 0o644)
	})
}

// quiet makes a command that doesn't flash a black window.
func quiet(name string, args ...string) *exec.Cmd {
	c := exec.Command(name, args...)
	hideWindow(c)
	return c
}

func discordRunning() bool {
	out, _ := quiet("tasklist", "/FI", "IMAGENAME eq Discord.exe", "/NH").Output()
	return strings.Contains(strings.ToLower(string(out)), "discord.exe")
}

func closeDiscord() error {
	if !discordRunning() {
		return nil
	}
	quiet("taskkill", "/IM", "Discord.exe", "/F").Run()
	for i := 0; i < 20 && discordRunning(); i++ {
		time.Sleep(250 * time.Millisecond)
	}
	if discordRunning() {
		return errors.New("Discord wouldn't close. Quit it yourself, then try again")
	}
	time.Sleep(time.Second)
	return nil
}

func install() error {
	res, err := findResources()
	if err != nil {
		return err
	}
	app, backup := filepath.Join(res, "app.asar"), filepath.Join(res, "_app.asar")
	ours := isOurs(app)
	if exists(backup) && exists(app) && !ours {
		return errors.New("another mod (like Vencord) is already in Discord. Uninstall that one first")
	}
	if ours && !exists(backup) {
		return errors.New("Discord's original file is missing. Reinstall Discord, then try again")
	}
	if err := closeDiscord(); err != nil {
		return err
	}
	if err := copyMod(); err != nil {
		return err
	}
	os.WriteFile(filepath.Join(modDir, "version.txt"), []byte(version), 0o644)
	tmp := filepath.Join(res, "ziftycord.tmp")
	if err := os.WriteFile(tmp, makeAsar(filepath.Join(modDir, "patcher.js")), 0o644); err != nil {
		return err
	}
	defer os.Remove(tmp)
	moved := false
	if exists(app) && !ours {
		if err := os.Rename(app, backup); err != nil {
			return err
		}
		moved = true
	}
	if err := os.Rename(tmp, app); err != nil {
		if moved {
			os.Rename(backup, app) // put Discord back how it was
		}
		return err
	}
	startDiscord()
	return nil
}

func uninstall() error {
	res, err := findResources()
	if err != nil {
		return err
	}
	app, backup := filepath.Join(res, "app.asar"), filepath.Join(res, "_app.asar")
	if exists(app) && !isOurs(app) {
		return errors.New("ZiftyCord isn't installed in this Discord")
	}
	if !exists(backup) {
		return errors.New("Discord's original file is missing. Reinstall Discord to fix it")
	}
	if err := closeDiscord(); err != nil {
		return err
	}
	if err := os.Remove(app); err != nil && !os.IsNotExist(err) {
		return err
	}
	if err := os.Rename(backup, app); err != nil {
		return err
	}
	startDiscord()
	return nil
}

func startDiscord() {
	quiet(filepath.Join(discord, "Update.exe"), "--processStart", "Discord.exe").Start()
}

// check gathers everything needed to work out why the mod isn't showing.
func check() string {
	var o strings.Builder
	fmt.Fprintln(&o, "ZiftyCord "+version)
	dirs, _ := filepath.Glob(filepath.Join(discord, "app-*"))
	for _, d := range dirs {
		r := filepath.Join(d, "resources")
		fmt.Fprintln(&o, filepath.Base(d), "| app.asar:", exists(filepath.Join(r, "app.asar")), "| backup:", exists(filepath.Join(r, "_app.asar")), "| Ziftycord:", isOurs(filepath.Join(r, "app.asar")))
	}
	out, _ := quiet("powershell", "-NoProfile", "-Command", "Get-Process Discord* | ForEach-Object Path | Sort-Object -Unique").Output()
	fmt.Fprintln(&o, "Running from:", strings.TrimSpace(string(out)))
	b, err := os.ReadFile(filepath.Join(modDir, "log.txt"))
	if err != nil {
		fmt.Fprintln(&o, "Log: none, so Discord never ran the loader")
	} else {
		lines := strings.Split(strings.TrimSpace(string(b)), "\n")
		if len(lines) > 40 {
			lines = lines[:40]
		}
		fmt.Fprintln(&o, "Log:\n"+strings.Join(lines, "\n"))
	}
	return o.String()
}

func openFolder(name string) error {
	p := filepath.Join(modDir, name)
	if !exists(p) {
		return errors.New("install ZiftyCord first, then this folder will exist")
	}
	return exec.Command("explorer", p).Start()
}

// openWindow shows the installer as an app window, using Edge (every Windows PC has it).
func openWindow(url string) {
	for _, base := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), local} {
		for _, exe := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`} {
			if p := filepath.Join(base, exe); base != "" && exists(p) {
				if exec.Command(p, "--app="+url, "--user-data-dir="+filepath.Join(modDir, "window"), "--window-size=620,700", "--no-first-run", "--no-default-browser-check").Start() == nil {
					return
				}
			}
		}
	}
	quiet("rundll32", "url.dll,FileProtocolHandler", url).Start()
}

func main() {
	if local == "" {
		fmt.Println("This only works on Windows.")
		return
	}
	go cleanUp()
	// The window talks to this program over a private address only this PC can reach.
	// The secret token stops websites from pressing the buttons.
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		fmt.Println(err)
		return
	}
	secret := make([]byte, 16)
	rand.Read(secret)
	token := hex.EncodeToString(secret)
	addr := l.Addr().String()

	ui, _ := fs.Sub(uiFiles, "ui")
	files := http.FileServer(http.FS(ui))
	var busy sync.Mutex
	var open, last atomic.Int64
	last.Store(time.Now().Add(time.Minute).Unix())

	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr {
			http.Error(w, "no", 403)
			return
		}
		if r.Method == "GET" {
			files.ServeHTTP(w, r)
			return
		}
		if r.Method != "POST" || r.Header.Get("X-Token") != token {
			http.Error(w, "no", 403)
			return
		}
		what := strings.TrimPrefix(r.URL.Path, "/api/")
		if what == "alive" { // stays connected for as long as the window is open
			open.Add(1)
			<-r.Context().Done()
			last.Store(time.Now().Unix())
			open.Add(-1)
			return
		}
		switch what {
		case "drag", "minimise", "close":
			windowAction(what)
			w.Write([]byte("{}"))
			return
		}
		if what != "find-update" {
			busy.Lock()
			defer busy.Unlock()
		}
		reply := map[string]any{}
		var err error
		switch what {
		case "status":
			res, e := findResources()
			reply["found"] = e == nil
			reply["installed"] = e == nil && isOurs(filepath.Join(res, "app.asar"))
			reply["running"] = discordRunning()
			reply["version"] = version
			have, _ := os.ReadFile(filepath.Join(modDir, "version.txt"))
			reply["outdated"] = string(have) != version
		case "install":
			err = install()
		case "uninstall":
			err = uninstall()
		case "find-update":
			if u, e := findUpdate(); e == nil && u != nil {
				reply["update"] = u.Version
			}
		case "update":
			err = update()
			if err == nil {
				time.AfterFunc(2*time.Second, func() { os.Exit(0) })
			}
		case "check":
			reply["text"] = check()
		case "open-server":
			err = quiet("rundll32", "url.dll,FileProtocolHandler", "https://discord.gg/p7dUxK2eGj").Start()
		case "open-themes":
			err = openFolder("themes")
		case "open-plugins":
			err = openFolder("plugins")
		}
		if err != nil {
			reply["error"] = err.Error()
		}
		json.NewEncoder(w).Encode(reply)
	})
	go http.Serve(l, nil)
	url := "http://" + addr + "/#" + token
	if os.Getenv("ZC_TEST") != "" {
		fmt.Println(url)
	} else if showWindow(url) {
		busy.Lock() // let anything in progress finish first
		return
	} else {
		openWindow(url + ".") // the dot tells the page it has a normal title bar
	}
	for { // quit a few seconds after the window closes
		time.Sleep(time.Second)
		if open.Load() == 0 && time.Now().Unix()-last.Load() > 4 && busy.TryLock() {
			return
		}
	}
}
