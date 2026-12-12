const {PLAYER_BASE, AUGMENT_VALS, levelForXp, stats, rollPickupXp, hpCap, worldLimit, normalizeDifficulty}=require('./gameRules');
const {mainWeaponType,preparePlayerWeapon,playerWeaponTouches}=require('./playerWeaponGeometry');
const pickupLimit = 3000;
function getRandomId(){
    var letters = 'HONGENGIisworkingreallyhard'
    var id = '';
    for(let i=0;i<6;i++){
        id += letters[Math.floor(Math.random()*letters.length)]
    }
    return id;
}

function getRandomColor() {
    var letters = '6789ABCDEF';
    var color = '#';
    let i = Math.floor(Math.random()*3);
    for(let j=0;j<3;j++){
        if(j===i) color+='FF';
        else for (var k = 0; k < 2; k++) {
            color += letters[Math.floor(Math.random() * 10)];
        }
    }
    return color;
}

class Pos{
    constructor(x,y){
        this.x=x;
        this.y=y;
    }

    static randomPos(){
        let x = Math.random() * 2 * pickupLimit - pickupLimit;
        let y = Math.random() * 2 * pickupLimit - pickupLimit;
        return new Pos(x,y)
    }

    dist(v2){
        return Math.pow((this.x-v2.x)*(this.x-v2.x)+(this.y-v2.y)*(this.y-v2.y),0.5)
    }

    move(dx,dy){
        this.x+=dx;
        this.y+=dy;
    }

    movev(v){
        this.x+=v.x;
        this.y+=v.y;
    }
    
    add(x,y,i=1){
        return new Pos(this.x+x*i, this.y+y*i)
    }

    addv(v,i=1){
        return new Pos(this.x+v.x*i, this.y+v.y*i)
    }

    rot(center,angle,clockwise = true){ // center point, angle in radian
        if(clockwise)angle*=-1;
        const x = this.x - center.x
        const y = this.y - center.y
        return new Pos(Math.cos(angle)*x-Math.sin(angle)*y+center.x,Math.sin(angle)*x+Math.cos(angle)*y+center.y)
    }
}

class Player{
    constructor(name,x=0,y=0){
        this.id = getRandomId();
        this.name = name;
        this.pos = new Pos(x,y);
        this.r = PLAYER_BASE.r;
        this.speed = new Pos(0,0);
        this.sw_angle = 0 * (Math.PI/180);
        this.sw_r = PLAYER_BASE.bladeGap + PLAYER_BASE.swLength / 2;
        this.sw_w = PLAYER_BASE.swWidth;
        this.sw_h = PLAYER_BASE.swLength;
        this.sw_speed = 4 * (Math.PI/180);
        this.hp = stats(1, []).hpmax;
        this.xp = 0;
        this.lv = 1;
        this.hpmax = this.hp;
        this.augments = [];
        this.bonusAugments = 0;
        this.physicsAck={seq:0,x:0,y:0,vx:0,vy:0};
        this.mode = 'pve';
        this.difficulty = 'normal';
        this.stealthUntil = 0;
        this.stealthOrigin = null;
        this.pveCooldownUntil = 0;
        this.pveFreeUntil = 0;
        this.bossBuffUntil = 0;
     
        this.color = getRandomColor();
    }

    static randomPlayer(){
        function randomName(){
            let alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
            let name = '';
            for(let i=0;i<10;i++)
                name+=alphabet[Math.floor(Math.random()*alphabet.length)]
            return name;
        }
        let p = new Player(randomName())
        p.pos = Pos.randomPos();
        return p;
    }

    static schemaPlayer(sch){
        let newPlayer = new Player()
        newPlayer.id = sch._id
        newPlayer.name = sch.name
        newPlayer.pos = new Pos(sch.x,sch.y)
        newPlayer.speed = new Pos(sch.vx,sch.vy)
        newPlayer.r = sch.r
        newPlayer.sw_angle = sch.sw_angle
        newPlayer.sw_r = sch.sw_r
        newPlayer.sw_w = sch.sw_w || 44
        newPlayer.sw_h = sch.sw_h
        newPlayer.sw_speed = sch.sw_speed
        newPlayer.hp = sch.hp
        newPlayer.hpmax = sch.hpmax
        newPlayer.xp = sch.xp
        newPlayer.lv = sch.lv
        newPlayer.mode = sch.mode || 'pve';
        newPlayer.difficulty = normalizeDifficulty(sch.difficulty ?? sch.hard);
        newPlayer.bonusAugments = sch.bonusAugments || 0;
        newPlayer.color = sch.color
        return newPlayer
    }

