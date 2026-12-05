// The production build can be redeployed while someone is mid-run. Instead of
// interrupting the run, pick up newer code only when a run ends: reload the
// page then, keeping the run summary.
const RUN_KEY='tourne-sabre-last-run';

function pageBuildHash() {
  // eslint-disable-next-line no-undef
  return typeof __webpack_hash__==='string'?__webpack_hash__:null;
}
export async function newerBuildAvailable(doc=document,load=fetch,hash=pageBuildHash()) {
  try {
    if (process.env.NODE_ENV!=='production') {
      // The dev server emits <old hash>.hot-update.json once it has compiled
      // past the bundle this page runs. The explicit Accept header keeps the
      // history fallback from answering a missing file with index.html.
      if (!hash) return false;
      const res=await load(`/${hash}.hot-update.json`,{cache:'no-store',headers:{Accept:'application/json'}});
      if (!res.ok) return false;
      const update=await res.json();
      return !!update&&typeof update.h==='string'&&update.h!==hash;
    }
    const manifest=await (await load('/asset-manifest.json',{cache:'no-store'})).json();
    const main=manifest.files&&manifest.files['main.js'];
    return !!main && ![...doc.scripts].some(script=>new URL(script.src,'http://x').pathname===main);
  } catch (err) {return false;}
}
export async function reloadIfUpdated(run,options={}) {
  const {doc=document,load=fetch,reload=()=>window.location.reload()}=options;
  if (!(await newerBuildAvailable(doc,load))) return false;
  try {window.sessionStorage.setItem(RUN_KEY,JSON.stringify(run));} catch (err) {/* the summary is optional */}
  reload();
  return true;
}
// In development nothing reloads on its own: a rebuild (including a Lab
// coefficient save, which rewrites source) would wipe what is on screen and
// steal focus. A badge says when newer code is waiting; ⌘R or a click loads it.
export function showUpdateBadge({interval=1500,load=fetch,doc=document}={}) {
  let busy=false;
  const timer=setInterval(async ()=>{
    if (busy) return;
    busy=true;
    if (await newerBuildAvailable(doc,load)) {
      clearInterval(timer);
      const badge=doc.createElement('button');
      badge.type='button';
      badge.textContent='새 빌드 있음 · ⌘R';
      badge.title='클릭하거나 ⌘R로 새로고침';
      badge.style.cssText='position:fixed;right:12px;bottom:12px;z-index:99999;padding:4px 10px;border:1px solid #f5c542;border-radius:6px;background:rgba(20,20,20,.85);color:#f5c542;font:12px/1.4 sans-serif;cursor:pointer;opacity:.85';
      badge.addEventListener('click',()=>window.location.reload());
      doc.body.appendChild(badge);
    }
    busy=false;
  },interval);
  return ()=>clearInterval(timer);
}
// The summary of the run that ended just before an update reload.
export function takeSavedRun() {
  try {
    const run=JSON.parse(window.sessionStorage.getItem(RUN_KEY)||'null');
    window.sessionStorage.removeItem(RUN_KEY);
    return run;
  } catch (err) {return null;}
}
