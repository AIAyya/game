// Small faceted props shared by the close-up arrival and the overhead island.
export function randomSource(seed) {
  return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
}

export function paint(g, color, points, width) {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  if (width) {
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  } else {
    g.closePath();
    g.fillStyle = color;
    g.fill();
  }
}

export function oval(g, x,y,rx,ry, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  g.fill();
}

export function gradient(g, y0, y1, ...colors) {
  const fill = g.createLinearGradient(0,y0,0,y1);
  colors.forEach((c,i) => fill.addColorStop(i/(colors.length-1),c));
  return fill;
}

export function glow(g,x,y,w,h,rgb,opacity) {
  g.save();
  g.translate(x,y);
  g.scale(w,h);
  const c=g.createRadialGradient(0,0,0,0,0,1);
  c.addColorStop(0,'rgba('+rgb+','+opacity+')');
  c.addColorStop(1,'rgba('+rgb+',0)');
  g.fillStyle=c;
  g.fillRect(-1,-1,2,2);
  g.restore();
}

export function local(g,x,y,sx,sy=sx) {
  g.save();
  g.translate(x,y);
  g.scale(sx,sy);
}

export function shadows(g,x,y,w,h) {
  oval(g,x+w*.17,y+2,w,h,'#50363332');
  oval(g,x,y,w*.72,h*.65,'#391e303b');
}

export function stone(g,x,y,w,h, moss=false) {
  local(g,x,y,w,h);
  const a = [-.52,-.17], b = [-.43,-.69], c=[-.2,-1], d=[.2,-.96];
  const e=[.42,-.8], f=[.53,-.24], base=[.18,.025], edge=[-.27,-.015];
  const top = [-.07,-.67], front = [.12,-.38];
  paint(g,'#5d7087',[a,b,c,d,e,f,base,edge]);
  paint(g,'#a4a39a',[a,b,top,front,edge]);
  paint(g,'#778694',[a,edge,front,[-.39,-.24]]);
  paint(g,'#465776',[e,f,base,front]);
  paint(g,'#344762',[f,base,[.01,0],[.44,-.29]]);
  paint(g,'#c7c4a8',[a,b,top,[-.31,-.54]]);
  paint(g,'#ded1ad',[b,c,d,e,top]);
  paint(g,'#91a0a0',[top,e,front]);
  if (moss) {
    paint(g,'#108355',[[-.5,-.51],b,c,d,[.44,-.77],[.37,-.58],[.25,-.65],[.13,-.39],[.01,-.53],[-.17,-.41],[-.22,-.56],[-.34,-.53]]);
    paint(g,'#76bf39',[[-.51,-.63],c,d,e,[-.14,-.59],[-.27,-.45],[-.31,-.59],[-.41,-.5]]);
    paint(g,'#b8e554',[[-.47,-.72],[-.21,-1],d,[.06,-.81]]);
  }
  g.restore();
}

// Each frond is a folded blade with individually cut tips along its edge.
function frond(g, x,y, length,dy,bow,breadth,light,shade) {
  const arc = t => [x+t*length, y+t*dy-4*t*(1-t)*bow];
  const blade = [arc(0)], folds=[arc(0)], rib=[arc(0)];
  for (let i=1;i<=9;i++) {
    const t=i/10, [u,v]=arc(t);
    const w= Math.sin(Math.PI*t)*breadth;
    blade.push([u,v-.63*w]);
    folds.push([u,v+.25*w],[u+length*.06,v+w],[u+length*.08,v+w*.89]);
    rib.push([u,v]);
  }
  paint(g,shade,[...blade,arc(1),...folds.reverse()]);
  paint(g,light,[...blade,arc(1),...rib.reverse()]);
}

