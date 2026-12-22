import { drawShip, drawPirate } from './art.js';
import { randomSource, paint, local, oval, gradient, glow, shadows,
  stone, palm, plant, barrel, chest, pier } from './scenery.js';

const W=1440, H=900;
const horizon=355;
const {sin,cos,PI}=Math;

// Cache only the current projection. Dynamic elements stay in world coordinates.
let background;
function backdrop(lobby) {
  if(background?.lobby===lobby) return background.image;
  const image=document.createElement('canvas');
  const scale=1.5;
  image.width=W*scale;
  image.height=H*scale;
  const g=image.getContext('2d',{alpha:false});
  g.scale(scale,scale);
  const rand=randomSource(1687);
  if(lobby) sky(g,rand);
  ocean(g,rand,lobby);
  if(lobby) arrival(g,rand);
  else island(g,rand);
  background={lobby,image};
  return image;
}

function sky(g,rand) {
  g.fillStyle=gradient(g,0,horizon,'#0873b7','#29bde8','#81e6fe','#fff2ab');
  g.fillRect(0,0,W,horizon);
  glow(g,672,294,279,200,'255,232,102',.88);
  oval(g,672,294,49,49,'#fffada');
  for(const [x,y,size] of [[85,249,1.3],[211,331,.74],[672,330,.7],[854,233,1.1],[1078,311,1.15],[1388,180,1.5],[1369,321,.7]]) {
    local(g,x,y,size);
    const rim=[[-192,0],[-166,-10],[-137,-12],[-114,-34],[-75,-41],[-59,-79],[-34,-91],[1,-93],
      [20,-79],[32,-45],[65,-48],[89,-37],[98,-23],[129,-21],[143,-9],[195,0]];
    paint(g,'#ffffe8',rim);
    paint(g,'#caf4ff',[[-192,0],[-122,-8],[-101,-25],[-68,-27],[-50,-17],[-12,-46],[35,-26],[66,-34],[98,-8],[136,-7],[195,0]]);
    paint(g,'#dafbff',[[-156,9],[-65,3],[141,6]]);
    g.restore();
  }
  for(const [x,width,height] of [[-25,402,83],[183,147,29],[423,226,39],[613,383,82],[1180,302,67]]) {
    const peaks=[];
    for(let i=0;i<14;i++) {
      const t=i/13;
      peaks.push([x+t*width,horizon+2-height*sin(t*PI)*(.43+rand()*.63)]);
    }
    paint(g,'#48a8bc',peaks);
    for(let i=2;i<13;i+=2) paint(g,'#65c3cd',[peaks[i-1],peaks[i],[peaks[i][0]+11,horizon+2],[peaks[i][0]-32,horizon+2]]);
  }
  for(const x of [502,627,683,807,873]) {
    paint(g,'#fff9c32b',[[671,289],[x-24,horizon],[x+28,horizon]]);
  }
}

function ocean(g,rand,lobby) {
  const top=lobby?horizon:0;
  g.fillStyle=lobby
    ?gradient(g,top,H,'#1173be','#14b4df','#30e1dc','#0e88bc')
    :gradient(g,0,H,'#0c76b2','#1fb9d8','#13ceca','#0399be','#0064a5');
  g.fillRect(0,top,W,H-top);
  const color=['#6efffa20','#005f9c19','#077fc823','#ffffdc19'];
  for(let i=0;i<1600;i++) {
    const x=rand()*W, depth=rand(), y=top+depth*(H-top);
    const l=12+rand()*53, h=l*(lobby?.02+.19*depth:.26);
    paint(g,color[i%4],[[x-l,y],[x,y-h],[x+l,y],[x+4,y+h]]);
  }
  if(lobby) glow(g,671,355,210,302,'255,247,143',.75);
  for(let i=0;i<740;i++) {
    const x=rand()*W, y=top+rand()*(H-top), l=4+rand()*38;
    paint(g,i%4?'#a1fff988':'#fffed9ca',[[x,y],[x+l*.42,y-1.6],[x+l,y],[x+l*.28,y+1.4]]);
  }
}