    addSpeed(x,y){
        this.speed.move(x,y)
    }

    trytohit(enemy){
        if(enemy.id === this.id||this.combatState?.mainHidden)return false;
        const includeHandle=(this.augments||[]).some(id=>id==='handleStrike'||id==='dualTip');
        const type=mainWeaponType(this.combatState?.rps,this.combatState?.glassCrack!=null,!!this.combatState?.discoBall);
        const weapon=preparePlayerWeapon(this,this.pos,this.r,type,includeHandle);
        return playerWeaponTouches(weapon,{x:enemy.pos.x,y:enemy.pos.y,r:enemy.r});
    }

    trytoeat(item){
        const p = this.pos;
        const i = item.pos;
        return Math.pow(i.x-p.x,2)+Math.pow(i.y-p.y,2)<=Math.pow(this.r+item.r,2)
    }

    accel(){
        this.speed.move(-this.speed.x/15,-this.speed.y/15)
    }

    move(dt=1/30){
        const step=dt*30;
        this.pos.move(this.speed.x*step,this.speed.y*step);
        const damping=Math.pow(4/5,step);
        this.speed.x*=damping; this.speed.y*=damping;
        this.bound();
    }

    bound(){
        const limit=worldLimit(this.mode)-this.r;
        this.pos.x=Math.max(-limit,Math.min(limit,this.pos.x));
        this.pos.y=Math.max(-limit,Math.min(limit,this.pos.y));
    }

    sw_rot(angle,clockwise=true){
        if(clockwise)angle*=-1;
        this.sw_angle+=angle;
        this.sw_angle%=(2*Math.PI);
    }

    sw_pos(){
        let p = this.pos.add(0,-this.r-this.sw_r)
        return p.rot(this.pos,this.sw_angle);
    }

    damage(dhp){
        this.hp=Math.max(0,this.hp-dhp)
    }

    dead(){
        return (this.hp <= 0)
    }

    xpup(xp){
        this.xp+=xp;
        const next=levelForXp(this.xp);
        if (next>this.lv) {
            const gained=next-this.lv;
            const previousMax=this.hpmax;
            this.lv=next;
            const max=Math.round(stats(this.lv,this.augments,this.difficulty,this.mode==='pvp').hpmax*(1+(this.smallWinStacks||0)*AUGMENT_VALS.smallWin.hp)*(1+Math.min(AUGMENT_VALS.healVitalGrowth.maxCap,(this.healVitalGrowthStacks||0)*AUGMENT_VALS.healVitalGrowth.maxHpPerCast)));
            if(this.hp>0){
                const levelHeal=gained*Math.round(max*.1);
                this.hp=Math.min(hpCap(max,this.augments),this.hp+Math.max(0,max-previousMax)+levelHeal);
            }
            this.hpmax=max;
        }
        this.r=PLAYER_BASE.r;
    }

}



class Item{
    constructor(pos){
        this.init(pos)
        this.id = getRandomId();
    }

    init(pos){
        this.pos = pos; 
        this.color = getRandomColor();
        this.xp = rollPickupXp();
        this.r = Math.floor(Math.random() * 10)+3;
    }

    static schemaItem(sch){
        let newItem = new Item()
        newItem.id = sch._id
        newItem.pos = new Pos(sch.x,sch.y)
        newItem.color = sch.color
        newItem.xp = sch.xp
        newItem.r = sch.r
        return newItem
    }

    static randomItem(){
        return new Item(Pos.randomPos())
    }

    eaten(player){
        player.xpup(this.xp)
        this.init(Pos.randomPos())
    }
}

export {Player, Pos, Item}
