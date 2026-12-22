import { type IncomingMessage, type ServerResponse } from 'node:http';
import { SceneEngine } from './engine.js';
export declare function editorHtml(): string;
export declare function createEditorServer(engine: SceneEngine, port?: number): {
    server: import("http").Server<typeof IncomingMessage, typeof ServerResponse>;
    listen: () => import("http").Server<typeof IncomingMessage, typeof ServerResponse>;
};