function reef(g,x,y,w,s) {
  local(g,x,y,w,s);
  for(const [r,c] of [[1,'#3cf1d98a'],[.82,'#a8ffe1a0'],[.69,'#efffd9'],[.66,'#ffc252'],[.623,'#fff199']]) {
    paint(g,c,[[-r,0],[-r*.67,-r*.55],[-r*.23,-r*.79],[r*.52,-r*.66],[r,-r*.13],
      [r*.82,r*.38],[r*.2,r*.76],[-r*.3,r*.63],[-r*.66,r*.55]]);
  }
  g.restore();
}

// Skull-shaped rock at the centre of the harbour.
function skull(g,x,y) {
  local(g,x,y,1);
  const arch=[[-60,-30],[-69,-76],[-44,-114],[2,-127],[46,-113],[68,-80],[60,-31],[35,-24],
    [33,-2],[-29,0],[-34,-23]];
  paint(g,'#9b7955',arch);
  paint(g,'#ffecb3',[arch[0],arch[1],arch[2],arch[3],arch[4],[50,-76],[43,-39],[23,-27],[20,-7],[-31,-7],arch.at(-1)]);
  paint(g,'#fffdd1',[arch[1],arch[2],arch[3],arch[4],[14,-107],[-42,-103]]);
  paint(g,'#d9b677',[arch[4],arch[5],[51,-51],[42,-62],[30,-95],[-14,-100]]);
  paint(g,'#e1ba76',[arch[0],[-26,-39],[-14,-28],[-22,-19],arch.at(-1)]);
  for(const side of [-1,1]) {
    local(g,0,0,side,1);
    paint(g,'#fffddc',[[10,-66],[47,-85],[52,-57],[39,-38],[17,-40],[7,-52]]);
    paint(g,'#514953',[[9,-66],[47,-86],[51,-60],[40,-43],[19,-43],[7,-55]]);
    paint(g,'#212d3e',[[9,-66],[47,-86],[44,-67],[28,-59],[7,-55]]);
    paint(g,'#805e47',[[10,-3],[13,-23],[16,-6]]);
    g.restore();
  }
  paint(g,'#513633',[[-10,-26],[-3,-46],[2,-47],[10,-28],[0,-30]]);
  paint(g,'#867456',[[-2,0],[1,-22],[5,-4]]);
  paint(g,'#57b631',[[-54,-101],[-41,-119],[2,-130],[47,-118],[50,-105],[18,-113],[14,-102],[8,-117],[-18,-116],[-26,-109]]);
  g.restore();
}

function beach(g,rand) {
  const line=[[0,729],[123,710],[217,739],[249,734],[367,762],[455,748],[531,725],[596,713],[687,688],[860,714],[1012,703],[1280,655],[1440,686]];
  for(const [d,c] of [[-33,'#73ffe9a8'],[-14,'#deffec'],[-6,'#ffd267'],[1,'#fff29a'],[9,gradient(g,690,905,'#fff09a','#ffcb63','#cf7636')]]) {
    paint(g,c,[[0,H],...line.map(([x,y])=>[x,y+d]),[W,H]]);
  }
  for(let i=0;i<280;i++) {
    const x=rand()*W,y=764+rand()*142,w=rand()*7+1;
    paint(g,i%2?'#fff5b0':'#b6552840',[[x-w,y],[x,y-2],[x+w,y],[x-1,y+2]]);
  }
}

