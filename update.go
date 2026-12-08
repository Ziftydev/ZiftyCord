package main

import (
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"time"
)

//go:embed VERSION
var versionFile string

var (
	version   = strings.TrimSpace(versionFile)
	latestURL = "https://api.github.com/repos/Ziftydev/ZiftyCord/releases/latest"
	assetBase = "https://github.com/Ziftydev/"
)

type release struct {
	Version, URL, Sum string
}

func numbers(v string) []int {
	out := []int{}
	for _, n := range strings.Split(strings.TrimPrefix(v, "v"), ".") {
		i, _ := strconv.Atoi(n)
		out = append(out, i)
	}
	return out
}

// findUpdate asks GitHub for the newest release. It returns nil if you already have it.
func findUpdate() (*release, error) {
	c := http.Client{Timeout: 6 * time.Second}
	r, err := c.Get(latestURL)
	if err != nil {
		return nil, err
	}
	defer r.Body.Close()
	if r.StatusCode != 200 {
		return nil, errors.New("GitHub said " + r.Status)
	}
	var d struct {
		Tag    string `json:"tag_name"`
		Assets []struct {
			Name   string `json:"name"`
			URL    string `json:"browser_download_url"`
			Digest string `json:"digest"`
		} `json:"assets"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&d); err != nil {
		return nil, err
	}
	if !newer(numbers(d.Tag), numbers(version)) {
		return nil, nil
	}
	for _, a := range d.Assets {
		if a.Name == "Ziftycord.exe" && strings.HasPrefix(strings.ToLower(a.URL), strings.ToLower(assetBase)) {
			return &release{strings.TrimPrefix(d.Tag, "v"), a.URL, strings.TrimPrefix(a.Digest, "sha256:")}, nil
		}
	}
	return nil, nil
}

// download fetches the new exe and checks it arrived exactly as GitHub has it.
func (u *release) download() ([]byte, error) {
	c := http.Client{Timeout: 3 * time.Minute}
	r, err := c.Get(u.URL)
	if err != nil {
		return nil, errors.New("couldn't download the update. Check your internet and try again")
	}
	defer r.Body.Close()
	b, err := io.ReadAll(io.LimitReader(r.Body, 100<<20))
	sum := sha256.Sum256(b)
	if err != nil || r.StatusCode != 200 || u.Sum == "" || !strings.EqualFold(hex.EncodeToString(sum[:]), u.Sum) {
		return nil, errors.New("the update didn't download properly. Try again")
	}
	return b, nil
}

// swapExe replaces this program with the new one. Windows won't let you overwrite
// a running program, but it will let you rename it out of the way.
func swapExe(self string, b []byte) error {
	if err := os.WriteFile(self+".new", b, 0o755); err != nil {
		return fmt.Errorf("couldn't save the update: %w", err)
	}
	os.Remove(self + ".old")
	if err := os.Rename(self, self+".old"); err != nil {
		os.Remove(self + ".new")
		return err
	}
	if err := os.Rename(self+".new", self); err != nil {
		os.Rename(self+".old", self)
		return err
	}
	return nil
}

func update() error {
	u, err := findUpdate()
	if err != nil {
		return errors.New("couldn't reach GitHub. Check your internet and try again")
	}
	if u == nil {
		return errors.New("you already have the newest version")
	}
	self, err := os.Executable()
	if err != nil {
		return err
	}
	b, err := u.download()
	if err != nil {
		return err
	}
	if err := swapExe(self, b); err != nil {
		return err
	}
	return exec.Command(self).Start()
}

// cleanUp removes the old version left over from an update.
func cleanUp() {
	if self, err := os.Executable(); err == nil {
		for i := 0; i < 10 && exists(self+".old") && os.Remove(self+".old") != nil; i++ {
			time.Sleep(time.Second)
		}
	}
}
