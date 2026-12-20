import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createBlankScene, SceneEngine } from './engine.js'
import { renderScenePng } from './renderer.js'
import { listElementTemplates } from './templates.js'
import { listRoomTemplates } from './room-templates.js'
import type { AxisRotation, ElementKind, RoomScene } from './types.js'

const kinds = listElementTemplates().map((template) => template.id)

function sendJson(response: ServerResponse, body: unknown, status = 200) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  response.end(JSON.stringify(body))
}

function sendHtml(response: ServerResponse) {
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
  response.end(editorHtml())
}

async function body(request: IncomingMessage) {
  let value = ''
  for await (const chunk of request) value += chunk
  return value ? JSON.parse(value) as Record<string, unknown> : {}
}

export function editorHtml() {
  const templateOptions = listRoomTemplates().map((template) => `<option value="${template.id}">${template.name}</option>`).join('')
  const palette = listElementTemplates().map((template) => `<button class="palette" data-kind="${template.id}" title="${template.footprint.width} × ${template.footprint.depth} studs">${template.name}<small>${template.brickCount} bricks</small></button>`).join('')
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>bricklivingroom editor</title>
<style>
:root{color-scheme:light;--ink:#2e2824;--muted:#766b62;--line:#e1d8ce;--accent:#b45f3c;--panel:#fffaf4}*{box-sizing:border-box}body{margin:0;font:14px system-ui,-apple-system,sans-serif;color:var(--ink);background:#f2eee8}header{height:56px;background:#332b27;color:white;display:flex;align-items:center;padding:0 20px;gap:16px}header h1{font-size:17px;margin:0}header span{opacity:.7;font-size:12px}.layout{display:grid;grid-template-columns:270px minmax(440px,1fr) 300px;height:calc(100vh - 56px);min-height:620px}.panel{background:var(--panel);border-right:1px solid var(--line);overflow:auto;padding:14px}.right{border-left:1px solid var(--line);border-right:0}.section{border-bottom:1px solid var(--line);padding-bottom:14px;margin-bottom:14px}.section h2{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin:0 0 9px}.palette{display:flex;justify-content:space-between;width:100%;text-align:left;border:1px solid var(--line);background:white;padding:8px 10px;border-radius:7px;margin:4px 0;cursor:pointer;color:var(--ink)}.palette:hover{border-color:var(--accent);background:#fff5ee}.palette small{color:var(--muted)}label{display:block;font-size:12px;color:var(--muted);margin:7px 0 3px}input,select,button.action{font:inherit;border:1px solid #cfc4ba;border-radius:6px;padding:7px;background:white;color:var(--ink)}input{width:75px}.row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.action{cursor:pointer}.action.primary{background:var(--accent);color:white;border-color:var(--accent)}.action.danger{color:#a42f2f}.viewport{display:flex;flex-direction:column;min-width:0}.toolbar{padding:10px 14px;background:white;border-bottom:1px solid var(--line);display:flex;gap:7px;align-items:center;flex-wrap:wrap}.toolbar .spacer{flex:1}.canvas{flex:1;display:flex;align-items:center;justify-content:center;padding:18px;background:linear-gradient(145deg,#e9f3f7,#f5efe7);overflow:auto}.canvas canvas{width:100%;height:100%;min-height:0;display:block;touch-action:none}.canvas img{display:none}.element{border:1px solid var(--line);background:white;border-radius:7px;padding:8px;margin:5px 0;cursor:pointer}.element.selected{border-color:var(--accent);box-shadow:0 0 0 2px #b45f3c33}.element b{display:block}.element small{color:var(--muted)}.status{font-size:12px;line-height:1.45;background:#f7f1eb;border-radius:7px;padding:9px;white-space:pre-wrap}.status.error{background:#fff0ed;color:#8c2c24}.hint{color:var(--muted);font-size:12px;line-height:1.4}
</style></head><body><header><h1>bricklivingroom</h1><span>Manual editor · LEGO-style elements, sets, collision-aware placement</span></header>
<div class="layout"><aside class="panel"><div class="section"><h2>Room template</h2><select id="roomTemplate"><option value="">Blank room</option>${templateOptions}</select><div class="row" style="margin-top:7px"><button class="action primary" id="applyTemplate">Apply</button><button class="action" id="newRoom">New blank</button></div><p class="hint">Applying a template replaces the current scene. Save first if you want to keep it.</p></div><div class="section"><h2>Elements</h2><div id="palette">${palette}</div></div></aside>
<main class="viewport"><div class="toolbar"><button class="action" data-camera="isometric">Isometric</button><button class="action" data-camera="top">Top</button><button class="action" data-camera="front">Front</button><span class="spacer"></span><button class="action" id="undo">Undo</button><button class="action primary" id="save">Download JSON</button></div><div class="canvas"><canvas id="webgl" aria-label="Interactive 3D living room"></canvas><img id="render" alt="Living room render"></div></main>
<aside class="panel right"><div class="section"><h2>Place selected element</h2><div class="row"><label>X <input id="x" type="number" value="0" step="1"></label><label>Z <input id="z" type="number" value="0" step="1"></label><label>Rotation <select id="rotation"><option>0</option><option>90</option><option>180</option><option>270</option></select></label></div><button class="action primary" id="place">Place</button><p class="hint">Choose an element on the left, set its room coordinates, then place it. Every placement is undoable.</p></div><div class="section"><h2>Selected</h2><div id="selection" class="status">Nothing selected.</div><div class="row" style="margin-top:7px"><label>Color <input id="color" type="color" value="#b45f3c"></label><button class="action" id="paint">Paint element</button><button class="action" id="left">←</button><button class="action" id="up">↑</button><button class="action" id="down">↓</button><button class="action" id="right">→</button><button class="action" id="rotate">Rotate</button><button class="action" id="duplicate">Duplicate</button><button class="action danger" id="remove">Remove</button></div></div><div class="section"><h2>Scene elements</h2><div id="elements"></div></div><div class="section"><h2>Validation</h2><div id="validation" class="status">Checking…</div></div></aside></div>
<script>
const state={camera:'isometric',selectedKind:'sofa',selectedId:null,scene:null};
const $=id=>document.getElementById(id);
async function api(path,options){const res=await fetch(path,options);const data=await res.json();if(!res.ok)throw new Error(data.message||data.result?.message||'Request failed');return data}
function render(){ $('render').src='/api/render?camera='+state.camera+'&elementId='+encodeURIComponent(state.selectedId||'')+'&v='+Date.now(); window.dispatchEvent(new Event('bricklivingroom-reload')); }
function show(data){state.scene=data.scene||data;const summary=state.scene.summary||state.scene;const els=summary.elements||[];$('elements').innerHTML=els.map(e=>'<div class="element '+(e.id===state.selectedId?'selected':'')+'" data-id="'+e.id+'"><b>'+e.name+'</b><small>'+e.kind+' · '+e.position.join(', ')+' · '+e.brickCount+' bricks</small></div>').join('')||'<p class="hint">No elements yet.</p>';$('validation').textContent=summary.validation?.ok?'No hard collisions. '+summary.validation.issues.length+' warnings.':'Hard collision or boundary issue found. '+(summary.validation?.issues||[]).map(i=>i.message).join('\\n');$('validation').className='status '+(summary.validation?.ok?'':'error');const selected=els.find(e=>e.id===state.selectedId);$('selection').textContent=selected?selected.name+'\\n'+selected.kind+'\\nposition '+selected.position.join(', ')+'\\nrotation '+selected.rotation:'Nothing selected.';document.querySelectorAll('.element').forEach(el=>el.onclick=()=>{state.selectedId=el.dataset.id;show(data)});render()}
async function refresh(){show(await api('/api/scene'))}
async function action(payload){try{const data=await api('/api/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});show(data);if(!data.result?.ok)alert(data.result?.message||'The change was rejected')}catch(error){alert(error.message||String(error))}}
window.addEventListener('bricklivingroom-select',event=>{state.selectedId=event.detail.elementId;refresh()});document.querySelectorAll('.palette').forEach(button=>button.onclick=()=>{state.selectedKind=button.dataset.kind;document.querySelectorAll('.palette').forEach(x=>x.style.outline='');button.style.outline='2px solid var(--accent)'});document.querySelector('[data-kind="sofa"]').style.outline='2px solid var(--accent)';document.querySelectorAll('[data-camera]').forEach(button=>button.onclick=()=>{state.camera=button.dataset.camera;window.brickWebgl?.setCamera(state.camera);render()});$('place').onclick=()=>action({action:'place',kind:state.selectedKind,x:+$('x').value,z:+$('z').value,rotation:+$('rotation').value});$('applyTemplate').onclick=()=>{if(confirm('Replace the current scene with this template?'))action({action:'template',templateId:$('roomTemplate').value,replace:true})};$('newRoom').onclick=()=>{if(confirm('Clear the current scene?'))action({action:'blank'})};$('undo').onclick=()=>action({action:'undo'});$('paint').onclick=()=>state.selectedId&&action({action:'paint',elementId:state.selectedId,color:$('color').value});$('remove').onclick=()=>state.selectedId&&action({action:'remove',elementId:state.selectedId});$('duplicate').onclick=()=>state.selectedId&&action({action:'duplicate',elementId:state.selectedId});$('rotate').onclick=()=>{const e=state.scene.summary.elements.find(x=>x.id===state.selectedId);if(e)action({action:'move',elementId:e.id,x:e.position[0],z:e.position[1],rotation:(e.rotation+90)%360})};[['left',-1,0],['right',1,0],['up',0,-1],['down',0,1]].forEach(([id,dx,dz])=>$(id).onclick=()=>state.selectedId&&action({action:'nudge',elementId:state.selectedId,dx,dz}));$('save').onclick=async()=>{const data=await api('/api/save');const blob=new Blob([data.scene],{type:'application/json'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='living-room.scene.json';link.click()};refresh().catch(error=>alert(error.message));
</script><script type="module" src="/webgl.js"></script></body></html>`
}

export function createEditorServer(engine: SceneEngine, port = 4173) {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`)
      if (request.method === 'GET' && url.pathname === '/') return sendHtml(response)
      if (request.method === 'GET' && url.pathname === '/api/scene') return sendJson(response, { scene: engine.summary() })
      if (request.method === 'GET' && url.pathname === '/api/scene/raw') return sendJson(response, { scene: engine.scene })
      if (request.method === 'GET' && url.pathname === '/webgl.js') {
        const script = await readFile(new URL('../webgl.js', import.meta.url))
        response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' })
        response.end(script)
        return
      }
      if (request.method === 'GET' && url.pathname === '/api/save') return sendJson(response, { scene: engine.save() })
      if (request.method === 'GET' && url.pathname === '/api/render') {
        const camera = (url.searchParams.get('camera') || 'isometric') as 'isometric' | 'top' | 'front'
        const selected = url.searchParams.get('elementId')
        const highlightIds = selected ? engine.scene.elements.find((element) => element.id === selected)?.brickIds : undefined
        const png = await renderScenePng(engine.scene, { camera, width: 1200, height: 760, showLabels: false, highlightIds })
        response.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-store' }); response.end(png); return
      }
      if (request.method === 'POST' && url.pathname === '/api/action') {
        const input = await body(request)
        let result
        switch (input.action) {
          case 'blank': result = engine.load(createBlankScene()); break
          case 'place': result = engine.addElement(input.kind as ElementKind, { x: Number(input.x), z: Number(input.z), rotation: Number(input.rotation) as AxisRotation }); break
          case 'move': result = engine.moveElement(String(input.elementId), Number(input.x), Number(input.z), Number(input.rotation) as AxisRotation); break
          case 'nudge': result = engine.nudgeElement(String(input.elementId), Number(input.dx), Number(input.dz)); break
          case 'duplicate': result = engine.duplicateElement(String(input.elementId)); break
          case 'remove': result = engine.removeElement(String(input.elementId)); break
          case 'paint': { const selected = engine.scene.elements.find((element) => element.id === String(input.elementId)); result = selected ? engine.paintBricks(selected.brickIds, String(input.color)) : engine.paintBricks([], String(input.color)); break }
          case 'undo': result = engine.undo(); break
          case 'template': result = engine.applyRoomTemplate(String(input.templateId), { replace: Boolean(input.replace) }); break
          default: return sendJson(response, { message: 'Unknown editor action.' }, 400)
        }
        return sendJson(response, { result, scene: engine.summary() }, result.ok ? 200 : 409)
      }
      response.writeHead(404); response.end('Not found')
    } catch (error) { sendJson(response, { message: error instanceof Error ? error.message : String(error) }, 500) }
  })
  return { server, listen: () => server.listen(port, () => console.error(`bricklivingroom editor is running at http://localhost:${port}`)) }
}

async function main() {
  const path = process.env.BRICKLIVINGROOM_SCENE
  const scene = path ? JSON.parse(await readFile(path, 'utf8')) as RoomScene : createBlankScene()
  createEditorServer(new SceneEngine(scene), Number(process.env.PORT || 4173)).listen()
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((error) => { console.error(error); process.exit(1) })