function arrival(g,rand) {
  reef(g,404,492,277,59);
  stone(g,462,475,115,85,true);
  stone(g,347,480,88,54,true);
  palm(g,478,472,.76,1);
  palm(g,324,465,.68,-1);
  palm(g,292,480,.43,-1);
  stone(g,521,484,49,28);
  skull(g,404,486);
  for (const [x,y,s] of [[272,484,22],[310,481,31],[358,488,19],[460,490,27],[493,484,25],[524,490,14]]) {
    plant(g,x,y,s,s*1.1,rand()<.4?0:1,true);
  }
  stone(g,336,495,37,19); stone(g,470,496,28,21);
  for(const [x,y,s] of [[73,435,.86],[727,439,.7],[1376,485,1.7]]) {
    reef(g,x,y,160*s,45*s);
    stone(g,x+21*s,y,97*s,74*s,true);
    palm(g,x-18*s,y-9*s,s*.69,x<100?1:-1);
    plant(g,x-5,y,31*s,22*s,0,true);
  }
  beach(g,rand);
  for(const [x,side] of [[-5,1],[796,-1]]) {
    local(g,x,822,side,1);
    paint(g,'#94482335',[[0,0],[84,-85],[234,-50],[92,-51],[148,-29],[186,-31],[205,-16],[97,-29],[64,14]]);
    paint(g,'#94482335',[[0,-42],[49,-114],[163,-136],[145,-115],[133,-129],[116,-105],[95,-124],[71,-78]]);
    g.restore();
  }
  pier(g,404,555,91,397,774,279,16,1.23);
  barrel(g,248,756,1.35);
  chest(g,555,762,1.33);
  stone(g,706,814,171,89,true);
  for (const [x,y,s] of [[83,749,1.12],[656,767,1],[1424,732,1.9]]) {
    plant(g,x,y,84*s,98*s,0,true);
    plant(g,x+55*s,y+18,51*s,73*s,1);
  }
  palm(g,-10,805,1.83,1,2.38);
  palm(g,819,795,1.82,-1,2.34);
  palm(g,1420,810,3.05,-1);
  for (const [x,y,s,k] of [[-12,844,171,3],[135,856,80,0],[681,849,104,1],[772,854,186,3],[1433,864,178,0]]) {
    plant(g,x,y,s,s*.86,k,k!==3);
  }
  for(let x=-41;x<W;x+=52+rand()*75) {
    plant(g,x,921+rand()*16,68+rand()*57,51+rand()*(x>180 && x<620?43:91),x<190||x>616?3:0,rand()<.14);
  }
}

function sixthFlag(g,x,y,size,time) {
  local(g,x,y,size);
  const a=sin(time*2.7)*3,b=sin(time*2.7+1)*4;
  paint(g,'#663f2c',[[0,0],[0,-81]],5);
  paint(g,'#ffb934',[[-1,0],[-1,-81]],2);
  oval(g,0,-80,5,5,'#ffc125'); oval(g,-1,-82,2.4,2.4,'#ffffb3');
  paint(g,'#9b2743',[[0,-74],[31,a-68],[72,b-71],[59,b-49],[74,b-30],[34,a-26],[0,-32]]);
  paint(g,'#fe4938',[[0,-75],[30,a-71],[72,b-71],[57,b-52],[74,b-35],[36,a-32],[0,-37]]);
  paint(g,'#ffb241',[[0,-75],[27,a-73],[72,b-71],[24,a-69]]);
  g.fillStyle='#fffbdb';
  g.font='900 33px Georgia, serif';
  g.textAlign='center';
  g.textBaseline='middle';
  g.fillText('6',26,-54+a);
  g.restore();
}

function star(g,x,y,r) {
  paint(g,'#fffce5',[[x-r,y],[x-r*.18,y-r*.16],[x,y-r],[x+r*.18,y-r*.16],[x+r,y],[x+r*.18,y+r*.16],[x,y+r],[x-r*.18,y+r*.16]]);
}
function glints(g,time,lobby) {
  for(let i=0;i<36;i++) {
    const t=time*.52+i*1.28;
    const r=sin(t*PI);
    if(r<=.25) continue;
    const x=(i*521.32+Math.floor(t/2)*243)%W;
    const y=lobby ? 373+(i*59)%321 : 20+(i*113)%872;
    if(lobby ? y>412 && y<552 && x>76 && x<762 : x>62 && x<1375 && y>137 && y<826) continue;
    star(g,x,y,r*r*10);
  }
  if(lobby) {
    for(let i=0;i<6;i++) {
      const t=time+i*17.3;
      const x=38+((time*12+i*449)%705),y=330+sin(i*3.2)*23+9*cos(t*.62)-i*13;
      const r=6+i*.7;
      const v=-4+4*sin(3*t);
      paint(g,'#245274',[[x-r,y+v],[x-r*.5,y-3],[x,y],[x+r*.5,y-3],[x+r,y+v]],2);
    }
  }
}

