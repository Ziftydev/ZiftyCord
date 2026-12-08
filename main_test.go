package main

import (
	"crypto/sha256"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestNewer(t *testing.T) {
	if !newer(numbers("v2.10.0"), numbers("2.9.9")) || newer(numbers("v2.1.0"), numbers("2.1.0")) || newer(numbers("2.0.9"), numbers("2.1.0")) {
		t.Fatal("versions compare wrong")
	}
}

func TestAsar(t *testing.T) {
	b := makeAsar(`C:\Users\x\patcher.js`)
	n := binary.LittleEndian.Uint32(b[12:])
	if !json.Valid(b[16:16+n]) || !strings.Contains(string(b), `require("C:\\Users\\x\\patcher.js")`) {
		t.Fatal("bad loader")
	}
}

func TestUpdate(t *testing.T) {
	var s *httptest.Server
	sum := fmt.Sprintf("%x", sha256.Sum256([]byte("NEW")))
	s = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/exe" {
			w.Write([]byte("NEW"))
			return
		}
		fmt.Fprintf(w, `{"tag_name":"v99.0.0","assets":[{"name":"Ziftycord.exe","browser_download_url":"%s/exe","digest":"sha256:%s"}]}`, s.URL, sum)
	}))
	defer s.Close()
	latestURL = s.URL
	if u, _ := findUpdate(); u != nil {
		t.Fatal("accepted a download from the wrong site")
	}
	assetBase = s.URL
	u, err := findUpdate()
	if err != nil || u == nil {
		t.Fatal("no update found", err)
	}
	b, err := u.download()
	if err != nil {
		t.Fatal(err)
	}
	self := filepath.Join(t.TempDir(), "z.exe")
	os.WriteFile(self, []byte("OLD"), 0o755)
	if err := swapExe(self, b); err != nil {
		t.Fatal(err)
	}
	if got, _ := os.ReadFile(self); string(got) != "NEW" {
		t.Fatal("not swapped")
	}
	u.Sum = "bad"
	if _, err := u.download(); err == nil {
		t.Fatal("accepted a damaged download")
	}
}

func TestNewsVersion(t *testing.T) {
	b, _ := os.ReadFile("mod/whatsnew.js")
	if !strings.Contains(string(b), `Ziftycord.version = "`+version+`"`) {
		t.Fatal("whatsnew.js is for a different version")
	}
}