export function palm(g,x,y,size,lean=1,stretch=1) {
  local(g,x,y,lean*size,size);
  shadows(g,0,0,23,7);
  paint(g,'#304d3f25',[[-5,1],[9,1],[lean*35,9],[lean*55,17],[lean*32,15]]);
  const spine = i => [-9*i+1.6*i*i,stretch*(-17*i+.28*i*i)];
  for(let i=0;i<8;i++) {
    const [a,b]=spine(i), [u,v]=spine(i+1);
    const w=10-i*.65;
    paint(g,'#704033',[[a-w,b],[a+w,b],[u+w+1,v],[u-w-1,v]]);
    paint(g,'#bc7237',[[a-w,b],[a,b+1],[u+2,v],[u-w,v]]);
    paint(g,'#ecab51',[[a-w,b],[u-w-1,v],[u-w*.45,v]]);
    paint(g,'#8e4d32',[[u-w-2,v],[u+w+2,v],[u+w-1,v+6]]);
  }
  const [u,v]=spine(8);
  frond(g,u,v,-68,-37,22,17,'#79d633','#24a759');
  frond(g,u,v,54,-38,22,18,'#c0f34f','#52bd32');
  frond(g,u,v,-94,8,24,17,'#94df31','#2fae4a');
  frond(g,u,v,84,-10,20,20,'#72d82c','#229e46');
  frond(g,u,v,-66,46,22,20,'#31b742','#057e54');
  frond(g,u,v,67,32,14,19,'#229e55','#056d50');
  for(const [a,b] of [[-8,3],[8,6],[-3,14]]) {
    oval(g,u+a,v+b,8,9,'#743b24');
    oval(g,u+a-2,v+b-3,6,6,'#cb7626');
    oval(g,u+a-4,v+b-5,3,2,'#ffb83b');
  }
  frond(g,u,v,29,60,30,17,'#78cb26','#119545');
  frond(g,u,v,-42,33,23,15,'#afe428','#38ad32');
  g.restore();
}

const leaves = [
  ['#2fc781','#048465','#075356'], ['#93dc30','#34ae36','#04714c'],
  ['#c5ed35','#78c415','#259443'], ['#13966c','#046658','#073e48'],
];

export function plant(g,x,y,w,h,tone=0,flowers=false) {
  local(g,x,y,w,h);
  const colors=leaves[tone];
  for (const [dx,dy] of [[-.27,-.97],[.12,-1],[-.8,-.72],[.9,-.85],[-1,-.28],[1,-.3],[-.31,-.5],[.32,-.6]]) {
    const u=dx*.47, v=dy*.65;
    paint(g,colors[2],[[0,0],[u-.15,v],[dx,dy],[u+.16,v],[.1,0]]);
    paint(g,colors[1],[[0,0],[u-.15,v],[dx,dy],[u+.03,v]]);
    paint(g,colors[0],[[u-.15,v],[dx,dy],[u,v]]);
  }
  if (flowers) for(const [u,v] of [[-.22,-.78],[.33,-.57],[0,-.32]]) {
    paint(g,'#ed3953',[[u,v+.12],[u-.17,v-.12],[u-.03,v-.07],[u+.04,v-.21],[u+.07,v-.04],[u+.18,v-.09],[u+.13,v+.06]]);
    oval(g,u,v,.06,.055,'#ffce24');
  }
  g.restore();
}

export function barrel(g,x,y,s=1) {
  local(g,x,y,s);
  shadows(g,0,0,25,9);
  paint(g,'#793c27',[[-17,-2],[-21,-23],[-18,-41],[18,-41],[21,-21],[17,-2],[6,4],[-8,4]]);
  paint(g,'#cd7432',[[-17,-2],[-21,-23],[-18,-41],[5,-38],[7,-14],[4,4],[-8,4]]);
  paint(g,'#ffa942',[[-17,-4],[-20,-23],[-17,-40],[-10,-38],[-12,-22],[-10,1]]);
  for(const i of [-12,-3,6,13]) paint(g,'#914225',[[i,-41],[1.2*i,-23],[i,-1]],1.3);
  for(const v of [-36,-11]) {
    paint(g,'#353648',[[-20,v],[-6,v+5],[20,v],[20,v+5],[-5,v+10],[-20,v+6]]);
    paint(g,'#748893',[[-20,v],[-6,v+5],[2,v+4],[2,v+9],[-6,v+10],[-20,v+6]]);
    oval(g,-11,v+6,1.2,1.2,'#fcf3c7');
  }
  oval(g,0,-41,18,6,'#ffbd55');
  oval(g,0,-41,15,4,'#98441e');
  oval(g,1,-40,13,3,'#cf7730');
  paint(g,'#a8581a',[[-10,-38],[3,-43]],1);
  g.restore();
}