function fleet(g,time,lobby) {
  for(const team of [0,1]) {
    const x=lobby ? (team?608:189) : (team?1241:199);
    const y=lobby ? 579 : 771;
    drawShip(g,{team,x,y,width:lobby?302:245,time,flip:!!team});
  }
}

function welcome(g,time) {
  sixthFlag(g,375,561,.81,time);
  fleet(g,time,true);
  for (const [profile,x,y,h] of [[1,311,732,113],[2,482,733,116],[0,398,763,138]]) {
    glow(g,x,y,h*.51,h*.19,'48,20,19',.87);
    shadows(g,x,y,h*.4,h*.1);
    drawPirate(g,{profile,x,y,height:h,time,angle:profile===2?PI:0,
      pose:profile===0 && time%7<1.6?'salute':'idle'});
  }
  for(const [x,y] of [[530,708],[589,735],[543,766]]) {
    const r=sin((time+x)*2.8);
    if(r>.1) star(g,x,y,10*r);
  }
}

export function drawIsland(g,time=0,stage='lobby') {
  const lobby=stage==='lobby';
  g.save();
  g.drawImage(backdrop(lobby),0,0,W,H);
  glints(g,time,lobby);
  if(lobby) welcome(g,time);
  else {
    fleet(g,time,false);
    sixthFlag(g,706,797,.86,time);
    if(['awards','mic','goals','finale'].includes(stage)) fire(g,time);
  }
  g.restore();
}

// A wide beach, three shallow coves for incoming waves and a protected harbour.
const coast=[
  [115,297],[231,252],[271,210],[352,208],[392,235],[448,249],[526,217],
  [534,198],[618,172],[682,226],[739,245],[814,222],[824,196],[886,173],
  [956,199],[968,230],[1014,243],[1063,231],[1123,194],[1206,193],[1223,226],
  [1282,248],[1348,300],[1302,343],[1335,395],[1289,426],[1316,484],
  [1377,521],[1354,564],[1297,590],[1246,663],[1199,671],[1191,715],
  [1143,737],[1052,737],[985,761],[911,767],[865,727],[799,739],[771,762],
  [652,765],[621,739],[567,742],[523,769],[432,766],[353,735],[247,730],
  [213,704],[197,663],[131,634],[88,602],[127,554],[91,515],[97,479],
  [153,440],[153,416],[99,387],[68,348]
];
function shore(g,rand) {
  function band(size,dy=0) {
    return coast.map(([x,y])=>[x+(x-720)*size*.0019,y+dy+(y-460)*size*.0036]);
  }
  for(const [d,c] of [[89,'#24d9d359'],[61,'#49f2dc7a'],[38,'#7ffacdae'],[28,'#ddfff478'],[22,'#efffffc4'],[17,'#7bddcc'],[7,'#c7ffe6']]) {
    paint(g,c,band(d,17));
  }
  for(let i=0;i<620;i++) {
    const k=Math.floor(rand()*coast.length);
    const b=band(11+rand()**2*53,16);
    const [x,y]=b[k], [u,v]=b[(k+1)%b.length], t=rand();
    const length=.02+rand()*.28;
    paint(g,'#f3ffefd0',[[x+(u-x)*t,y+(v-y)*t],[x+(u-x)*(t+length),y+(v-y)*(t+length)]],rand()*3);
  }
  for(const [d,c] of [[21,'#b7673a'],[15,'#ee9443'],[7,'#f6ab52']]) paint(g,c,band(0,d));
  for(let i=0;i<coast.length;i++) {
    const [x,y]=coast[i], [u,v]=coast[(i+1)%coast.length];
    if(x>u && y<v) paint(g,'#a0583b56',[[x,y],[u,v],[u,v+20],[x,y+20]]);
  }
  paint(g,'#ffec96',coast);
  g.save();
  g.clip();
  paint(g,gradient(g,178,740,'#ffe990','#ffda7c','#ffd582','#fac360'),band(-7));
  glow(g,620,376,647,342,'255,244,170',.8);
  // Fine diamonds, shell fragments and small stones. Keep the centre quiet.
  for(let y=168;y<820;y+=32) {
    for(let x=(y%64===8?62:0);x<W;x+=124) {
      paint(g,rand()<.52?'#ffeec61a':'#d2842d0b',[[x-62,y],[x,y-32],[x+62,y],[x,y+32]]);
    }
  }
  for(let i=0;i<1090;i++) {
    const x=rand()*W, y=168+rand()*613, size=1+rand()**3*6;
    paint(g,i%2?'#fffbd376':'#c8602926',[[x-size,y],[x,y-size*.5],[x+size,y],[x,y+size*.4]]);
  }
  for(const [x,y] of [[306,371],[237,593],[364,670],[508,327],[915,683],[1106,386],[1150,597],[650,268]]) {
    const shell=[];
    for(let j=0;j<10;j++) {
      const t=PI*j/5-.3, r=j%2?5:13;
      shell.push([x+r*cos(t),y+r*sin(t)*.7]);
    }
    paint(g,'#ed803d',shell);
    paint(g,'#ffb03d',[shell[0],shell[4],[x,y]]);
    for(let j=0;j<4;j++) oval(g,x+rand()*31-15,y+rand()*9+9,rand()*3,1.3,'#ea8f4b');
  }
  g.restore();
}

