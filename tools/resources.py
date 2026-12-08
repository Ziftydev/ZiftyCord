"""Makes rsrc_windows_amd64.syso, which gives Ziftycord.exe its icon and details.
Go adds it to the .exe by itself. Run from the main folder: python3 tools/resources.py"""
import struct

VERSION = open("VERSION").read().strip()
LANG = 0x0809  # British English


def text(s):
    return (s + "\0").encode("utf-16-le")


def pad(b):
    return b + b"\0" * (-len(b) % 4)


def block(key, value=b"", kids=(), is_text=False):
    out = pad(b"\0" * 6 + text(key)) + value
    for k in kids:
        out = pad(out) + k
    length = len(value) // 2 if is_text else len(value)
    return struct.pack("<3H", len(out), length, int(is_text)) + out[6:]


def version_info():
    a, b, c = (int(n) for n in VERSION.split("."))
    fixed = struct.pack("<13I", 0xFEEF04BD, 0x10000, a << 16 | b, c << 16, a << 16 | b, c << 16, 0x3F, 0, 0x40004, 1, 0, 0, 0)
    words = {"CompanyName": "Zifty", "FileDescription": "ZiftyCord", "FileVersion": VERSION, "InternalName": "ZiftyCord",
             "OriginalFilename": "Ziftycord.exe", "ProductName": "ZiftyCord", "ProductVersion": VERSION}
    strings = block("StringFileInfo", kids=[block("080904B0", kids=[block(k, text(v), is_text=True) for k, v in words.items()])])
    return block("VS_VERSION_INFO", fixed, [strings, block("VarFileInfo", kids=[block("Translation", struct.pack("<2H", LANG, 1200))])])


MANIFEST = b"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
<trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges><requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security></trustInfo>
<compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1"><application><supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/></application></compatibility>
<application xmlns="urn:schemas-microsoft-com:asm.v3"><windowsSettings><dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness></windowsSettings></application>
</assembly>"""

ico = open("assets/icon.ico", "rb").read()
count = struct.unpack("<H", ico[4:6])[0]
icons, group = {}, struct.pack("<3H", 0, 1, count)
for i in range(count):
    w, h, col, res, planes, bits, size, at = struct.unpack("<4B2H2I", ico[6 + 16 * i:22 + 16 * i])
    icons[i + 1] = ico[at:at + size]
    group += struct.pack("<4B2HIH", w, h, col, res, planes, bits, size, i + 1)

# type -> id -> data  (3 icon, 14 icon group, 16 version, 24 manifest)
tree = {3: icons, 14: {1: group}, 16: {1: version_info()}, 24: {1: MANIFEST}}

items = [(t, i, d) for t in sorted(tree) for i, d in sorted(tree[t].items())]
size_dir = lambda n: 16 + 8 * n
at = size_dir(len(tree))
type_at, id_at = {}, {}
for t in sorted(tree):
    type_at[t] = at
    at += size_dir(len(tree[t]))
for t, i, _ in items:
    id_at[t, i] = at
    at += size_dir(1)
entry_at = {}
for t, i, _ in items:
    entry_at[t, i] = at
    at += 16
data_at = {}
for t, i, d in items:
    at += -at % 8
    data_at[t, i] = at
    at += len(d)
raw = bytearray(at + -at % 8)
relocs = []


def directory(where, entries):
    struct.pack_into("<2I4H", raw, where, 0, 0, 0, 0, 0, len(entries))
    for n, (key, off, sub) in enumerate(entries):
        struct.pack_into("<2I", raw, where + 16 + 8 * n, key, off | (0x80000000 if sub else 0))


directory(0, [(t, type_at[t], True) for t in sorted(tree)])
for t in sorted(tree):
    directory(type_at[t], [(i, id_at[t, i], True) for i in sorted(tree[t])])
for t, i, d in items:
    directory(id_at[t, i], [(LANG, entry_at[t, i], False)])
    struct.pack_into("<4I", raw, entry_at[t, i], data_at[t, i], len(d), 0, 0)
    relocs.append(entry_at[t, i])
    raw[data_at[t, i]:data_at[t, i] + len(d)] = d

start = 20 + 40
rel_at = start + len(raw)
sym_at = rel_at + 10 * len(relocs)
out = struct.pack("<2H3I2H", 0x8664, 1, 0, sym_at, 1, 0, 0)
out += struct.pack("<8s6I2HI", b".rsrc", 0, 0, len(raw), start, rel_at, 0, len(relocs), 0, 0x40000040)
out += bytes(raw)
for r in relocs:
    out += struct.pack("<2IH", r, 0, 3)
out += struct.pack("<8sIhH2B", b".rsrc", 0, 1, 0, 3, 0) + struct.pack("<I", 4)
open("rsrc_windows_amd64.syso", "wb").write(out)
print("made the icon for", VERSION)
