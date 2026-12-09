/* Paper spec: early-summer working cape, clear late morning, a vermilion lighthouse as the first read.
 * Stock: 0.08u rigid fibre card, ochre kraft reverse. Palette: open sea #699797, shoal #84adac,
 * foam #e9e4c9, paths #d6ba87, cliff #a08764, grass #7e8b63, red #aa4637, lamp #edbd66,
 * ink #233f40, sand #ead3a5, shadow #5c7378. Key 52deg/50deg, fill 0.23, soft sea-slate shadows.
 * Lens 28deg/47deg, band .40, blur 13px at 1080; near water and reeds overlap the frame.
 * Desktop 1440x900 + phone 390x844; homepage hero runs continuous, normal and midfold stills.
 * Ground: printed tide-chart sea, layered paper shoreline, curling footpath and low cut dune sails.
 * Layout: leave quiet water for copy at left. Right: tower, keeper houses and dock, 17 kinds of props.
 * Motion: fixed-step hinge springs, ~0.25s up with light overshoot, ~0.7s down, .09s group stagger.
 * Life: gulls, bobbing boats and coastal grass. No auto audio. No sky, gloss, scaling or opaque HUD.
 */
import {createHarness} from 'papercraft/templates/popup-3d/harness.js';
import {boxFold, prismFold, platform, layeredCard, makeCard} from 'papercraft/lib/paperkit-3d.js';
import {rng, shade, shape} from 'papercraft/lib/paperkit-2d.js';