export function chest(g,x,y,s=1) {
  local(g,x,y,s);
  shadows(g,0,0,37,11);
  paint(g,'#55262a',[[-32,-9],[-36,-31],[-24,-43],[17,-37],[32,-20],[32,0],[9,9]]);
  paint(g,'#bc5526',[[-32,-9],[-31,-29],[10,-12],[9,6]]);
  paint(g,'#f59631',[[-34,-31],[-27,-45],[-10,-48],[30,-31],[11,-14]]);
  paint(g,'#ffcd37',[[-35,-29],[-33,-24],[10,-7],[34,-16],[34,-21],[10,-12]]);
  for (const t of [0,34]) {
    const v=t*.4;
    paint(g,'#ffd13c',[[t-34,v-10],[t-36,v-31],[t-29,v-45],[t-11,v-49],[t-5,v-46],[t-22,v-42],[t-29,v-29],[t-28,v-7]]);
  }
  paint(g,'#ffdc56',[[-17,-25],[-8,-22],[-8,-11],[-17,-15]]);
  oval(g,-13,-18,1.8,2.4,'#431528');
  for (const [u,v] of [[-32,3],[-16,11],[-10,7],[-40,-2],[29,7]]) {
    oval(g,u,v+2,5,2.5,'#c66d0c'); oval(g,u,v,5,2.5,'#ffe93f');
  }
  g.restore();
}

export function post(g,x,y,s=1) {
  local(g,x,y,s);
  g.fillStyle='#65382d'; g.fillRect(-8,-33,16,36);
  g.fillStyle='#a25629'; g.fillRect(-8,-33,10,35);
  for(let k=0;k<3;k++) {
    const h=-23+k*4;
    paint(g,'#693329',[[-9,h],[-1,h+3],[9,h+1]],5);
    paint(g,'#ffcb71',[[-9,h],[-1,h+2],[9,h]],3);
  }
  oval(g,0,-33,8,4,'#f2ae60');
  oval(g,0,-33,5,2.5,'#c47739');
  oval(g,0,-33,3,1.5,'#f2ae60');
  g.restore();
}

// Perspective pier, with its narrower end offshore in the title scene.
export function pier(g,x,y,w, x2,y2,w2, planks=10,scale=1) {
  const row = t => {
    const u=x+(x2-x)*t, v=y+(y2-y)*t, r=(w+(w2-w)*t)*.5;
    return [[u-r,v],[u+r,v]];
  };
  const [l,r]=row(1), [a,b]=row(0);
  paint(g,'#703424',[a,b,[r[0],y2+16],[l[0],y2+16]]);
  paint(g,'#53232b',[l,r,[r[0],y2+16],[l[0],y2+16]]);
  for(let i=0;i<planks;i++) {
    const [[j,v],[k]]=row(i/planks), [[m,t],[n]]=row((i+1)/planks);
    const d=Math.sin(i*21.2)*3;
    paint(g,['#dd8846','#ef9f50','#f3ac52','#e39349'][i%4],[[j+d,v],[k+d,v],[n+d,t-2],[m+d,t-2]]);
    paint(g,'#ffd37b',[[j+d,v],[k+d,v],[j+d+2,v+3]]);
    paint(g,'#ae552a80',[[j+11,(v+t)/2],[j+(k-j)*.4+d,(v+t)/2-1],[k-20,(v+t)/2+1]]);
    for(const u of [j+10,k-10]) oval(g,u,v+4,2,1.35,'#744230');
  }
  for(const i of [0,1]) {
    const rail=[row(0)[i],row(.5)[i],row(1)[i]];
    g.beginPath();
    rail.forEach(([u,v],k) => {
      if(!k) g.moveTo(u,v-20*scale);
      else {
        const [p,q]=rail[k-1];
        g.quadraticCurveTo((p+u)/2,(q+v)/2+8*scale,u,v-20*scale);
      }
    });
    g.strokeStyle='#8c4928'; g.lineWidth=5*scale; g.stroke();
    g.strokeStyle='#ffc45d'; g.lineWidth=2*scale; g.stroke();
    rail.forEach(([u,v])=>post(g,u,v,scale));
  }
}
