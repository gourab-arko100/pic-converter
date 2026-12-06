"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  ArrowLeftRight,
  Archive,
  Binary,
  ChevronRight,
  Crop,
  Files,
  Fingerprint,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  LockKeyhole,
  Menu,
  Moon,
  RotateCw,
  ScanLine,
  Settings,
  ShieldCheck,
  Shrink,
  Sun,
  Type,
  WifiOff,
  X,
} from "lucide-react";
import { tools, type Route } from "../lib/tools";
import { defaults, type Format } from "../lib/image";
import { Workspace } from "./workspace";
import { Install } from "./install";

export const icons = {
  home: LayoutGrid,
  convert: ArrowLeftRight,
  compress: Shrink,
  resize: ScanLine,
  crop: Crop,
  rotate: RotateCw,
  compare: Files,
  batch: Archive,
  metadata: Fingerprint,
  favicon: ImageIcon,
  watermark: Type,
  base64: Binary,
  settings: Settings,
  about: Info,
  privacy: ShieldCheck,
};
const groups = [
  ["WORKSPACE", ["convert", "compress", "resize", "crop", "rotate", "compare"]],
  ["UTILITIES", ["batch", "metadata", "favicon", "watermark", "base64"]],
] as const;
export function Shell({ route }: { route: Route }) {
  const { resolvedTheme, theme, setTheme } = useTheme();
  const [menu, setMenu] = useState(false),
    [online, setOnline] = useState(true),
    [ready, setReady] = useState(false);
  const [preferred, setPreferred] = useState<Format>("png");
  useEffect(() => {
    setReady(true);
    const f = localStorage.getItem("pic-format");
    if (f === "png" || f === "webp" || f === "jpg" || f === "avif")
      setPreferred(f);
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const current = route === "home" ? "convert" : route;
  const entry = tools.find(([id]) => id === current)!;
  const title = route === "home" ? "Convert images" : entry[1];
  const Icon = icons[current];
  function nav(id: Route) {
    const item = tools.find(([value]) => value === id),
      Glyph = icons[id];
    return (
      <Link
        key={id}
        onClick={() => setMenu(false)}
        href={"/" + id}
        aria-current={current === id ? "page" : undefined}
        className={"nav-item " + (current === id ? "active" : "")}
      >
        <Glyph size={17} />
        {item?.[1]}
        {current === id && <span className="nav-marker" />}
      </Link>
    );
  }
  return (
    <div className="frame">
      <a href="#main" className="skip">
        Skip to workspace
      </a>
      <aside className={"sidebar " + (menu ? "open" : "")}>
        <Link className="brand" href="/">
          <img src="/icon.svg" width="36" height="36" alt="" />
          <span>
            Pic Converter<small>IMAGE WORKSPACE</small>
          </span>
        </Link>
        <nav aria-label="Image tools">
          {groups.map(([label, ids]) => (
            <div className="nav-group" key={label}>
              <div className="nav-label">{label}</div>
              {ids.map(nav)}
            </div>
          ))}
        </nav>
        <div className="sidebar-end">
          {nav("settings")}
          <div className="local-card">
            <span className="local-icon">
              <ShieldCheck size={18} />
            </span>
            <div>
              <strong>Private by default</strong>
              <small>Files stay on your device.</small>
            </div>
          </div>
        </div>
      </aside>
      {menu && (
        <button
          className="overlay"
          onClick={() => setMenu(false)}
          aria-label="Close navigation"
        />
      )}
      <div className="main-column">
        <header className="topbar">
          <div className="crumb">
            <button
              className="icon-button menu"
              aria-label={menu ? "Close menu" : "Open menu"}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={19} /> : <Menu size={19} />}
            </button>
            <Link href="/">Workspace</Link>
            <ChevronRight size={14} />
            <span>{title}</span>
          </div>
          <div className="top-actions">
            <Install />
            <span className="privacy-pill">
              {online ? <LockKeyhole size={13} /> : <WifiOff size={14} />}{" "}
              {online ? "Local processing" : "Offline"}
            </span>
            <button
              className="icon-button"
              aria-label="Toggle light or dark theme"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
            >
              {ready && resolvedTheme === "dark" ? (
                <Sun size={18} />
              ) : (
                <Moon size={18} />
              )}
            </button>
          </div>
        </header>
        <main id="main" className="content">
          <div className="intro">
            <div className="intro-icon">
              <Icon size={24} />
            </div>
            <div>
              <h1>{title}</h1>
              <p>
                {route === "home"
                  ? "Change image formats and check what your conversion preserves."
                  : entry[2]}
              </p>
            </div>
          </div>
          {route === "settings" ? (
            <section className="panel prose">
              <h2>Appearance</h2>
              <label>
                Theme
                <select
                  aria-label="Theme"
                  value={ready ? theme : "system"}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option value="system">System</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </label>
              <h2>Conversion defaults</h2>
              <label>
                Preferred output format
                <select
                  value={preferred}
                  onChange={(e) => {
                    const val = e.target.value as Format;
                    setPreferred(val);
                    localStorage.setItem("pic-format", val);
                  }}
                >
                  <option value="png">PNG</option>
                  <option value="webp">WebP</option>
                  <option value="jpg">JPEG</option>
                  <option value="avif">AVIF</option>
                </select>
              </label>
              <p>Preferences are stored on this device.</p>
            </section>
          ) : route === "about" || route === "privacy" ? (
            <section className="panel prose">
              {route === "about" ? (
                <>
                  <h2>Convert with confidence.</h2>
                  <p>
                    Pic Converter compares the decoded input and output pixel by
                    pixel. Verified Lossless requires exact dimensions and
                    matching RGBA values in an 8-bit sRGB canvas. SSIM measures
                    visual similarity separately.
                  </p>
                  <h2>Image formats</h2>
                  <p>
                    Export PNG, WebP, JPEG, AVIF, BMP and ICO. Import those
                    formats plus SVG, GIF, TIFF and HEIC where the file variant
                    can be decoded. Animated sources are read as still images.
                  </p>
                </>
              ) : (
                <>
                  <h2>Your images stay on your device</h2>
                  <p>
                    Image bytes, previews, metadata and results are processed in
                    your browser. Pic Converter has no image upload endpoint,
                    accounts, analytics or cloud backups.
                  </p>
                  <h2>What your browser stores</h2>
                  <p>
                    Local storage holds theme and format preferences. The
                    service worker caches application pages and code, including
                    used codecs. Your files are kept in memory during the
                    workspace session. Hosting providers may record ordinary
                    requests for application assets.
                  </p>
                </>
              )}
            </section>
          ) : (
            <Workspace
              key={route}
              route={route}
              initial={{
                ...defaults,
                format: preferred,
                mode: ["jpg", "avif"].includes(preferred)
                  ? "maximum"
                  : "lossless",
              }}
            />
          )}
          {route === "home" && (
            <>
              <section className="home-section">
                <h2>Popular conversions</h2>
                <div className="shortcuts">
                  {[
                    ["PNG", "JPEG", "jpg"],
                    ["JPEG", "PNG", "png"],
                    ["PNG", "WebP", "webp"],
                    ["WebP", "PNG", "png"],
                    ["HEIC", "JPEG", "jpg"],
                  ].map(([a, b, f]) => (
                    <Link
                      className="shortcut"
                      href={"/convert?format=" + f}
                      key={a + b}
                    >
                      {a}
                      <ArrowLeftRight size={14} />
                      {b}
                    </Link>
                  ))}
                </div>
              </section>
              <section className="home-section">
                <h2>More image tools</h2>
                <div className="tool-grid">
                  {tools.slice(1, 11).map(([id, label, description]) => {
                    const Glyph = icons[id];
                    return (
                      <Link className="tool-card" key={id} href={"/" + id}>
                        <span className="tool-card-icon">
                          <Glyph size={19} />
                        </span>
                        <span>
                          <strong>{label}</strong>
                          <small>{description}</small>
                        </span>
                        <ChevronRight size={16} />
                      </Link>
                    );
                  })}
                </div>
              </section>
              <section className="home-section assurance">
                <ShieldCheck size={24} />
                <div>
                  <h2>
                    Convert with confidence. Preserve every possible detail.
                  </h2>
                  <p>
                    Verified Lossless decodes the result and compares every
                    pixel in the browser’s 8-bit sRGB image. Source images and
                    their metadata stay on your device.
                  </p>
                </div>
              </section>
            </>
          )}
        </main>
        <footer>
          <span>
            Pic Converter <span className="footer-dot">·</span> Image tools that
            run on your device
          </span>
          <div>
            <Link href="/about">About</Link>
            <Link href="/privacy">Privacy</Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