const S={sea:'#6b9a9f',shoal:'#8db4ae',foam:'#ece5ca',path:'#d7b581',cliff:'#9e8261',grass:'#78885d',red:'#af4338',lamp:'#f1bd6d',ink:'#273e3d',sand:'#e6d1a9',cream:'#f4e5c6',shadow:'#59737b',green:'#4f7167',gold:'#c58d4c'};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const params=new URLSearchParams(location.search);
const boxMode=params.get('mode')==='box';
const roomType=boxMode&&params.get('room');
const homeRooms=roomType==='home';
const roomStop=({archive:'town',studio:'town',forest:'forest',tower:'tower',pier:'pier'})[roomType];
const hasRoom=id=>homeRooms||roomStop===id;
function start(){
  const H=createHarness({bounds:{x0:-72,x1:84,z0:-78,z1:70},ground:S.sea,stock:'#f3efe2',
    view:{dist:58,fov:28,pitch:47,yaw:-9,target:[0,1,-1],closer:1.0,subjectY:.13},
    testView:{dist:29,target:[12,3,-5]},subject:[12,4,-5],focus:[13,3,-5],autoOpen:!boxMode&&!reduce, play:false,
    light:{keyDir:[-0.82,1.12,0.58],leak:S.shadow},lens:{focusBand:.31,maxBlur:13,greenDesat:.06,contrast:1.12},crossTurn:34});
  const {popup}=H, random=rng(86127);
  const island=[[3,-24],[10,-27],[23,-26],[34,-20],[42,-14],[45,-6],[42,2],[35,10],[27,14],[14,13],[8,9],[4,6],[4,2],[7,-2],[6,-6],[0,-9],[-3,-13],[-2,-19]];
  const shore=(k,dx=0,dz=0)=>island.map(([x,z])=>[16+(x-16)*k+dx,-6+(z+6)*k+dz]);
  const walk=[[23,8],[19,7],[15,6],[12,2],[11,-1],[13,-4],[15,-7],[18,-10],[24,-10],[29,-8],[36,-7]];
  const forestSite=[21,-16.5], forestBench=hasRoom('forest');
  const forestTrail=[[18,-10],[19,-11.5],[20.5,-13.1],[21,-16.4]];
  H.printGround(({g,X,Z,rnd,torn,line,bandOf})=>{
    const wash=[1.33,1.22,1.12,1.055,1], tones=['#7ca6a6','#92b7ae','#adc5ac','#c7c5a1',S.sand];
    wash.forEach((k,i)=>torn(shore(k),tones[i],i===3?'#eee3c7':'#b6c3a8'));
    torn([[1,-15],[4,-19],[12,-22],[19,-22],[29,-20],[34,-15],[30,-9],[25,-8],[19,-12],[12,-10],[7,-8],[5,-10]],'#abb087','#d4c69e');
    torn([[15,-4],[23,-6],[30,-4],[34,1],[28,4],[22,5],[16,2]],'#b6b68d','#d8c59f');
    torn(bandOf(walk,.83),S.path,'#efe2bc'); line(walk,.07,'#b1885b70');
    if(forestBench)torn(bandOf(forestTrail,.48),'#beab7c','#dfd3a9');
    for(let i=0;i<460;i++){
      const x=-56+rnd()*126,z=-54+rnd()*106;
      if(x>-5&&x<53&&z>-31&&z<19)continue;
      const l=.35+rnd()*1.6;
      line([[x,z],[x+l*.55,z-.08],[x+l,z+.08]],.025+rnd()*.042, i%6?'#d6ded040':'#e8e5cc85');
    }
    const around=shore(1.26);for(let i=0;i<around.length;i++){
      const [x,z]=around[i],[a,b]=around[(i+1)%around.length];
      for(let j=0;j<3;j++){const p=j/3+.04;line([[x+(a-x)*p,z+(b-z)*p],[x+(a-x)*(p+.19),z+(b-z)*(p+.19)]],.06,'#edebce90');}
    }
    for(let i=0;i<730;i++){
      const x=rnd()*39,z=-22+rnd()*33;
      if(island.some(([u,v])=>Math.hypot(x-u,z-v)<1.6)||x<5||x>36||z<-20||z>9)continue;
      g.fillStyle=i%3?'#816f4b32':'#f8ecd17d';g.fillRect(X(x),Z(z),1+rnd()*3,1+rnd()*2);
    }
  },{ppu:14,seed:425});

  const poly=(g,pts)=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
  const rect=(g,x,y,w,h,r=.04)=>{g.beginPath();g.roundRect(x,y,w,h,r);g.fill();};
  const oval=(g,x,y,rx,ry,a=0)=>{g.beginPath();g.ellipse(x,y,rx,ry,a,0,2*Math.PI);g.fill();};
  const sheet=(P,c)=>{P.gradient(shade(c,.12),shade(c,-.12),.35);P.felt(.34);};
  const layer=(P,c,fn,lip=.57)=>P.layer(fn,c,{lip,shadow:.64});
  function pane(P,x,y,w,h){
    layer(P,S.ink,g=>rect(g,x,y,w,h));
    layer(P,S.lamp,g=>{for(let i=0;i<2;i++)for(let j=0;j<2;j++)rect(g,x+w*(.12+.42*i),y+h*(.12+.42*j),w*.34,h*.34,.02);},.45);
    layer(P,S.cream,g=>rect(g,x-w*.09,y-.06,w*1.18,h*.10));
  }
  const planks=(c,n=7)=>(P)=>{sheet(P,c);const {box:b}=P;for(let i=0;i<n;i++){const t=b.w/n;layer(P,shade(c,[-.16,.05,-.03][i%3]),g=>rect(g,b.x0+t*i+.025,b.y0,t*.94,b.h,.02),.28);}P.marks('tick',{color:shade(c,-.35),alpha:.24,size:.06,angle:.3});};
  const shingles=(c)=>(P)=>{sheet(P,c);const {box:b}=P;
    for(let j=0;j<6;j++)for(let i=-1;i<9;i++){
      const w=b.w/8,h=b.h/6,y=b.y0+j*h*.99,x=b.x0+(i+(j%2)*.5)*w;
      layer(P,shade(c,[.04,-.12,.13,-.04][(i+8+j*3)%4]),g=>rect(g,x,y,w*.97,h*1.06,Math.min(.1,h*.21)),.38);
    }
  };
  const stops={tower:[],town:[],pier:[],post:[],forest:[]};
  const postSite=[16.5,0];
  function mailbox(x,z){
    const body=[[-1.09,1.02],[-1.09,2.18],[-.92,2.52],[-.63,2.69],[.63,2.69],[.94,2.51],[1.09,2.18],[1.09,1.02]];
    const front=P=>{
      sheet(P,'#a34f40');
      layer(P,'#c47b5f',g=>rect(g,-.92,1.15,1.84,1.08,.12));
      layer(P,'#67413a',g=>rect(g,-.73,2.04,1.46,.19,.04));
      layer(P,S.cream,g=>rect(g,-.43,1.32,.86,.52,.04));
      layer(P,'#a15747',g=>poly(g,[[-.38,1.76],[0,1.49],[.38,1.76],[.29,1.76],[0,1.59],[-.29,1.76]]));
      layer(P,S.gold,g=>{oval(g,-.76,1.36,.065,.065);oval(g,.76,1.36,.065,.065);});
    };
    const node=layeredCard([
      {pts:[[-.25,0],[-.25,1.77],[.25,1.77],[.25,0]],paint:planks('#aa835a',3),z:.05},
      {pts:body,paint:P=>sheet(P,'#723d35'),z:-.33},
      {pts:body,paint:P=>sheet(P,'#884438'),z:-.08},
      {pts:body,paint:front,z:.18},
    ],{...H.cardOpts(x,z,1,null,.9),edge:.07});
    stops.post.push(node);
    popup(null,null,{node,height:2.69,x,z,yaw:-.12,level:true,order:4.2});
  }
  const roomDoors=Object.create(null);
  function hingedDoor(id,node,x,z,w,h,color){
    const hinge=new H.THREE.Group();hinge.position.set(x,.035,z);
    hinge.add(makeCard([[0,0],[w,0],[w,h],[0,h]],{paper:H.paper,seed:884,thickness:.04,pxPerUnit:58,paint:P=>{
      planks(color,3)(P);layer(P,S.gold,g=>oval(g,w*.8,h*.47,.063,.061));
    }}));node.add(hinge);roomDoors[id]=hinge;
  }
  function tower(x,z){
    const oct=r=>Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4+Math.PI/8)*r,Math.sin(i*Math.PI/4+Math.PI/8)*r]);
    const stripe=(front)=>(P)=>{sheet(P,S.cream);const {box:b}=P;
      for(const [f,h] of [[0,.13],[.28,.22],[.65,.20],[.93,.07]])layer(P,S.red,g=>rect(g,b.x0,b.y0+b.h*f,b.w,b.h*h,0));
      P.marks('tick',{color:'#795849',alpha:.24,size:.065,angle:.09});
      if(front){pane(P,b.x0+b.w*.30,b.h*.53,b.w*.40,.74);layer(P,S.ink,g=>rect(g,b.x0+b.w*.23,.09,b.w*.54,1.52,.12));layer(P,'#8e7757',g=>rect(g,b.x0+b.w*.32,.16,b.w*.37,1.25,.09));}
    };
    const glazing=(P)=>{sheet(P,'#743f36');const {box:b}=P;pane(P,b.x0+.09,.19,b.w-.18,b.h-.35);};
    const enter=hasRoom('tower'), half=2.15*Math.sin(Math.PI/8), frontZ=2.15*Math.cos(Math.PI/8);
    const node=prismFold(oct(2.15),{h:8.4,center:true,paper:H.paper,seed:111,print:{pxPerUnit:42},paints:{wall:[stripe(true),stripe(false),stripe(false),stripe(false)],roof:planks(S.red,5)},holes:enter?{0:[[[half-.42,.04],[half+.42,.04],[half+.42,1.59],[half-.42,1.59]]]}:{}});
    if(enter)hingedDoor('tower',node,-.44,frontZ+.06,.88,1.58,'#4f645b');
    const lamp=prismFold(oct(1.66),{h:1.60,roof:'pyramid',roofH:1.26,center:true,paper:H.paper,seed:113,print:{pxPerUnit:39},paints:{wall:glazing,roof:shingles(S.red)}});
    stops.tower.push(node);
    popup(null,null,{node,height:11.3,x,z,yaw:-.18,level:true,order:3.2});
    popup(null,null,{node:lamp,height:2.86,parent:node.userData.top,level:true,yaw:.04,order:5.6});
  }
  function cottage(x,z,w,d,wall,roof,yaw,stop='town'){
    const archive=(hasRoom('town')&&x===18&&z===-7)||stop==='pier'||stop==='forest';
    const front=(P)=>{sheet(P,wall);const {box:b}=P;layer(P,shade(wall,-.19),g=>rect(g,b.x0,0,b.w,.28,0));
      const body=(xx,yy)=>pane(P,xx,yy,.83,.86);body(b.x0+.45,1.25);body(b.x1-1.33,1.25);
      if(stop==='forest')layer(P,'#e8dab0',g=>rect(g,-.37,1.86,.74,.38,.025));
      if(!archive){layer(P,shade(roof,-.36),g=>rect(g,-.38,.12,.76,1.41,.11));layer(P,shade(roof,.12),g=>rect(g,-.28,.14,.56,1.25,.08));layer(P,S.cream,g=>oval(g,.17,.68,.07,.07));}P.marks('tick',{color:shade(wall,-.25),alpha:.36,size:.08,angle:.05});
    };
    const side=(P)=>{sheet(P,wall);const {box:b}=P;layer(P,shade(wall,-.14),g=>rect(g,b.x0,0,b.w,.26,0));pane(P,b.cx-.39,1.00,.78,.78);};
    const node=boxFold({w,d,wallH:2.62,roofH:1.42,paper:H.paper,seed:1000+Math.round(x*35+z),print:{pxPerUnit:31},paints:{front,gable:side,roof:shingles(roof)},holes:archive?{front:[[[-.36,.04],[.36,.04],[.36,1.58],[-.36,1.58]]]}:{}});
    if(archive)hingedDoor(stop,node,-.37,.052,.74,1.56,stop==='pier'?'#805441':'#457063');
    stops[stop].push(node);
    popup(null,null,{node,height:4.04,x,z,yaw,level:true});
  }
  const cliffPts=[[-3,0],[-2.87,.58],[-2.42,1.86],[-1.66,2.62],[-1.2,2.81],[-.56,2.12],[.03,2.4],[.51,1.88],[1.17,1.79],[1.88,.91],[2.8,.58],[3,0]];
  function cliff(x,z,k,yaw){
    const layers=[0,1,2,3].map((i)=>{const c=shade(S.cliff,-.22+i*.11);return {pts:cliffPts.map(([a,b])=>[a*(1+i*.04)+(i-1.2)*.17,b*(1-i*.18)]),z:i*.35,paint:(P)=>{
      sheet(P,c);const {box:b}=P;
      layer(P,shade(c,-.25),g=>poly(g,[[b.x0,0],[b.x0+.5,b.h*.6],[b.x0+1.6,b.h*.75],[b.x0+1.9,0]]));
      layer(P,shade(c,.18),g=>poly(g,[[b.x0+.66,0],[b.x0+1.9,b.h*.64],[b.x0+2.83,b.h*.58],[b.x1,0]]));
      layer(P,'#949366',g=>poly(g,[[b.x0,1.25],[b.x0+1.5,b.h],[b.x0+2.18,b.h],[b.x0+3.62,b.h*.55],[b.x0+1.51,b.h*.67]]));
      P.marks('tick',{color:'#624e40',alpha:.34,size:.09,angle:.24});
    }};});
    const node=layeredCard(layers,H.cardOpts(x,z,k,null,.58));
    popup(null,null,{node,height:2.9,x,z,scale:k,yaw});
  }
  const cut={
    pine:[[-1.13,0],[-.93,.59],[-1.35,.58],[-.89,1.41],[-1.14,1.36],[-.63,2.18],[-.78,2.14],[-.12,3.1],[.12,3.16],[.78,2.14],[.63,2.18],[1.13,1.36],[.89,1.41],[1.35,.58],[.89,.61],[1.13,0]],
    grass:[[-.8,0],[-.92,.56],[-.76,.62],[-.36,.36],[-.55,1.12],[-.36,1.26],[-.1,.58],[.19,1.32],[.38,1.23],[.25,.52],[.72,.84],[.89,.68],[.62,0]],
    broom:[[-1,0],[-1.07,.48],[-.85,.86],[-.49,1.06],[-.26,.99],[.03,1.28],[.46,1.24],[.67,.98],[.96,.84],[1.1,.54],[.94,0]],
    rock:[[-1,0],[-1.04,.38],[-.68,.69],[-.24,.89],[.35,.77],[.76,.59],[.99,.13],[.91,0]],
    marker:[[-.26,0],[-.25,.72],[-.76,.82],[-.87,1.23],[.62,1.33],[.86,1.06],[.63,.78],[.23,.78],[.21,0]],
    crate:[[-.59,0],[-.63,.72],[-.56,.8],[.58,.82],[.67,.7],[.56,0]],
    barrel:[[-.57,0],[-.68,.28],[-.64,.75],[-.48,1.03],[.48,1.03],[.59,.79],[.67,.27],[.55,0]],
    buoy:[[-.45,0],[-.56,.26],[-.46,.65],[-.15,.69],[-.14,.98],[.15,.98],[.16,.69],[.47,.65],[.55,.25],[.44,0]],
    fence:[[-1.3,0],[-1.3,.86],[-1.15,1.03],[-.98,.88],[-.98,.66],[-.17,.69],[-.17,.93],[-.02,1.08],[.12,.92],[.12,.69],[.94,.75],[.94,.94],[1.09,1.09],[1.25,.93],[1.27,0],[.94,0],[.94,.48],[.12,.43],[.12,0],[-.17,0],[-.17,.42],[-.98,.4],[-.98,0]],
  };
  function prop(x,z,kind,k=1,v=0){
    const points=cut[kind], tones={pine:['#4f695e','#5d856b'],grass:['#738656','#a49858'],broom:['#66815f','#a19d5c'],rock:['#81786a','#a29175'],marker:['#8e5b45','#417178'],crate:['#9c7247','#b18651'],barrel:['#8b6546','#a78758'],buoy:[S.red,'#317181'],fence:['#ad8c57','#82694c']};
    const c=tones[kind][v%2];
    const paint=(P)=>{sheet(P,c);const {box:b}=P,w=b.w,h=b.h;
      if(kind==='pine'){
        for(let i=0;i<4;i++){const y=h*(.12+i*.21),r=w*(.46-i*.098);
          layer(P,shade(c,[-.17,.13,-.09,.18][i]),g=>poly(g,[[-r,y],[r,y],[r*.64,y+h*.11],[0,y+h*.33],[-r*.65,y+h*.11]]));}
        for(let i=0;i<12;i++){const q=(i%4)/4,y=h*(.17+Math.floor(i/4)*.18),x=(q-.43)*w*(.66-Math.floor(i/4)*.13);layer(P,i%3?'#aeb08a':'#d2bc84',g=>oval(g,x,y,.075,.13,-.55),.25);}
      }else if(kind==='grass'||kind==='broom'){
        for(let i=0;i<8;i++){const x=(i-3.5)*.165,y=.33+(i%4)*.18;layer(P,['#a4a676','#c4ad68','#516b55'][i%3],g=>oval(g,x,y,.10,.23,-x*.85),.37);}
        if(kind==='broom')for(let i=0;i<5;i++)layer(P,i%2?'#f2d887':'#c88551',g=>oval(g,(i-2)*.19,.61+(i%3)*.13,.077,.075));
      }else if(kind==='rock'){
        layer(P,shade(c,.22),g=>poly(g,[[-.9,.29],[-.24,.89],[.29,.75],[.61,.26],[.12,.40]]));layer(P,shade(c,-.25),g=>poly(g,[[.61,.26],[.39,.74],[1,0],[-.1,0]]));
      }else if(kind==='buoy'){
        layer(P,S.cream,g=>rect(g,-.5,.28,1,.17,0));layer(P,S.ink,g=>rect(g,-.13,.78,.26,.11));
      }else if(kind==='marker'){
        layer(P,S.cream,g=>rect(g,-.64,.90,1.24,.28));layer(P,S.ink,g=>poly(g,[[-.35,1], [.23,1],[.23,1.12],[.42,1.03],[.23,.93],[.23,.99],[-.35,.96]]));
      }else if(kind==='fence'){
        layer(P,shade(c,.28),g=>rect(g,-1.13,.57,2.26,.08,0));layer(P,shade(c,-.29),g=>{for(const xx of [-1.12,-.03,1.08])oval(g,xx,.54,.046,.05);});
      }else{
        for(let i=0;i<4;i++)layer(P,shade(c,i%2?.16:-.18),g=>rect(g,b.x0+.09+w*i*.21,.04,w*.19,h-.08,.02),.3);
        for(const y of [.18,h-.22])layer(P,kind==='barrel'?S.ink:shade(c,.25),g=>rect(g,b.x0,y,w,.1,0),.38);
      }
    };
    if(kind==='buoy')k*=.75;
    return popup(points,paint,{x,z,cross:kind==='pine'||kind==='buoy',scale:k,edge:.055,res:.53,sway:kind==='grass'||kind==='broom'?.3:0});
  }
  const floating=[];
  function boat(x,z,scale,c,yaw){
    const hull=[[-2.14,.30],[-2.38,.85],[-.95,.89],[-.68,1.60],[-.41,1.72],[-.17,3.17],[.12,3.18],[.25,1.73],[.83,1.63],[1.01,.93],[2.14,1.01],[2.44,1.21],[2.29,.71],[1.78,.11],[-1.71,0]];
    const paint=(P)=>{sheet(P,c);
      layer(P,shade(c,-.32),g=>poly(g,[[-2.36,.16],[2.3,.27],[2.42,.57],[-2.32,.43]]));
      layer(P,S.cream,g=>poly(g,[[-2.35,.83],[2.33,.99],[2.31,.79],[-2.27,.66]]));
      layer(P,S.cream,g=>rect(g,-.77,1.02,1.53,.63));layer(P,S.ink,g=>rect(g,-.78,1.61,1.56,.13));
      for(const xx of [-.42,.13])layer(P,S.ink,g=>rect(g,xx,1.20,.27,.24));
      layer(P,S.lamp,g=>rect(g,-.14,2.6,.27,.31));
      layer(P,shade(c,.25),g=>rect(g,-1.46,.45,.54,.16));
    };
    const side=[[-.64,0],[-.85,.37],[-.67,.66],[.67,.66],[.84,.38],[.61,0]];
    const p=popup(hull,paint,{x,z,scale,yaw,cross:'half',second:{pts:side,ymax:.66,paint:planks(c,4)},edge:.065});
    floating.push({p,x,z,base:p.group.position.y,phase:random()*6});
  }
  function gull(x,z,y,s){
    const wings=[[-1.29,.31],[-1.21,.52],[-.64,.55],[-.18,.33],[.16,.33],[.62,.56],[1.24,.55],[1.32,.38],[.58,.4],[.22,.14],[.04,0],[-.13,0],[-.39,.22]];
    const h=popup(wings,(P)=>{sheet(P,S.cream);layer(P,'#526b6e',g=>{rect(g,-1.32,.31,.49,.30);rect(g,.88,.35,.47,.27);});layer(P,S.gold,g=>oval(g,.025,.09,.09,.061));},{x,z,scale:s,edge:.035,yaw:-.24,res:.6,order:8});
    floating.push({p:h,x,z,base:y,phase:random()*6,gull:true});
  }
  const postOutline=(w,h)=>[[-w/2,0],[-w/2,h],[w/2,h],[w/2,0],[w/2-.37,0],[w/2-.37,h*.71],[.19,h*.71],[.19,0],[-.19,0],[-.19,h*.71],[-w/2+.37,h*.71],[-w/2+.37,0]];
  function pier(x,z,w,d,yaw){
    const height=.81;
    const node=platform({w,d,h:height,paper:H.paper,seed:714,facePts:postOutline(w,height),supportPts:postOutline(w*.9,height).map(([a,b])=>[a,b-height]),
      print:{pxPerUnit:33},paints:{face:planks('#8b6a4a',8),support:planks('#7c644c',7),deck:planks('#af8b5b',10)}});
    stops.pier.push(node);
    popup(null,null,{x,z,node,height,yaw,level:true});
    const paint=P=>{sheet(P,'#5e6960');layer(P,S.cream,g=>rect(g,-.11,.42,.22,.11));};
    for(const a of [-w*.37,w*.37])popup([[-.12,0],[-.12,.55],[.11,.55],[.11,0]],paint,{x:a,z:-.17,parent:node.userData.deck,order:6,edge:.035});
  }
  tower(13,-5);
  if(boxMode)mailbox(...postSite);
  const scrollChapters=['visual','interaction','data'];
  let benchScroll, benchOpen=false, benchStart=0, benchFrom=0, benchProgress=0, benchReady=false, paperShot=null;
  function makeBenchScroll(parent){
    const T=H.THREE, length=4.55, depth=1.96, strips=128, left=-2.31, y=.018, z=-1.41;
    const paper=document.createElement('canvas');paper.width=1024;paper.height=440;
    const g=paper.getContext('2d'), fiber=rng(672);
    g.fillStyle='#ebd9a8';g.fillRect(0,0,1024,440);
    for(let i=0;i<5600;i++){
      g.fillStyle=i%3?'#77532413':'#fff1ce55';
      g.fillRect(fiber()*1024,fiber()*440,2+fiber()*5,1);
    }
    g.strokeStyle='#a27e4a';g.lineWidth=4;g.strokeRect(16,17,951,406);
    g.strokeStyle='#b49a65';g.lineWidth=1;g.strokeRect(24,25,935,390);
    const inks=['#355d60','#9c4939','#486346'];
    const labels=['画面怎么做','交互怎么接','数据怎么来'];
    for(let i=0;i<3;i++){
      const cx=165+i*317;
      g.save();g.translate(cx,0);
      g.fillStyle=inks[i];g.fillRect(-112,58,224,7);
      g.font='bold 29px system-ui,sans-serif';g.textAlign='center';g.fillText(`0${i+1}`,0,106);
      g.lineWidth=13;g.strokeStyle=inks[i];g.lineJoin='round';g.lineCap='round';
      if(i===0){
        g.beginPath();g.moveTo(-89,250);g.lineTo(-51,199);g.lineTo(-4,214);g.lineTo(53,170);g.lineTo(91,211);g.lineTo(53,254);g.lineTo(-89,250);g.stroke();
        g.fillStyle='#f4e4b6';g.fillRect(-16,153,32,70);g.fillStyle='#9c4939';g.fillRect(-18,174,36,14);g.fillRect(-18,207,36,14);g.beginPath();g.moveTo(-26,154);g.lineTo(0,125);g.lineTo(26,154);g.fill();
      }else if(i===1){
        g.beginPath();g.moveTo(-82,231);g.lineTo(3,155);g.lineTo(85,223);g.lineTo(2,262);g.closePath();g.stroke();
        for(const [x,y] of [[-82,231],[3,155],[85,223],[2,262]]){g.beginPath();g.arc(x,y,13,0,Math.PI*2);g.fill();}
      }else{
        for(const [j,w] of [164,134,101].entries()) g.fillRect(-w/2,149+j*37,w,23);
      }
      g.font='bold 34px system-ui,sans-serif';g.fillStyle='#283e35';g.fillText(labels[i],0,339);
      g.fillStyle=inks[i];g.fillRect(-31,370,62,4);
      if(i<2){g.fillStyle='#a27e4a';g.fillRect(158,79,2,293);}
      g.restore();
    }
    const texture=new T.CanvasTexture(paper);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    const geom=new T.BufferGeometry(), positions=new T.BufferAttribute(new Float32Array((strips+1)*6),3),uv=[],indices=[];
    positions.setUsage(T.DynamicDrawUsage);
    for(let i=0;i<=strips;i++){
      uv.push(i/strips,1,i/strips,0);
      if(i<strips){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
    }
    geom.setAttribute('position',positions);geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(indices);
    const surface=new T.Mesh(geom,new T.MeshLambertMaterial({map:texture,side:T.DoubleSide}));
    surface.name='forest-scroll';surface.frustumCulled=false;surface.castShadow=true;surface.receiveShadow=true;
    parent.add(surface);
    const wood=new T.MeshLambertMaterial({color:'#674937'}), caps=new T.MeshLambertMaterial({color:'#a9804f'});
    function spindle(){
      const group=new T.Group();
      for(const [radius,width,offset,material] of [[.112,depth+.34,0,wood],[.155,.14,-depth/2-.17,caps],[.155,.14,depth/2+.17,caps]]){
        const part=new T.Mesh(new T.CylinderGeometry(radius,radius,width,12),material);
        part.rotation.x=Math.PI/2;part.position.z=offset;part.castShadow=true;group.add(part);
      }
      parent.add(group);return group;
    }
    const fixed=spindle(), moving=spindle();
    fixed.position.set(left-.07,y+.09,z);
    function pose(progress){
      // Only the unreleased length curves around the spindle; paper UVs stay fixed.
      const edge=.16+4.16*progress, remaining=length-edge, radius=.14+.19*Math.sqrt(remaining/length);
      for(let i=0;i<=strips;i++){
        const s=i/strips*length, rolled=Math.max(0,s-edge);
        const r=radius-(radius-.12)*(rolled/remaining), a=rolled/((radius+r)*.5);
        const x=left+(rolled?edge+r*Math.sin(a):s), height=y+(rolled?radius-r*Math.cos(a):0);
        positions.setXYZ(i*2,x,height,z-depth/2);positions.setXYZ(i*2+1,x,height,z+depth/2);
      }
      positions.needsUpdate=true;geom.computeVertexNormals();geom.computeBoundingSphere();
      moving.position.set(left+edge,y+radius,z);moving.rotation.z=-edge/.28;
    }
    pose(0);
    return {surface,pose,projectChapter(camera,index){
      const offset=index*317/1024;
      return [[.02,.12],[.32,.12],[.32,.90],[.02,.90]].map(([u,v])=>{
        const p=parent.localToWorld(new T.Vector3(left+(u+offset)*length,y,z+(v-.5)*depth)).project(camera);
        return [(p.x+1)/2,(1-p.y)/2];
      });
    }};
  }
  if(forestBench){
    const [x,z]=forestSite;
    const node=platform({w:5.4,d:2.8,h:1.05,paper:H.paper,seed:722,
      facePts:postOutline(5.4,1.05),supportPts:postOutline(4.9,1.05).map(([a,b])=>[a,b-1.05]),
      print:{pxPerUnit:36},paints:{face:planks('#84644e'),support:planks('#765b44'),deck:planks('#b58e64',8)}});
    stops.forest.push(node);
    popup(null,null,{x,z,node,height:1.05,yaw:.06,level:true});
    benchScroll=makeBenchScroll(node.userData.deck);
    for(const [px,pz,k] of [[17.7,-18.3,.91],[20,-21,1.13],[24.2,-19,1.17],[25,-18,1.05]])prop(px,pz,'pine',k,Math.round(px)%2);
    prop(19.6,-12.6,'marker',.67,1);
  }
  if(H.flags.TEST){ cottage(18,-7,4.1,2.6,S.cream,S.green,.2); prop(11,-1,'pine',1); cliff(12,2,.83,-.2); }
  else{
    cottage(18,-7,4.1,2.6,S.cream,S.green,.23);
    cottage(22,-6,3.36,2.62,'#d9b07c',S.red,-.13);
    cottage(25,-12,4.1,3.0,'#d9c696','#526e73',.18);
    cottage(28,-9.2,3.2,2.0,'#bac0a0','#805448',.19);
    cottage(10,-14,3.1,2.0,'#c7ab7d','#657972',-.27);
    cottage(32,-14,3.88,2.52,'#e3caa0','#5b766c',.16);
    [[4,-8,1.1,.09],[2,-13,.86,.21],[8,-16,1.1,-.18],[15,-17,1.2,-.3],[22,forestBench?-23:-20,1.33,.14],[28,-18,1.26,-.13],[37,-13,1.12,.44],[34,5,.8,-.29],[28,9,1,-.15],[11,3,.74,-.3],[9,8,.64,-.08],[38,1,.7,.2]].forEach(v=>cliff(...v));
    pier(20,15.9,5.2,6.7,-.18);pier(30,11.7,4.25,4.1,.32);
    boat(16.2,17.1,.83,S.red,-.36);boat(25.7,16.2,.92,'#47737b',.24);boat(7,10,1.02,'#337783',-.22);
    boat(30,19.4,1.03,'#bc7745',-.38);boat(2.6,16.2,.78,'#904a42',-.28);
    for(const [x,z,s] of [[11.8,-10,1],[18,-12,1.06],[19,-14,.91],[forestBench?26:23,forestBench?-19:-17,1.15],[29,-14,1],[7,-16,.87],[31,-4,1.18],[13,1,.74],[17,3,.9],[27,3,.66],[33,-7,1.15],[14,-20,.88]])prop(x,z,'pine',s,Math.round(x)%2);
    for(const [x,z,k,s] of [[9,0,'marker',.88],[14,3,'fence',1],[16,3,'fence',.86],[25,6,'marker',1],[17.5,9,'barrel',.85],[18.7,8.7,'crate',.96],[23,10,'crate',.86],[26,9,'barrel',.94],[22,8,'fence',.68],[2.5,8.5,'buoy',1],[12.4,14,'buoy',.95],[22,18,'buoy',.85],[28.7,14.8,'buoy',.98],[5,1,'buoy',.64],[8,-3,'marker',.64],[24,-3,'fence',.83],[27,-4,'marker',.75]])prop(x,z,k,s,Math.round(x)%2);
    for(const [x,z] of [[7,-12],[9,-8],[5,-17],[7,-21],[12,-18],[14,-13],[18,-16],[23,-22],[27,-20],[36,-14],[37,-9],[29,-1],[34,2],[26,2],[28,6],[20,6],[16,6],[12,6],[10,4],[5,-5],[19,-3],[22,-1],[24,-5],[30,-12],[12,-2],[32,6]]){
      for(let j=0;j<3;j++)prop(x+(random()-.5)*2,z+(random()-.5)*1.5,['broom','grass','rock'][j],.43+random()*.59,Math.floor(random()*4));
    }
    gull(8,-8,3.0,.84);gull(6,-3,2.8,.58);gull(18,-13,4.9,.67);
  }
  if(hasRoom('pier'))cottage(23,8.3,4.25,2.65,'#bc9970','#526f6b',-.14,'pier');
  // The room uses the same printed stock and matte lighting as the keeper's cottage.
  const roomX=125;
  const rooms=new Map();
  function buildRoom(roomType){
    if(rooms.has(roomType))return rooms.get(roomType);
    const {PointLight,Group}=H.THREE;
    const room=new Group();room.position.x=roomX;H.scene.add(room);
    let seed=720;
    const flat=-Math.PI/2;
    function card(x,y,z,w,h,paint,{rx=0,ry=0,thickness=.055,pts=shape.rect(w,h)}={}){
      const panel=makeCard(pts,{paper:H.paper,seed:seed++,paint,thickness,pxPerUnit:w>=8?30:46,edgeWidth:.04});
      panel.position.set(x,y,z);panel.rotation.set(rx,ry,0);room.add(panel);
      return panel;
    }
    function floor(x,y,z,w,d,paint){return card(x,y,z+d/2,w,d,paint,{rx:flat,thickness:.025});}
    const wood='#ab815c',wall='#d1bd95';
    const stock=c=>P=>sheet(P,c);
    const boards=c=>P=>{
      sheet(P,c);const b=P.box;
      const count=Math.ceil(b.h/.7);
      for(const [tone,shift] of [-.12,.04,-.04,.09].entries())layer(P,shade(c,shift),g=>{
        g.beginPath();
        for(let i=tone;i<count;i+=4){const y=i*.7;g.roundRect(b.x0,y,b.w,Math.min(.687,b.h-y),.015);}
        g.fill();
      },.4);
      layer(P,shade(c,-.29),g=>{
        g.beginPath();
        for(let i=0;i<count;i++){
          const y=i*.7,h=Math.min(.62,b.h-y-.03);
          if(h>0)for(let x=b.x0+1.2+(i%3)*1.1;x<b.x1;x+=4.3)g.rect(x,y+.03,.035,h);
        }
        g.fill();
      },.2);
      P.marks('tick',{color:'#604935',alpha:.22,size:.13,angle:.08});
    };
    floor(0,-.025,.8,22,15,boards(wood));
    const plaster=c=>P=>{
      sheet(P,c); const b=P.box;
      for(const [y,h,ink] of [[0,.97,S.green],[.96,.11,'#8e9b7c'],[1.12,.037,shade(c,-.21)]])layer(P,ink,g=>rect(g,b.x0,y,b.w,h,0));
      for(const bright of [true,false])layer(P,shade(S.green,bright?.19:-.17),g=>{
        g.beginPath();
        for(let i=0;i<Math.ceil(b.w/.66);i++)if((i%3===0)===bright)g.rect(b.x0+i*.66,.08,.038,.81);
        g.fill();
      },.3);
      P.marks('tick',{color:'#8b7654',alpha:.18,size:.10,angle:.09});
    };
    const towerWall=P=>{
      sheet(P,S.cream);const b=P.box;
      layer(P,S.red,g=>{
        g.beginPath();for(const y of [.12,3.0,5.9])g.rect(b.x0,y,b.w,.82);g.fill();
      },.35);
      layer(P,'#aa927d',g=>{
        g.beginPath();for(let y=.95;y<b.h;y+=.55)g.rect(b.x0,y,b.w,.025);g.fill();
      },.2);
      P.marks('tick',{color:'#715643',alpha:.22,size:.09,angle:.04});
    };
    const towerRoom=roomType==='tower', dockRoom=roomType==='pier';
    card(0,0,-5.2,20,8,towerRoom?towerWall:dockRoom?planks('#ab845c',24):plaster(wall));
    card(-7.5,0,-.85,8.65,8,towerRoom?towerWall:plaster('#a9ad88'),{ry:Math.PI/2});
    card(7.5,0,-.85,8.65,8,towerRoom?towerWall:plaster('#b6a27c'),{ry:-Math.PI/2});
    if(towerRoom){
      for(const side of [-1,1])card(side*5.9,0,-4.28,3.7,8,towerWall,{ry:-side*Math.PI/6});
      for(let i=0;i<8;i++){
        const x=2.6+i*.41,y=.28+i*.34,z=-3.85-i*.12;
        floor(x,y,z,1.21,.64,planks('#957456',5));
        card(x,y-.24,z+.29,1.22,.24,stock('#6f523f'));
      }
    }
    if(dockRoom||roomType==='studio'||roomType==='forest')card(4.2,2.27,-4.96,2.3,1.51,P=>{
      sheet(P,S.path);layer(P,S.sea,g=>rect(g,-1.06,.10,2.12,1.30));
      layer(P,S.sand,g=>poly(g,[[-1.01,.22],[-.8,.82],[-.22,1.31],[.46,1.22],[.95,.67],[.60,.35],[-.33,.32]]));
      layer(P,S.ink,g=>{for(let i=0;i<5;i++)oval(g,-.48+i*.23,.72+.14*Math.sin(i),.035,.035);});
    });
    // A recessed, layered tide view, framed with scored mullions and folded rust curtains.
    const wx=towerRoom?-1.55:-4.9,wy=towerRoom?3.03:2.2,wz=-4.99;
    card(wx,wy-.14,wz-.08,3.28,2.5,stock('#73573f'));
    card(wx,wy,wz,3.02,2.22,P=>{
      sheet(P,S.sea);
      layer(P,'#a6bab1',g=>poly(g,[[-1.51,1.50],[-.78,1.82],[-.04,1.66],[.62,1.87],[1.51,1.64],[1.51,2.22],[-1.51,2.22]]));
      layer(P,S.shoal,g=>poly(g,[[-1.51,.18],[-1.51,.82],[-.81,.79],[-.40,.62],[.18,.53],[.79,.48],[1.51,.62],[1.51,0],[-1.51,0]]));
      layer(P,S.foam,g=>poly(g,[[-1.51,.14],[-1.51,.66],[-.82,.63],[-.39,.44],[.24,.35],[.78,.32],[1.51,.46],[1.51,0],[-1.51,0]]));
      layer(P,S.sand,g=>poly(g,[[-1.51,0],[-1.51,.53],[-.83,.50],[-.39,.32],[.26,.24],[.80,.19],[1.51,.32],[1.51,0]]));
      layer(P,S.foam,g=>{for(const [x,y,w] of [[-.97,1.12,.4],[.26,1.04,.40],[.78,.76,.35],[-.51,.85,.25]])rect(g,x,y,w,.035);},.2);
    });
    if(!towerRoom)card(wx+.75,wy+.3,wz+.08,.37,.9,P=>{
      sheet(P,S.cream);for(const y of [.15,.45,.74])layer(P,S.red,g=>rect(g,-.19,y,.38,.13,0));
      layer(P,S.lamp,g=>rect(g,-.10,.75,.2,.12));
    },{pts:[[-.20,0],[.20,0],[.135,.73],[.18,.76],[.18,.85],[0,.98],[-.18,.85],[-.18,.76],[-.135,.73]]});
    card(wx,wy-.02,wz+.14,.105,2.26,stock(S.cream));
    card(wx,wy+1.08,wz+.15,3.08,.10,stock(S.cream));
    floor(wx,wy-.09,wz+.07,3.45,.52,planks(wood,6));
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const x=wx+side*(1.27+i*.19);
      card(x,wy-.055+i*.05,wz+.19+(i%2)*.075,.28,2.45,
        P=>{sheet(P,shade(S.red,.14-i*.07));layer(P,'#d09978',g=>rect(g,-.11,.20,.045,1.99),.38);},
        {ry:side*(i%2?.28:-.19),pts:[[-.14,0],[.15,.055],[.10,1.02],[.15,2.45],[-.14,2.45],[-.095,1.10]]});
    }
    // A folded writing table: doubled legs, printed apron, layered book covers and paper correspondence.
    const dx=4.4,dz=-3.3;
    floor(dx,1.29,dz,2.95,1.46,boards(wood));
    card(dx,1.02,dz+.68,2.85,.25,planks('#916c4e',11));
    for(const x of [dx-1.24,dx+1.24])for(const z of [dz-.58,dz+.57]){
      card(x,0,z,.23,1.23,planks('#8b664d',3));
      card(x,0,z,.23,1.23,planks('#876047',3),{ry:Math.PI/2});
    }
    floor(dx+.24,1.34,dz+.13,.9,.60,P=>{
      sheet(P,S.cream);layer(P,'#a48360',g=>{for(const y of [.15,.25,.35])rect(g,-.31,y,.54,.024);});
      layer(P,S.red,g=>rect(g,.22,.40,.15,.11));
    });
    for(const [i,c] of [S.green,S.red,S.path].entries()){
      floor(dx-.87+i*.07,1.35+i*.073,dz-.23,.66-i*.043,.53,stock(c));
      card(dx-.87+i*.07,1.30+i*.073,dz+.02,.62-i*.043,.067,stock(i===0?S.green:S.cream));
    }
    card(dx+.94,1.35,dz-.24,.72,.83,P=>{
      sheet(P,S.gold);layer(P,S.lamp,g=>poly(g,[[-.27,.1],[.27,.1],[.16,.39],[-.16,.39]]));
      layer(P,S.green,g=>rect(g,-.035,.025,.07,.64));
    },{pts:[[-.22,0],[.22,0],[.22,.07],[.045,.09],[.045,.45],[.36,.45],[.22,.83],[-.22,.83],[-.36,.45],[-.045,.45],[-.045,.09],[-.22,.07]]});
    floor(0,.01,2.2,8.4,3.7,P=>{
      sheet(P,S.green);const b=P.box;
      for(const [y,c,h] of [[.12,S.path,.08],[.25,S.shoal,.045],[3.44,S.path,.08],[3.33,S.shoal,.045]])layer(P,c,g=>rect(g,b.x0+.12,y,b.w-.24,h));
      layer(P,shade(S.green,.25),g=>{for(let i=-3;i<=3;i++)poly(g,[[i+.5,.58],[i+.79,.79],[i+.5,1],[i+.21,.79]]);},.31);
    });
    const warm=new PointLight('#ffd8a1',24,16,2);warm.position.set(dx,2.75,dz+.10);room.add(warm);
    const windowFill=new PointLight('#e5eecb',76,23,2);windowFill.position.set(wx,4.9,-.1);room.add(windowFill);
    rooms.set(roomType,room);
    return room;
  }
  const {Vector3,MathUtils:{clamp}}=H.THREE;
  const landmarks={tower:[13,8,-5,13,4,-5,39,-13],pier:[20,1.7,13,20,1.1,13,37,-7],shore:[5,2,-8,5,1,-8,37,8]};
  if(boxMode){
    landmarks.town=[22,3.8,-7,23,2.4,-8,35,8];
    if(forestBench){
      landmarks.forest=[21,1.05,-16.5,21,1.25,-16.5,23,7];
      landmarks.bench=[21,1.6,-16.5,21,1.25,-16.5,17,7];
      scrollChapters.forEach((chapter,index)=>{
        const x=19.55+index*1.41;
        landmarks[`bench-paper-${chapter}`]=[x,1.1,-17.9,x,1.1,-17.9,10,4];
      });
    }
    landmarks.post=[postSite[0],2.55,postSite[1]+.18,postSite[0],1.6,postSite[1],30,-12];
  }
  const overview=H.target.clone(), aim=overview.clone(), focus=new Vector3(13,3,-5), point=new Vector3();
  const radians=Math.PI/180;
  let opened=!boxMode,active=true,destination='',orbit=0,tilt=0,yaw=H.view.yaw,pitch=H.view.pitch,distance=H.camera.position.distanceTo(H.target);
  const initialDistance=distance;
  let awaitingReveal=boxMode, revealTime=-1;
  let night=0,nightGoal=Number(boxMode&&location.hash==='#night'),placed=false,markerTime=0;
  const harbourNight={key:'#c9dcf9',ki:1.05,fill:'#91b6ee',fi:.67,sky:'#668bbb',skyG:'#324961',si:.78,leak:'#3b517b',lamp:8,post:{exposure:.84,saturation:.96,tint:[.89,.99,1.14]}};
  H.lamp(13,9.9,-2.75,.88,13);
  H.lamp(18,2.2,-4.25,.32,9);
  H.lamp(20,1.55,13.8,.24,8);
  H.onStep((_,dt)=>{
    if(night===nightGoal)return;
    night=reduce||awaitingReveal?nightGoal:night+(nightGoal-night)*(1-Math.exp(-3.7*dt));
    if(Math.abs(night-nightGoal)<.002)night=nightGoal;
    H.mixMood('day',harbourNight,night);
    // The point lights follow the paper structures when they fold.
    for(const lamp of H.lampLights)lamp.intensity*=opened?1:0;
  });
  let projectionBlend=0, coastProgress=0, closeup=false, roomInside=false, doorTime=null, doorReported=false;
  const entrances={
    town:[18,1,-6.94,18,1.05,-6.8,6.9,12],
    forest:[21,1,-16.44,21,1.05,-16.44,7.2,6],
    tower:[12.63,1,-2.98,12.63,1.05,-2.98,7.4,-10],
    pier:[23,1,8.36,23,1.05,8.36,7.1,-8],
  };
  if(roomStop)landmarks.archive=entrances[roomStop];
  let roomDoor, doorStop;
  H.setCameraController((t,dt,{camera,target,frame,shadowAt,fitShadow,lights,setFocus})=>{
    const narrow=frame.aspect<.93;
    if(roomInside){
      camera.fov=narrow?52:38;camera.updateProjectionMatrix();
      target.set(roomX,1.8,-2);camera.position.set(roomX+(narrow?.8:1.75),4.4,7.6);
      camera.lookAt(target);camera.updateMatrixWorld();
      if(shadowAt.distanceToSquared(target)>3){shadowAt.copy(target);fitShadow(lights,target);}
      setFocus(roomX,1.65,-3);
      return;
    }
    const approaching=doorTime!==null;
    const holdOverview=boxMode&&(awaitingReveal||(!reduce&&t-revealTime<.68));
    const selected=(!holdOverview&&(approaching?entrances[doorStop]:landmarks[destination]))||(boxMode&&narrow?[13,8,-5,11,4.6,-5,46,-9]:null);
    const k=reduce||(boxMode&&t===0)?1:1-Math.exp(-4.5*dt);
    if(boxMode){
      // Match the two folded WebP cameras and CSS object-fit: cover exactly at handoff.
      const aspect=narrow?390/510:1100/520;
      const referenceTangent=Math.tan(14*radians)/(narrow?aspect:1);
      const openingTangent=referenceTangent*Math.min(1,aspect/frame.aspect);
      if(holdOverview)projectionBlend=0;
      else projectionBlend+=(1-projectionBlend)*k;
      const fov=2*Math.atan(openingTangent+(Math.tan(frame.fovY*radians/2)-openingTangent)*projectionBlend)/radians;
      if(Math.abs(camera.fov-fov)>.0001){camera.fov=fov;camera.updateProjectionMatrix();}
    }
    const turn=selected?selected[7]:H.view.yaw;
    const drift=reduce?0:Math.sin(t*.61)*.65;
    const atPaper=destination.startsWith('bench-paper-')&&!holdOverview;
    const atBench=destination==='bench'&&!holdOverview;
    const tx=selected?selected[3]-(narrow||approaching?0:atPaper?1.55:atBench?2.4:4.4):holdOverview?0:overview.x;
    const ty=selected?selected[4]-(narrow&&atBench?.55:0):holdOverview?1:overview.y;
    const tz=selected?selected[5]-(narrow&&!approaching&&!atBench?1.8:0):holdOverview?-1:overview.z;
    const scale=selected?selected[6]*(narrow?1.19:1)*(!reduce&&!holdOverview&&closeup ? .84 : 1):initialDistance;
    const walk=holdOverview||reduce||approaching?0:coastProgress;
    aim.lerp(point.set(tx+walk*(narrow?3:7),ty,tz+walk*(narrow?5:8)),k);target.copy(aim);
    yaw+=(turn+orbit+drift+walk*6-yaw)*k;
    pitch+=((approaching?18:H.view.pitch)+tilt-pitch)*k;
    distance+=(scale-distance)*k;
    const a=yaw*radians,b=pitch*radians;
    camera.position.set(aim.x+Math.sin(a)*Math.cos(b)*distance,aim.y+Math.sin(b)*distance,aim.z+Math.cos(a)*Math.cos(b)*distance);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    if(shadowAt.distanceToSquared(aim)>3){shadowAt.copy(aim);fitShadow(lights,aim);}
    focus.lerp(point.set(selected?selected[3]:13,selected?selected[4]:3,selected?selected[5]:-5),k);
    setFocus(focus.x,focus.y,focus.z);
    if(atPaper&&paperShot&&benchReady&&(reduce||t-paperShot.start>=.67)){
      parent.postMessage({type:'foldcape:bench-paper',token:paperShot.token,corners:benchScroll.projectChapter(camera,paperShot.index)},'*');
      paperShot=null;
    }
    if(!placed||t<markerTime||t-markerTime>=1/24||reduce){
      markerTime=t;placed=true;
      const markers=Object.fromEntries(Object.entries(landmarks).map(([id,[x,y,z]])=>{
        point.set(x,boxMode&&id==='tower'?9.6:y,z).project(camera);
        return [id,[(point.x+1)/2,(1-point.y)/2]];
      }));
      parent.postMessage({type:'foldcape:markers',markers},'*');
    }
  });
  const moving=!reduce;
  H.onStep(t=>{
    if(benchScroll){
      const p=reduce?1:clamp((t-benchStart-(benchOpen?.35:0))/(benchOpen?.8:.52),0,1);
      const progress=benchFrom+(Number(benchOpen)-benchFrom)*p*p*(3-2*p);
      if(progress!==benchProgress){benchProgress=progress;benchScroll.pose(progress);}
      if(benchOpen&&p===1&&!benchReady){
        benchReady=true;
        if(homeRooms)parent.postMessage({type:'foldcape:bench-ready'},'*');
      }
    }
    if(roomDoor&&doorTime!==null){
      const p=clamp((t-doorTime-.42)/.46,0,1);
      roomDoor.rotation.y=-1.8*p*p*(3-2*p);
      if(!doorReported&&t-doorTime>=1.02){doorReported=true;parent.postMessage({type:'foldcape:archive-door-open',id:doorStop},'*');}
    }
    for(const {p,x,z,base,phase,gull} of floating){const f=Math.min(1,Math.max(0,p.p));
      const time=moving?t:0;
      p.group.position.set(x+(gull?Math.sin(time*.42+phase)*1.8*f:0),gull?base*f+.024:base+Math.sin(time*1.7+phase)*.09*f,z+(gull?Math.sin(time*.35+phase)*.38*f:0));
      if(gull) p.group.rotation.z=Math.sin(time*1.4+phase)*.12*f;
    }
  });
  H.start();
  const api=window.__papercraft;
  const setOpen=open=>{
    opened=open;
    H.setOpen(open);
    if(reduce){api.step(3);return;}
    if(active)api.resume();
  };
  if(reduce&&!boxMode)setOpen(true);
  const show=()=>parent.postMessage({type:'foldcape:ready'},'*');
  addEventListener('message',({source,data})=>{
    if(source!==parent||!data)return;
    if(data.type==='foldcape:reveal'&&awaitingReveal){
      awaitingReveal=false;
      revealTime=api.time;
      H.mixMood('day',harbourNight,night);
      setOpen(true);
    }
    if(data.type==='foldcape:set-open'&&typeof data.open==='boolean'){
      if(!data.open){destination='';orbit=0;tilt=0;}
      setOpen(data.open);
      H.mixMood('day',harbourNight,night);
      if(!opened)for(const lamp of H.lampLights)lamp.intensity=0;
      if(reduce)api.step(0);
    }
    const requested=homeRooms?data.id:roomStop;
    if(homeRooms&&benchScroll&&data.type==='foldcape:bench-detail'&&Number.isInteger(data.token)&&scrollChapters.includes(data.chapter)){
      if(!benchOpen){benchOpen=true;benchStart=api.time;benchFrom=benchProgress;benchReady=false;}
      destination=`bench-paper-${data.chapter}`;
      orbit=0;tilt=0;closeup=false;
      paperShot={token:data.token,start:api.time,index:scrollChapters.indexOf(data.chapter)};
      if(reduce&&!awaitingReveal)api.step(0);
      return;
    }
    if(forestBench && (data.type==='foldcape:bench' || (requested==='forest' && data.type==='foldcape:archive-room'))){
      const open=data.type==='foldcape:bench'?data.open:data.inside;
      if(open!==benchOpen){
        benchOpen=open;benchStart=api.time;benchFrom=benchProgress;benchReady=false;
      }else if(open&&benchReady&&homeRooms)parent.postMessage({type:'foldcape:bench-ready'},'*');
      paperShot=null;
      if(open)destination='bench';
      else if(destination==='bench'||destination.startsWith('bench-paper-'))destination=homeRooms?'':'forest';
      if(reduce&&!awaitingReveal)api.step(0);
      if(!homeRooms)parent.postMessage({type:'foldcape:archive-view',inside:open,id:'forest'},'*');
      return;
    }
    if(roomStop==='forest'&&data.type==='foldcape:archive-door'){
      destination='forest';
      parent.postMessage({type:'foldcape:archive-door-open',id:'forest'},'*');
      return;
    }
    if(Object.hasOwn(roomDoors,requested)&&data.type==='foldcape:archive-door'&&!awaitingReveal){
      if(roomDoor)roomDoor.rotation.y=0;
      doorStop=requested;roomDoor=roomDoors[requested];
      destination='archive';doorTime=api.time;doorReported=false;closeup=false;
    }
    if(Object.hasOwn(roomDoors,requested)&&data.type==='foldcape:archive-room'&&typeof data.inside==='boolean'){
      roomInside=data.inside;destination=roomInside?'archive':homeRooms?'':roomStop;doorTime=null;doorReported=false;
      if(roomDoor)roomDoor.rotation.y=0;
      const variant=homeRooms?(requested==='town'?'archive':requested):roomType;
      if(roomInside)buildRoom(variant);
      for(const [key,room] of rooms)room.visible=roomInside&&key===variant;
      if(!awaitingReveal){
        // The indoor camera and furniture are static. Keep the rendered frame while tools run.
        api.step(0);
        if(active&&!reduce&&!roomInside)api.resume();
      }
      parent.postMessage({type:'foldcape:archive-view',inside:roomInside,id:requested},'*');
    }
    if(data.type==='foldcape:focus'&&typeof data.id==='string'&&(data.id===''||Object.hasOwn(landmarks,data.id))){
      destination=data.id;closeup=boxMode&&data.closeup===true;orbit=0;tilt=0;
      if(destination&&!opened&&!awaitingReveal)setOpen(true);
      if(reduce&&!awaitingReveal)api.step(0);
    }
    if(boxMode&&data.type==='foldcape:coast-progress'&&Number.isFinite(data.progress))coastProgress=clamp(data.progress,0,1);
    if(data.type==='foldcape:orbit'&&Number.isFinite(data.dx)&&Number.isFinite(data.dy)){
      orbit=clamp(orbit-data.dx*.20,-24,24);tilt=clamp(tilt+data.dy*.13,-7,7);
      if(reduce)api.step(0);
    }
    if(data.type==='foldcape:night'&&typeof data.night==='boolean'){
      nightGoal=Number(data.night);
      if(roomInside&&!awaitingReveal){
        night=nightGoal;
        H.mixMood('day',harbourNight,night);
        api.step(0);
      }else if(reduce&&!awaitingReveal)api.step(0);
    }
    if(data.type==='foldcape:visibility'&&typeof data.visible==='boolean'){
      active=data.visible;
      if(awaitingReveal)return;
      if(reduce||roomInside){if(active)api.step(0);}
      else if(active)api.resume();
      else api.step(0);
    }
  });
  addEventListener('resize',()=>{
    if(roomInside&&!awaitingReveal)api.step(0);
  });
  const canvas=H.renderer.domElement;
  if(boxMode){
    const ray=new H.THREE.Raycaster(), pointer=new H.THREE.Vector2();
    const roots=Object.values(stops).flat(), tags=new Map(Object.entries(stops).flatMap(([id,nodes])=>nodes.map(node=>[node,id])));
    function hitStop(x,y){
      pointer.set(x*2-1,1-y*2);
      ray.setFromCamera(pointer,H.camera);
      const hit=ray.intersectObjects(roots,true)[0];
      if(benchReady&&hit?.object===benchScroll?.surface&&hit.uv){
        const index=Math.floor((hit.uv.x*1024-7)/317);
        if(scrollChapters[index])return `forest-${scrollChapters[index]}`;
      }
      for(let node=hit?.object;node;node=node.parent){
        if(tags.has(node))return tags.get(node);
      }
    }
    const pick=(x,y)=>{
      const id=hitStop(x,y);
      if(id)parent.postMessage({type:'foldcape:stop-click',id:!benchOpen&&id.startsWith('forest-')?'forest':id},'*');
    };
    const canvasPoint=event=>{
      const rect=canvas.getBoundingClientRect();
      return [(event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height];
    };
    canvas.addEventListener('pointermove',event=>{
      if(event.pointerType==='mouse')canvas.style.cursor=hitStop(...canvasPoint(event))?'pointer':'';
    });
    canvas.addEventListener('click',event=>pick(...canvasPoint(event)));
    addEventListener('message',({source,data})=>{
      if(source===parent&&opened&&data?.type==='foldcape:coast-pick'&&
        Number.isFinite(data.x)&&Number.isFinite(data.y)&&data.x>=0&&data.x<=1&&data.y>=0&&data.y<=1)pick(data.x,data.y);
    });
  }
  canvas.addEventListener('webglcontextlost',()=>parent.postMessage({type:'foldcape:error'},'*'));
  window.foldcape={H,api,setOpen,get opened(){return opened;},get destination(){return destination;},get orbit(){return orbit;},get nightGoal(){return nightGoal;}};
  if(boxMode){
    api.step(0);
    show();
  }else if(reduce)show();else requestAnimationFrame(()=>requestAnimationFrame(show));
}
try{start();}catch(error){console.error(error);parent.postMessage({type:'foldcape:error'},'*');}
