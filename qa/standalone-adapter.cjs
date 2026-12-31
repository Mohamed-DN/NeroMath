const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../dist-standalone/NeroMath/assets");
const mime = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css",
    ".woff2": "font/woff2", ".woff": "font/woff" };
const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    const file = path.resolve(root, "." + rel);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
        res.writeHead(404); res.end(); return;
    }
    res.setHeader("Content-Type", mime[path.extname(file)] || "application/octet-stream");
    fs.createReadStream(file).pipe(res);
});

(async () => {
    let browser;
    try {
        await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
        browser = await chromium.launch({ channel: "msedge", headless: true });
        const page = await browser.newPage({ viewport: { width: 1200, height: 850 } });
        await page.addInitScript(() => {
            window.__messages = [];
            const listeners = [];
            window.chrome = window.chrome || {};
            window.chrome.webview = {
                postMessage: value => window.__messages.push(value),
                addEventListener: (name, fn) => { if (name === "message") listeners.push(fn); },
            };
            window.__standaloneClose = () => {
                let stopped = false;
                for (const fn of listeners) {
                    fn({ data: "standaloneclose|request", stopImmediatePropagation: () => { stopped = true; } });
                    if (stopped) break;
                }
            };
            localStorage.setItem("neromath.theme", "notepad");
        });
        await page.goto("http://127.0.0.1:" + server.address().port + "/index.html");
        await page.waitForSelector(".ProseMirror");
        assert.ok(await page.locator("#sheet").isHidden());
        assert.ok(await page.locator("#expand").isHidden());
        assert.ok(await page.locator('#theme option[value="notepad"]').isDisabled());
        assert.equal(await page.locator("#theme").inputValue(), "white");
        assert.ok(await page.locator("#saveproject").isVisible());
        assert.ok(await page.locator("#pdf").isVisible());
        await page.locator(".ProseMirror").click();
        await page.keyboard.type("Standalone adapter test");
        await page.evaluate(() => { window.__messages.length = 0; window.__standaloneClose(); });
        const messages = await page.evaluate(() => window.__messages);
        const draft = messages.findIndex(msg => msg.startsWith("autosave|"));
        const ack = messages.indexOf("standaloneclose|ack");
        assert.ok(draft >= 0 && ack > draft, JSON.stringify(messages));
        assert.match(messages[draft], /Standalone adapter test/);
        console.log("Standalone controls, fallback theme, and ordered draft flush before close acknowledgement: OK");
    } finally {
        if (browser) await browser.close();
        server.close();
    }
})().catch(err => { console.error(err); process.exitCode = 1; });
