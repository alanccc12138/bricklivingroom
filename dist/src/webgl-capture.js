import { createServer } from 'node:http';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { constants } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
function capturePageHtml() {
    return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#e8f3f8}canvas{display:block;width:100vw;height:100vh}</style>
</head><body><canvas id="webgl" aria-label="Living room WebGL render"></canvas>
<script>window.addEventListener('bricklivingroom-webgl-ready',()=>{document.documentElement.dataset.ready='true'})</script>
<script type="module" src="/webgl.js"></script></body></html>`;
}
async function resolveWebglBundle() {
    const candidates = [
        process.env.BRICKLIVINGROOM_WEBGL_BUNDLE,
        fileURLToPath(new URL('../webgl.js', import.meta.url)),
    ].filter((value) => Boolean(value));
    for (const candidate of candidates) {
        try {
            await access(candidate, constants.R_OK);
            return candidate;
        }
        catch {
            // Try the next explicit or build-relative location.
        }
    }
    throw new Error('The WebGL bundle is missing. Run `npm run build` before rendering a room.');
}
async function createCaptureServer(scene, bundlePath, options) {
    const server = createServer(async (request, response) => {
        try {
            const url = new URL(request.url || '/', 'http://127.0.0.1');
            if (url.pathname === '/') {
                response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
                response.end(capturePageHtml());
                return;
            }
            if (url.pathname === '/webgl.js') {
                response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' });
                response.end(await readFile(bundlePath));
                return;
            }
            if (url.pathname === '/api/scene/raw') {
                response.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
                response.end(JSON.stringify({ scene }));
                return;
            }
            response.writeHead(404);
            response.end('Not found');
        }
        catch (error) {
            response.writeHead(500);
            response.end(error instanceof Error ? error.message : String(error));
        }
    });
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => resolve());
    });
    const address = server.address();
    if (!address || typeof address === 'string') {
        server.close();
        throw new Error('Unable to determine the local WebGL capture port.');
    }
    const query = new URLSearchParams({ camera: options.camera || 'isometric', fit: options.fit || 'room' });
    for (const [key, value] of [['theta', options.theta], ['phi', options.phi], ['radius', options.radius]])
        if (value !== undefined)
            query.set(key, String(value));
    if (options.target)
        query.set('target', options.target.join(','));
    return { server, url: `http://127.0.0.1:${address.port}/?${query}` };
}
function browserCandidates() {
    if (process.env.BRICKLIVINGROOM_BROWSER)
        return [process.env.BRICKLIVINGROOM_BROWSER];
    if (process.platform === 'darwin')
        return [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
        ];
    if (process.platform === 'win32')
        return [
            process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe') : '',
            process.env.PROGRAMFILES ? join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe') : '',
        ].filter(Boolean);
    return ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'google-chrome', 'chromium', 'chromium-browser'];
}
async function findBrowser() {
    for (const candidate of browserCandidates()) {
        if (!candidate)
            continue;
        try {
            if (candidate.includes('/') || candidate.includes('\\')) {
                await access(candidate, constants.X_OK);
                return candidate;
            }
            const pathSeparator = process.platform === 'win32' ? ';' : ':';
            for (const directory of (process.env.PATH || '').split(pathSeparator)) {
                const path = join(directory, candidate);
                try {
                    await access(path, constants.X_OK);
                    return path;
                }
                catch {
                    // Continue through PATH entries.
                }
            }
        }
        catch {
            // Keep searching for the configured system browser.
        }
    }
    throw new Error('A Chromium-based browser is required for WebGL rendering. Install Chrome or set BRICKLIVINGROOM_BROWSER to its executable path.');
}
async function runBrowser(browser, url, screenshotPath, profilePath, width, height) {
    const args = [
        '--headless=new',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--hide-scrollbars',
        '--enable-unsafe-swiftshader',
        `--user-data-dir=${profilePath}`,
        `--window-size=${width},${height}`,
        '--virtual-time-budget=2500',
        `--screenshot=${screenshotPath}`,
        url,
    ];
    await new Promise((resolve, reject) => {
        const child = spawn(browser, args, { stdio: ['ignore', 'ignore', 'pipe'] });
        let stderr = '';
        child.stderr.on('data', (chunk) => { stderr += String(chunk); });
        const timer = setTimeout(() => {
            child.kill('SIGKILL');
            reject(new Error(`WebGL browser capture timed out after 30 seconds. ${stderr.trim()}`));
        }, 30_000);
        child.once('error', (error) => {
            clearTimeout(timer);
            reject(error);
        });
        child.once('exit', (code, signal) => {
            clearTimeout(timer);
            if (code === 0)
                resolve();
            else
                reject(new Error(`WebGL browser capture failed with ${signal || `exit code ${code}`}. ${stderr.trim()}`));
        });
    });
}
/**
 * Capture a PNG from the browser WebGL renderer. This intentionally starts
 * from the same bundled renderer as the interactive editor so a human and an
 * Agent inspect identical geometry, lighting, materials and occlusion.
 */
export async function renderSceneWebglPng(scene, options = {}) {
    const width = options.width || 1200;
    const height = options.height || 800;
    const camera = options.camera || 'isometric';
    const fit = options.fit || 'room';
    const bundlePath = await resolveWebglBundle();
    const browser = await findBrowser();
    const directory = await mkdtemp(join(tmpdir(), 'bricklivingroom-webgl-'));
    const screenshotPath = join(directory, 'render.png');
    const profilePath = join(directory, 'profile');
    let captureServer;
    try {
        captureServer = await createCaptureServer(scene, bundlePath, { camera, fit, theta: options.theta, phi: options.phi, radius: options.radius, target: options.target });
        await runBrowser(browser, captureServer.url, screenshotPath, profilePath, width, height);
        const png = await readFile(screenshotPath);
        if (png.length < 1000)
            throw new Error('WebGL capture produced an invalid PNG.');
        return png;
    }
    finally {
        if (captureServer)
            await new Promise((resolve) => captureServer?.server.close(() => resolve()));
        await rm(directory, { recursive: true, force: true });
    }
}