function compass(g) {
  local(g,720,493,1,.65);
  g.globalAlpha=.18;
  g.rotate(-PI/24);
  for(const radius of [124,136]) {
    g.beginPath();
    g.arc(0,0,radius,0,PI*2);
    g.strokeStyle='#bc601a';
    g.lineWidth=radius===124?4:2;
    g.stroke();
  }
  for(let i=0;i<48;i++) {
    g.rotate(PI/24);
    paint(g,'#ab5418',[[130,0],[i%3?134:143,0]],2);
    if(i%6) continue;
    const h=i%12?111:167;
    paint(g,'#ac4f0e',[[0,0],[-24,-43],[0,-h]]);
    paint(g,'#fffada',[[0,0],[24,-43],[0,-h]]);
  }
  oval(g,0,0,23,23,'#d3872f');
  oval(g,0,0,17,17,'#fff3ae');
  g.restore();
}

function thicket(g,rand,x,y,w,h,heights) {
  local(g,x,y,w,h);
  const border=[[-1,-.28],[-.44,-1],[.19,-.98],[.91,-.57],[1,.09],[.53,.81],[.18,.79],[-.3,1],[-.78,.57]];
  for(const [offset,c] of [[.23,'#9b682f48'],[.11,'#aa8d33'],[.06,'#91bd21'],[0,'#bde138']]) {
    paint(g,c,border.map(([u,v])=>[u,v+offset]));
  }
  g.restore();
  for(let i=0;i<w/3;i++) {
    const u=x+(rand()-.5)*w*1.54, v=y+(rand()-.5)*h*1.31;
    const length=3+rand()*9;
    paint(g,i%2?'#7fbf1f':'#eaf66a',[[u-length,v],[u,v-4],[u+length,v],[u,v+3]]);
  }
  for(const [u,v,s,t] of heights) {
    shadows(g,x+u,y+v,s*.61,s*.23);
    stone(g,x+u,y+v,s,t,true);
  }
  for(let i=0;i<w/14;i++) {
    const s=13+rand()*17;
    plant(g,x+(rand()-.5)*w*1.55,y+h*(.12+rand()*.45),s,s*(.63+rand()*.8),i%3,i%4===0);
  }
}

function fish(g,x,y,s) {
  local(g,x,y,s,s);
  for(const [u,v] of [[0,0],[27,14],[18,-13],[-9,-24]]) {
    paint(g,'#006c925e',[[u-15,v],[u-5,v-5],[u+7,v-2],[u+14,v-8],[u+13,v+5],[u+8,v],[u-6,v+3]]);
  }
  g.restore();
}

