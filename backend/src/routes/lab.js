// Enemy lab (bestiary page): live per-type simulations and editable notes.
const express=require('express');
const {readVariantStats,writeVariantStat,readIconBadges,writeIconBadge,EnemyLab,readNotes,writeNote,readFeedback,writeFeedback,readIdeas,addIdea,readAugmentIdeas,writeAugmentIdea,deleteAugmentIdeas,restoreAugmentIdeas,writeName,writeDescription,writeBossPattern,readCoeffs,writeCoeff,writeEnemyStat,readPlayerStats,writePlayerStat,readLabSynergies,createCustomSynergy,updateCustomSynergy,deleteCustomSynergy,writeAugmentSynergies}=require('../game/lab');
const router=express.Router();
const lab=new EnemyLab();

router.get('/types',(req,res)=>{
  try {res.json(lab.types());} catch (err) {res.status(500).json({error:err.message});}
});
router.get('/variants',(req,res)=>{
  try {res.json(readVariantStats());} catch (err) {res.status(500).json({error:err.message});}
});
router.post('/variants/:id',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Variant stats are read-only in production'});
  try {res.json(writeVariantStat(req.params.id,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.put('/types/:type',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Enemy stats are read-only in production'});
  try {res.json(writeEnemyStat(req.params.type,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.get('/player',(req,res)=>{
  try {res.json(readPlayerStats());} catch (err) {res.status(500).json({error:err.message});}
});
router.put('/player',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Player stats are read-only in production'});
  try {res.json(writePlayerStat(req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
// Several types per request: ?types=lancer,flea&attack=1&still=1
router.get('/state',(req,res)=>{
  try {
    const types=String(req.query.types||'').split(',').filter(Boolean).slice(0,60);
    const opts={attack:req.query.attack==='1',move:req.query.still!=='1',session:typeof req.query.session==='string'?req.query.session:'',variant:typeof req.query.variant==='string'?req.query.variant:undefined},now=Date.now();
    res.json(Object.fromEntries(types.map(t=>[t,lab.step(t,now,opts)])));
  } catch (err) {res.status(400).json({error:err.message});}
});
router.post('/step/:type',(req,res)=>{
  try {res.json(lab.stepPlay(req.params.type,Date.now(),req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.post('/reset/:type',(req,res)=>{
  try {lab.reset(req.params.type,Date.now(),(req.body&&req.body.session)||req.query.session||'',(req.body&&req.body.variant)||'');res.json({ok:true});} catch (err) {res.status(400).json({error:err.message});}
});
router.get('/notes',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Notes are unavailable in production'});
  res.json(readNotes());
});
router.put('/notes/:type',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Notes are read-only in production'});
  try {res.json(writeNote(req.params.type,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
// Skill/spell/augment codex: live training ground and feedback (tools/feedback/feedback.json).
router.post('/codex/:id/step',(req,res)=>{
  try {res.json(lab.codexStep(req.params.id,Date.now(),req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.post('/codex/:id/reset',(req,res)=>{
  try {lab.codexReset(req.params.id,(req.body||{}).setup||{},Date.now(),(req.body&&req.body.session)||req.query.session||'');res.json({ok:true});} catch (err) {res.status(400).json({error:err.message});}
});
router.get('/feedback',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Feedback is unavailable in production'});
  res.json(readFeedback());
});
router.put('/feedback/:id',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Feedback is read-only in production'});
  try {res.json(writeFeedback(req.params.id,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.put('/description/:id',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Descriptions are read-only in production'});
  try {res.json(writeDescription(req.params.id,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.get('/icon-badges',(req,res)=>{
  try {res.json(readIconBadges());} catch (err) {res.status(500).json({error:err.message});}
});
router.put('/icon-badges/:id',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Icons are read-only in production'});
  try {res.json(writeIconBadge(req.params.id,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.put('/boss-pattern/:type/:index',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Boss patterns are read-only in production'});
  try {res.json(writeBossPattern(req.params.type,req.params.index,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.put('/name/:section/:id',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Names are read-only in production'});
  try {res.json(writeName(req.params.section,req.params.id,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.get('/coeffs/:id',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Coefficients are unavailable in production'});
  try {res.json(readCoeffs(req.params.id,{section:String(req.query.section||''),name:String(req.query.name||'')}));} catch (err) {res.status(400).json({error:err.message});}
});
router.put('/coeffs/:id',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Coefficients are read-only in production'});
  try {res.json(writeCoeff(req.params.id,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.get('/ideas',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Ideas are unavailable in production'});
  res.json(readIdeas());
});
router.post('/ideas',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Ideas are read-only in production'});
  try {res.json(addIdea(req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.get('/augment-ideas',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Ideas are unavailable in production'});
  try {res.json(readAugmentIdeas());} catch (err) {res.status(500).json({error:err.message});}
});
router.put('/augment-ideas/:id',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Ideas are read-only in production'});
  try {res.json(writeAugmentIdea(req.params.id,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.post('/augment-ideas/delete',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Ideas are read-only in production'});
  try {res.json(deleteAugmentIdeas((req.body||{}).ids));} catch (err) {res.status(400).json({error:err.message});}
});
router.post('/augment-ideas/restore',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Ideas are read-only in production'});
  try {res.json(restoreAugmentIdeas((req.body||{}).removed));} catch (err) {res.status(400).json({error:err.message});}
});
router.get('/synergies',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Synergies are unavailable in production'});
  try {res.json(readLabSynergies());} catch (err) {res.status(500).json({error:err.message});}
});
router.post('/synergies',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Synergies are read-only in production'});
  try {res.json(createCustomSynergy(req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.put('/synergies/augment/:id',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Synergies are read-only in production'});
  try {res.json(writeAugmentSynergies(req.params.id,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.put('/synergies/:id',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Synergies are read-only in production'});
  try {res.json(updateCustomSynergy(req.params.id,req.body||{}));} catch (err) {res.status(400).json({error:err.message});}
});
router.delete('/synergies/:id',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Synergies are read-only in production'});
  try {res.json(deleteCustomSynergy(req.params.id));} catch (err) {res.status(400).json({error:err.message});}
});
router.post('/meta-node-pos',(req,res)=>{
  if (process.env.NODE_ENV==='production') return res.status(403).json({error:'Meta node positions are read-only in production'});
  try {
    const fs=require('fs'),path=require('path');
    const positions=req.body&&req.body.positions;
    if (!positions||typeof positions!=='object') return res.status(400).json({error:'positions object required'});
    const target=path.resolve(__dirname,'../../../frontend/src/MetaTreeModal.js');
    const src=fs.readFileSync(target,'utf8');
    const startMarker='const NODE_POS = {';
    const endMarker='\n};\n\nconst KEYSTONE_LABELS';
    const sIdx=src.indexOf(startMarker),eIdx=src.indexOf(endMarker);
    if (sIdx<0||eIdx<0) return res.status(500).json({error:'NODE_POS block not found'});
    const lines=['const NODE_POS = {'];
    for (const [k,v] of Object.entries(positions)) {
      if (!/^[a-zA-Z0-9_]+$/.test(k)||!Array.isArray(v)||v.length!==2) continue;
      const x=Math.round(Number(v[0])),y=Math.round(Number(v[1]));
      if (!Number.isFinite(x)||!Number.isFinite(y)) continue;
      lines.push(`  ${k}: [${x}, ${y}],`);
    }
    lines.push('};');
    const next=src.slice(0,sIdx)+lines.join('\n')+src.slice(eIdx+3);
    fs.writeFileSync(target,next,'utf8');
    res.json({ok:true,count:lines.length-2});
  } catch (err) {
    res.status(500).json({error:err.message});
  }
});
module.exports=router;
