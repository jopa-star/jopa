from __future__ import annotations
import argparse, json, os, platform, shutil, subprocess, sys, urllib.request
from pathlib import Path

ROOT = Path(os.environ.get("XDG_DATA_HOME", Path.home()/".local/share")) / "helium-agent"
CONFIG = Path(os.environ.get("XDG_CONFIG_HOME", Path.home()/".config")) / "helium-agent"
API = "https://api.github.com/repos/imputnet/helium/releases/latest"

def run(cmd, **kw):
    print("+", " ".join(map(str, cmd)))
    return subprocess.run(cmd, check=True, **kw)

def asset():
    data=json.load(urllib.request.urlopen(API, timeout=20))
    system=platform.system().lower(); machine=platform.machine().lower()
    # Helium publishes names with platform/architecture; never guess a different binary.
    candidates=[a for a in data.get("assets",[]) if any(x in a["name"].lower() for x in (system,))]
    if machine in ("aarch64","arm64"): candidates=[a for a in candidates if "arm64" in a["name"].lower() or "aarch64" in a["name"].lower()]
    elif machine in ("x86_64","amd64"): candidates=[a for a in candidates if "arm64" not in a["name"].lower() and "aarch64" not in a["name"].lower()]
    return data.get("tag_name","unknown"), (candidates[0] if candidates else None)

def install(_):
    ROOT.mkdir(parents=True, exist_ok=True); CONFIG.mkdir(parents=True, exist_ok=True)
    tag, a=asset()
    if a:
        archive=ROOT/a["name"]
        print(f"Downloading Helium {tag} …")
        urllib.request.urlretrieve(a["browser_download_url"], archive)
        print(f"Saved {archive}. Extract/install it using the platform package manager.")
    else: print("No compatible Helium release asset found; install Helium from its releases page.")
    # Harness is deliberately installed from upstream, avoiding a stale fork/vendor copy.
    run([sys.executable,"-m","pip","install","--upgrade","browser-harness"])
    (CONFIG/"config.json").write_text(json.dumps({"cdp_url":"http://127.0.0.1:9222","profile":str(ROOT/"profile")},indent=2))
    print("Installed. Start Helium with --remote-debugging-port=9222, then run: helium-agent harness")

def harness(_):
    cmd=shutil.which("browser-harness")
    if not cmd: raise SystemExit("browser-harness is not installed; run helium-agent install")
    os.environ.setdefault("BU_CDP_URL","http://127.0.0.1:9222")
    os.execv(cmd,[cmd])

def doctor(_):
    print("platform:", platform.platform()); print("python:", sys.version.split()[0])
    print("config:", CONFIG/"config.json", "OK" if (CONFIG/"config.json").exists() else "missing")
    print("harness:", shutil.which("browser-harness") or "missing")
    try: print("latest Helium:", asset()[0])
    except Exception as e: print("GitHub API:", e)

def main():
    p=argparse.ArgumentParser(prog="helium-agent"); s=p.add_subparsers(dest="cmd",required=True)
    s.add_parser("install",help="install/update Helium integration and Browser Harness").set_defaults(fn=install)
    s.add_parser("harness",help="attach harness to Helium over CDP").set_defaults(fn=harness)
    s.add_parser("doctor",help="check installation and connectivity prerequisites").set_defaults(fn=doctor)
    s.add_parser("version").set_defaults(fn=lambda _: print("helium-agent 0.1.0"))
    args=p.parse_args(); args.fn(args)
