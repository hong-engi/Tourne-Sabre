// The dev servers (:3000 via dev.sh, :3001) have live reload turned off, and the production build
// can be redeployed, while someone is mid-run. Instead of interrupting the run,
// pick up newer code only when a run ends: reload the page then, keeping the
// run summary.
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
// Lab has no run to protect, so in development it picks up new code at once.
export function reloadOnUpdate({interval=1500,load=fetch,reload=()=>window.location.reload()}={}) {
  let busy=false;
  const timer=setInterval(async ()=>{
    if (busy) return;
    busy=true;
    if (await newerBuildAvailable(document,load)) {clearInterval(timer);reload();}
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