function island(g,rand) {
  for(const [x,y,s] of [[-8,161,1],[1424,198,1.32],[26,882,1.17],[1464,850,1.6]]) {
    reef(g,x,y,155*s,78*s);
    thicket(g,rand,x,y,96*s,28*s,[[5,3,87,68],[-38,8,56,41]]);
    palm(g,x,y-13,s,x>700?-1:1);
  }
  for(const [x,y,s] of [[58,512,1],[1178,69,.9],[994,861,-1.34],[266,117,-1],[1348,687,-1]]) fish(g,x,y,s);
  shore(g,rand);
  compass(g);
  thicket(g,rand,208,277,125,63,[[-48,8,105,82],[42,-14,140,112],[86,4,79,51]]);
  palm(g,235,241,1.26,-1);
  palm(g,141,329,1.06,1);
  palm(g,287,278,.83,1);
  thicket(g,rand,569,246,79,48,[[-9,9,83,60],[28,15,54,30]]);
  palm(g,594,217,.88,-1);
  thicket(g,rand,872,239,87,54,[[-14,-3,109,66],[47,11,45,46]]);
  palm(g,849,236,.68,-1);
  palm(g,893,222,.87,1);
  thicket(g,rand,1219,267,122,73,[[-39,4,126,112],[44,-11,110,67],[51,17,70,53]]);
  palm(g,1158,210,.95,-1);
  palm(g,1261,287,1.27,1);
  palm(g,1134,277,.74,-1);
  thicket(g,rand,1280,348,63,46,[[1,6,78,59]]);
  stone(g,1215,363,33,23);
  thicket(g,rand,154,384,77,51,[[5,2,68,45],[-24,9,52,36]]);
  stone(g,221,421,47,38);
  thicket(g,rand,1244,517,65,112,[[21,-9,84,38],[-12,33,60,55]]);
  palm(g,1263,526,1.09,-1);
  palm(g,1310,555,.86,1);
  chest(g,1218,446,.87);
  stone(g,1193,563,36,19);
  thicket(g,rand,162,526,62,81,[[-9,5,85,51]]);
  palm(g,137,538,1.02,-1);
  barrel(g,212,491,1.15);
  barrel(g,247,524,1.09);
  barrel(g,197,537,.89);
  thicket(g,rand,175,616,76,53,[[-18,9,67,61],[20,5,52,30]]);
  palm(g,185,640,.78,-1);
  thicket(g,rand,1226,629,57,38,[[18,-12,59,39]]);
  barrel(g,1217,643,.86);
  barrel(g,1254,648,1);
  // The mooring lines are behind the moving hulls.
  for(const s of [-1,1]) {
    const at=x=>720+s*x;
    pier(g,at(342),702,97,at(401),796,98,8,.95);
    plant(g,at(247),746,33,33,1,true);
    stone(g,at(213),752,43,23);
    plant(g,at(193),759,22,18,0);
    stone(g,at(441),725,62,30);
  }
  chest(g,562,733,.86);
  barrel(g,895,749,.93);
  pier(g,720,721,123,720,835,158,9,1.04);
  glow(g,288,110,424,315,'255,247,124',.2);
  for(const [x,w] of [[276,113],[399,33],[487,101]]) {
    paint(g,'#fffabd08',[[x,0],[x+w,0],[x-238,602],[x-414,612]]);
  }
}

function fire(g,time) {
  local(g,720,510,1);
  shadows(g,0,0,45,17);
  for(let k=0;k<11;k++) {
    const angle=k*2*PI/11;
    stone(g,38*cos(angle),15*sin(angle),21,13);
  }
  for(const s of [-1,1]) {
    paint(g,'#622c24',[[-26,-9*s-5],[26,9*s-5]],12);
    oval(g,26*s,4,4,6,'#ad682f');
  }
  glow(g,0,-12,85,69,'255,159,15',.9);
  for(let i=0;i<3;i++) {
    const h=57-12*i+7*cos(9*time+i*3), w=24-i*6;
    paint(g,['#ff5b12','#ffad0a','#fff3a5'][i],[[-w,0],[-w,-h*.65],[-w*.35,-h*.49],
      [7*sin(time*6+i),-h],[w*.45,-h*.33],[w,-h*.59],[w*.9,-7],[5,4]]);
  }
  for(let i=0;i<12;i++) {
    const t=(time*.7+i/12)%1;
    oval(g,14*cos(i*13+t*3),-37-61*t,2*(1-t),3*(1-t),'#ff6727');
  }
  g.restore();
}
