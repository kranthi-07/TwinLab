import { useEffect, useMemo, useRef } from "react";

const BRIDGE_SCRIPT = `<script>
(function() {
  var pending = {};
  var seq = 0;
  window.addEventListener("message", function(e) {
    var d = e.data;
    if (!d || !d.__twinlab_web_res) return;
    var cb = pending[d.id];
    if (!cb) return;
    delete pending[d.id];
    cb.resolve({
      ok: (d.status || 200) >= 200 && (d.status || 200) < 300,
      status: d.status || 200,
      text: function() { return Promise.resolve(String(d.body == null ? "" : d.body)); },
      json: function() {
        try { return Promise.resolve(JSON.parse(d.body)); }
        catch (err) { return Promise.reject(err); }
      }
    });
  });
  window.fetch = function(url, opts) {
    return new Promise(function(resolve) {
      var id = "r" + (++seq);
      pending[id] = { resolve: resolve };
      window.parent.postMessage({
        __twinlab_web_req: true,
        id: id,
        url: String(url || "/"),
        method: (opts && opts.method) ? String(opts.method).toUpperCase() : "GET"
      }, "*");
    });
  };
  document.addEventListener("click", function(e) {
    var a = e.target && e.target.closest ? e.target.closest("a") : null;
    if (!a) return;
    var href = a.getAttribute("href");
    if (!href || href.startsWith("#")) return;
    e.preventDefault();
    window.parent.postMessage({ __twinlab_web_nav: true, href: href }, "*");
  });
})();
</script>`;

function injectBridge(html) {
    const raw = typeof html === "string" ? html : "";
    if (/<head[^>]*>/i.test(raw)) {
        return raw.replace(/<head[^>]*>/i, (m) => `${m}\n${BRIDGE_SCRIPT}`);
    }
    return `${BRIDGE_SCRIPT}\n${raw}`;
}

/**
 * Renders ESP32/ESP8266 HTML inside a sandboxed iframe with a fetch() + anchor bridge
 * so interactive scripts, sliders, and touch/mouse pedals work live in TwinLab.
 */
export default function VirtualHtmlViewport({ html, className = "", onNavigate, onFetch }) {
    const iframeRef = useRef(null);
    const onNavRef = useRef(onNavigate);
    const onFetchRef = useRef(onFetch);
    onNavRef.current = onNavigate;
    onFetchRef.current = onFetch;

    const srcDoc = useMemo(() => injectBridge(html), [html]);

    useEffect(() => {
        const onMessage = async (e) => {
            if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) return;
            const d = e.data;
            if (!d) return;

            if (d.__twinlab_web_nav && onNavRef.current) {
                onNavRef.current(d.href || "/");
                return;
            }

            if (d.__twinlab_web_req) {
                let res = { status: 200, body: "OK" };
                if (onFetchRef.current) {
                    try {
                        const out = await onFetchRef.current(d.url || "/", d.method || "GET");
                        if (out) res = out;
                    } catch {
                        res = { status: 500, body: "Error" };
                    }
                }
                try {
                    iframeRef.current?.contentWindow?.postMessage(
                        {
                            __twinlab_web_res: true,
                            id: d.id,
                            status: res.status ?? 200,
                            body: res.body ?? ""
                        },
                        "*"
                    );
                } catch {}
            }
        };

        window.addEventListener("message", onMessage);
        return () => window.removeEventListener("message", onMessage);
    }, []);

    return (
        <iframe
            ref={iframeRef}
            title="TwinLab Virtual Device Browser"
            className={className}
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            style={{
                width: "100%",
                height: "100%",
                minHeight: 400,
                border: "none",
                background: "transparent",
                display: "block"
            }}
        />
    );
}
