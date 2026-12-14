(() => {
  "use strict";
  const { defaults, solve } = window.InclinePhysics;
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const clamp = (v, low, high) => Math.max(low, Math.min(v, high));
  const fmt = (x, digits = 2) => x == null ? "—" : String(Number(x.toFixed(digits))).replace("-","−");
  const press = (el, state) => el.setAttribute("aria-pressed", String(state));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const inputs = ["angle","friction","mass"].map(k => $(k+"-input"));
  const legend = ["Weight","Normal","Friction"];
  const colors = ["#105fcc", "#007868", "#bd4815", "#455771", "#8053a5"];
  const position = $("position-input");
  const ramp = $("ramp");
  const release = $("release");
  const charts = ["force","energy","speed"].map(k => $(k+"-chart"));
  const xPad = {left:41, right:13};
  const rowButtons = () => all("#matrix-rows [data-pick]");
  let model, axis=0, thermal=false, mode="velocity", focusForce=-1, s=4;
  let frame=0, geometry, running=false, paused=false, plots=[], ticks=[];
  const maxTime = 8;
  const makeLine=(x,y,u,v,c,stroke=1,dash="") =>
    '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+c+'" stroke-width="'+stroke+'"'+(dash?' stroke-dasharray="'+dash+'"':"")+' />';
  const dot=(x,y,r,c,edge="",b=1)=>
    '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+(edge||"none")+'" stroke-width="'+b+'" />';
  const label=(x,y,msg,align="middle",size=12,c="#425e79")=>
    '<text x="'+x+'" y="'+y+'" dominant-baseline="central" text-anchor="'+align+'" fill="'+c+'" font-size="'+size+'">'+msg+'</text>';
  const size = el => {
    const {width:w,height:h}=el.getBoundingClientRect();
    el.setAttribute("viewBox","0 0 "+w+" "+h);
    return [w,h];
  };

  // A single scale for all three forces, independent of the block's position.
  // In SVG coordinates e_x = (c,d), e_y = (d,-c); the screen's y axis points down.
  function drawPlane(){
    const [w,h]=size(ramp);
    if(w<1 || h<1)return;
    const {cosine:c,sine:d,angle,F,mass,gravity}=model;
    const projected=$("project-weight").checked;
    const scale=clamp(Math.min(h/184,w/202),.68,1.95);
    const halfWidth=16*scale, center=11*scale;
    const factor=Math.min(113,h*.234,w*.263), perN=factor/(mass*gravity);
    const small=w<335 || h<208, tiny=h<140;
    const stroke=tiny?2.5:small?3.1:4;
    const labelY=Math.max(h<150?13:17,halfWidth*d+9);
    const finalOffset=Math.max(24,center*d+16);
    const leftPad=Math.max(22,6+halfWidth*c+.85*factor*c*c);
    const rightPad=Math.max(finalOffset+13,5+halfWidth*c+2*center*d,6+center*d+factor*c*d);
    const topMargin=6+Math.max(halfWidth*d+2*center*c,center*c+factor*c*c,halfWidth*d+.85*factor*d*c);
    const bottomMargin=Math.max(labelY+9,6+factor-center*c);
    const length=Math.max(1,Math.min((w-leftPad-rightPad)/c, (h-topMargin-bottomMargin)/d));
    const side=(w-length*c)/2;
    const x=clamp(side+Math.min(12,side*.18),leftPad,w-length*c-rightPad);
    const y=(h-length*d+topMargin-bottomMargin)/2;
    const end=x+length*c, base=y+length*d;
    geometry={x,y,c,d,length,center,w,h,halfWidth};

    const ink="#1b3852", purple="#7142a7", rust="#c13b0e";
    const arrowColors=[colors[0],colors[1],rust];
    const parts=F.map(([fx,fy])=>[(fx*c+fy*d)*perN,(fx*d-fy*c)*perN]);
    // Resolve weight into two signed vectors. Their vector sum is exactly (0,mg).
    const projections=[[F[0][0]*c*perN,F[0][0]*d*perN],[F[0][1]*d*perN,-F[0][1]*c*perN]];
    const marker=(id,color,size,open=false)=>
      '<marker id="'+id+'" viewBox="0 0 10 10" overflow="visible" refX="10" refY="5" markerUnits="userSpaceOnUse" markerWidth="'+size+'" markerHeight="'+size+'" orient="auto">'+
      (open?'<path d="M1 1L9 5L1 9" fill="none" stroke="'+color+'" stroke-width="2"/>':
        '<path d="M0 0L10 5L0 10L2 5Z" fill="'+color+'"/>' )+'</marker>';
    let g='<defs>'+marker('axis-tip',ink,tiny?5:7);
    const heads=parts.map(([dx,dy])=>Math.min(stroke*3.35,Math.max(3,Math.hypot(dx,dy)*.73)));
    heads.forEach((size,i)=>{g+=marker('tip'+i,arrowColors[i],size)});
    projections.forEach(([dx,dy],i)=>{
      g+=marker('component'+i,purple,Math.min(stroke*2.5,Math.hypot(dx,dy)*.83),true);
    });
    g+='</defs><path d="M'+x+' '+y+' V'+base+' H'+end+' Z" fill="#d7e8fc" fill-opacity=".88"/>';
    g+=makeLine(x-17,base,end+17,base,"#839cb3",1.3)+makeLine(x,y,x,base,"#839cb3",1.3);
    g+=makeLine(x,y,end,base,"#233f5a",3);
    const thetaRadius=Math.min(29,length*c*.52);
    g+='<path d="M'+(end-thetaRadius)+' '+base+' A'+thetaRadius+' '+thetaRadius+' 0 0 1 '+(end-thetaRadius*c)+' '+(base-thetaRadius*d)+'" fill="none" stroke="#5986ac" stroke-width="1.3"/>';
    if(angle>20 && length*c>100)g+=label(end-42,base-9,"α","middle",15);
    if(x>69 && base-y>64){
      g+=makeLine(x-15,y,x-15,base,"#7292af")+makeLine(x-19,y,x-11,y,"#7292af")+makeLine(x-19,base,x-11,base,"#7292af");
      g+=label(x-21,(y+base)/2,fmt(model.length*d)+" m","end");
    }
    model.rows.forEach(({s},i)=>{
      const px=x+length*c*s/model.length, py=y+length*d*s/model.length;
      g+=dot(px,py,4,"#fff","#233f5a",1.8);
      const spacing=length*c/4;
      if(i===0 || i===4 || spacing>=29 || (i===2 && spacing>=15)){
        const offset=i===4?finalOffset:i===0&&spacing<15?-12:0;
        g+=label(px+offset,base+labelY,s+" m","middle",h<150?11:12);
        if(i>0&&i<4)g+=makeLine(px,py+6,px,base+5,"#88a4c0",1,"2 4");
      }
    });

    // Keep the axes parallel to the basis used by the matrix. An inset avoids
    // drawing the y axis on top of the normal force at the block.
    const arm=clamp(Math.min(w*.093,h*.147),15,45), reach=arm+(tiny?8:11);
    const ox=w-10-reach*Math.max(c,d), oy=12+c*reach;
    g+='<g class="basis" transform="translate('+ox+' '+oy+')">';
    for(const [axis,u,v] of [["x",c,d],["y",d,-c]]){
      g+='<line x1="0" y1="0" x2="'+u*arm+'" y2="'+v*arm+'" stroke="'+ink+'" stroke-width="1.9" marker-end="url(#axis-tip)"/>';
      g+='<text class="axis-text diagram-text" data-axis="'+axis+'" x="'+u*reach+'" y="'+v*reach+'" fill="'+ink+'" text-anchor="middle" dominant-baseline="central">'+axis+'</text>';
    }
    g+=dot(0,0,2.5,ink)+'</g>';

    // Weight and normal pass through the center. Friction acts at the uphill
    // end of the contact face, so even short arrows remain visible.
    const tails=[[0,0],[0,0],[-halfWidth*c-center*d,-halfWidth*d+center*c]];
    const lines=[],annotations=[];
    let block='<g transform="rotate('+angle+') scale('+scale+')"><rect x="-16" y="-11" width="32" height="22" rx="2" fill="#ffd343" stroke="#182f49" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M-12 -7H12" stroke="#fff1bd" stroke-width="2"/></g>';
    if(projected){
      block+='<g class="components" fill="none" stroke="'+purple+'">';
      projections.forEach(([dx,dy],i)=>{
        const axis=i?"y":"x",v=F[0][i];
        block+=makeLine(dx,dy,0,factor,purple,1.5,"2 3");
        block+='<line x1="0" y1="0" x2="'+dx+'" y2="'+dy+'" stroke-width="'+(small?1.9:2.5)+'" stroke-dasharray="5 3" marker-end="url(#component'+i+')" data-component="'+axis+'"/>';
        lines.push([0,0,dx,dy]);
        const text=tiny?(i?"mgᵧ":"mgₓ"):small?fmt(v)+" N":(i?"mgᵧ = ":"mgₓ = +")+fmt(v)+" N";
        annotations.push({type:"component-label",id:axis,text,dx,dy,color:purple,side:i?-1:1});
      });
      block+='</g>';
    }
    parts.forEach(([u,v],i)=>{
      if(Math.hypot(u,v)<.001)return;
      const [tx,ty]=tails[i],dx=tx+u,dy=ty+v,color=arrowColors[i];
      const thickness=stroke+(i===2?.7:0)+(focusForce===i?1:0);
      block+='<g opacity="'+(focusForce<0||focusForce===i?1:.56)+'">';
      const run=Math.hypot(u,v);
      const shaft=Math.max(.01,run-heads[i]*.48);
      block+=makeLine(tx,ty,dx,dy,"#fff",thickness+2);
      block+='<line class="vector" data-vector="'+i+'" x1="'+tx+'" y1="'+ty+'" x2="'+dx+'" y2="'+dy+'" stroke="'+color+'" stroke-width="'+thickness+'" stroke-dasharray="'+shaft+' '+run+'" marker-end="url(#tip'+i+')"/></g>';
      lines.push([tx,ty,dx,dy]);
      const name=small?["mg","N","f"][i]:legend[i];
      const text=tiny?name:name+(small?" = ":" ")+fmt(Math.hypot(...F[i]))+" N";
      annotations.unshift({type:"force-label",id:i,text,dx,dy,color,side:i===1?1:-1});
    });
    block+=dot(0,0,small?2.8:3.8,"#0c233d");
    const labels=annotations.map(a=>'<text data-'+a.type+'="'+a.id+'" class="diagram-text" text-anchor="middle" dominant-baseline="central" fill="'+a.color+'" font-size="'+(tiny?10:small?11:a.type==="force-label"?13:12)+'">'+a.text+'</text>').join("");
    ramp.innerHTML=g+'<g id="moving-block">'+block+'</g><g class="leaders"></g><g class="annotations">'+labels+'</g>';
    const measured=el=>{const b=el.getBBox();return {x:b.x,y:b.y,w:b.width,h:b.height}};
    geometry.fixed=[...ramp.querySelectorAll(":scope > text")].map(measured);
    geometry.fixed.push({x:ox-4,y:1,w:w-ox+4,h:oy+reach*d+10});
    geometry.lines=lines;
    geometry.labels=annotations.map((a,i)=>{
      const el=ramp.querySelector(".annotations").children[i];
      return {...a,...measured(el),el};
    });
    const newtons=F.map(row=>fmt(Math.hypot(...row)));
    ramp.setAttribute("aria-label","Ramp at "+fmt(angle)+" degrees. Positive x runs downhill and positive y points away from the ramp. Weight "+newtons[0]+" N down, normal "+newtons[1]+" N outward, friction "+newtons[2]+" N uphill."+
      (projected?" Weight components along x and y are "+fmt(F[0][0])+" N and "+fmt(F[0][1])+" N.":""));
  }

  function positionBlock(){
    const {x,y,c,d,length,center}=geometry;
    const offset=length*s/model.length;
    const cx=x+offset*c+center*d, cy=y+offset*d-center*c;
    $("moving-block").setAttribute("transform","translate("+cx+" "+cy+")");
    placeLabels(cx,cy);
  }

  // Each label prefers the nearest free spot by its arrowhead. Cache the
  // measurements across frames; only the positions change while sliding.
  function placeLabels(cx,cy){
    const {w,h,fixed,labels,halfWidth,center,c,d,lines,x:x0,y:y0,length}=geometry;
    const rx=halfWidth*c+center*d, ry=halfWidth*d+center*c;
    const occupied=[...fixed,{x:cx-rx,y:cy-ry,w:2*rx,h:2*ry}];
    let leaders="";
    for(const a of labels){
      const tx=cx+a.dx,ty=cy+a.dy, sx=a.side;
      const opts=[[sx,0],[sx,-1],[sx,1],[0,-1],[0,1],[-sx,0],[-sx,-1],[-sx,1]];
      let best=Infinity,bx=0,by=0;
      for(const margin of [7,20,36,55,80,110]){
        for(let n=0;n<opts.length;n++){
          const [u,v]=opts[n];
          const x=clamp(tx+u*(margin+a.w/2)-a.w/2,3,w-a.w-3);
          const y=clamp(ty+v*(margin+a.h/2)-a.h/2,3,h-a.h-3);
          const gap=Math.hypot(tx-clamp(tx,x,x+a.w),ty-clamp(ty,y,y+a.h));
          let score=gap+n*1.2+margin*.07+(gap<4?120:0);
          if(score>=best)continue;
          for(const b of occupied){
            const dw=Math.min(b.x+b.w,x+a.w)-Math.max(b.x,x);
            const dh=Math.min(b.y+b.h,y+a.h)-Math.max(b.y,y);
            if(dw>-3&&dh>-3)score+=1000+(dw+3)*(dh+3);
          }
          if(score>=best)continue;
          const uMid=x+a.w/2-x0, vMid=y+a.h/2-y0, t=uMid*c+vMid*d;
          if(t>=-5 && t<=length+5 && Math.abs(uMid*d-vMid*c)<(a.w*d+a.h*c)/2+3)score+=24;
          for(const [x0,y0,x1,y1] of lines){
            for(let i=1;i<=6;i++){
              const px=cx+x0+(x1-x0)*i/6,py=cy+y0+(y1-y0)*i/6;
              if(px>x-3&&px<x+a.w+3&&py>y-3&&py<y+a.h+3){score+=170;break}
            }
          }
          if(score<best){best=score;bx=x;by=y}
        }
        if(best<margin+6)break;
      }
      occupied.push({x:bx,y:by,w:a.w,h:a.h});
      a.el.setAttribute("x",bx-a.x);
      a.el.setAttribute("y",by-a.y);
      const lx=clamp(tx,bx,bx+a.w),ly=clamp(ty,by,by+a.h);
      if(Math.hypot(tx-lx,ty-ly)>14)leaders+=makeLine(tx,ty,lx,ly,a.color,1.2,"2 2");
    }
    ramp.querySelector(".leaders").innerHTML=leaders;
  }
  function matrix(rows, highlight=false){
    return '<span class="mx" data-columns="'+rows[0].length+'" style="--cols:'+rows[0].length+'">'+
      rows.map((row,i)=>row.map(v=>'<span'+(highlight?' data-line="'+i+'"':'')+'>'+fmt(v,3)+'</span>').join("")).join("")+'</span>';
  }
  function buildMatrix(){
    const forces=mode==="forces", work=mode==="work", energy=mode==="energy";
    const {F,a,C,rows}=model;
    all("[data-mode]").forEach(b=>press(b,b.dataset.mode===mode));
    all("[data-force]").forEach(b=>press(b,+b.dataset.force===focusForce));
    let title, labels, product, shape;
    if(forces){
      title="Force matrix in newtons";labels=["Force","x ∥ (N)","y ⊥ (N)"];
      product=matrix([[1,1,1]])+" × "+matrix(F,true)+" = "+matrix([a[0].map(v=>v*model.mass)])+" N";
      shape="F · 3 × 2";
    }else if(work){
      title="Work done by each force in joules"; labels=["s (m)","Gravity","Normal","Friction","Net (J)"];
      product=matrix(rows.map(r=>[r.s]),true)+" × "+matrix([F.map(v=>v[0])])+" = W";
      shape="W · 5 × 3";
    }else if(energy){
      title="Potential energy, work done by friction and kinetic energy"; labels=["s (m)","U (J)","W<sub>f</sub> (J)","K (J)"];
      product=matrix(model.D,true)+" × "+matrix(C)+" = E";
      shape="E · 5 × 3";
    }else{
      title="Time and both components of velocity"; labels=["s (m)","t (s)","v∥ (m/s)","v⊥ (m/s)"];
      product=matrix(model.t,true)+" × "+matrix(a)+" = V";
      shape="V · 5 × 2";
    }
    $("matrix-view").setAttribute("aria-label",title);
    $("shape").textContent=shape;
    $("matrix-product").innerHTML=product;
    $("matrix-product").setAttribute("aria-label",{
      forces:"Sum the rows of F to get the net force in newtons",
      work:"Distances times the row of downhill components give the work matrix",
      energy:"D times C gives the energy matrix E",
      velocity:"Travel times times the acceleration row give the velocity matrix V"
    }[mode]);
    const workLabels=["","g","N","f"];
    $("matrix-head").innerHTML="<tr>"+labels.map((l,i)=>{
      const content=work && workLabels[i] ?
        '<span class="work-name">'+l+'</span><abbr class="work-symbol" title="'+l+'">W<sub>'+workLabels[i]+'</sub></abbr>':l;
      return '<th scope="col">'+content+'</th>';
    }).join("")+"</tr>";
    const tableRows=forces?F:rows.map(r=>work?
      (r.K==null?[null,null,null,null]:[F[0][0]*r.s,0,r.W,r.K]):
      energy?[r.U,r.W,r.K]:[r.t,...r.velocity]);
    const cells=list=>list.map(n=>"<td>"+fmt(n,3)+"</td>").join("");
    $("matrix-rows").innerHTML=tableRows.map((r,i)=>{
      const enabled=forces||model.canSlide||i===0;
      const value=forces?legend[i]:rows[i].s;
      const title=forces?"Highlight "+value:"Inspect "+value+" m";
      return '<tr class="'+(enabled?'selectable':'')+'"><td><button type="button" data-pick="'+i+'" aria-label="'+title+'"'+(enabled?"":" disabled")+'>'+value+'</button></td>'+cells(r)+'</tr>';
    }).join("")+(forces?'<tr class="total"><td>Net force</td>'+cells(a[0].map(v=>v*model.mass))+'</tr>':"");
    ticks=rowButtons();
  }

  function highlight(r){
    const i=mode==="forces"?focusForce:Math.round(s*(model.samples-1)/model.length);
    all("[data-line]").forEach(cell=>cell.classList.toggle("active",Number(cell.dataset.line)===i));
    ticks.forEach((button,j)=>{
      button.closest("tr").classList.toggle("active",i===j);
      button.setAttribute("aria-current",String(i===j));
    });
    let msg;
    if(mode==="forces"){
      msg=focusForce>=0?["Gravity acts vertically downward.","The normal force cancels the outward-axis component of gravity.","Kinetic friction opposes sliding."][focusForce]:"Each row is one force. Add the rows and divide by mass.";
      msg+=' <b>Downhill acceleration '+fmt(model.a[0][0],3)+' m/s².</b>';
    }else if(mode==="velocity"){
      msg='At '+fmt(s)+' m, scale the acceleration row by '+fmt(r.t,3)+' s. <b>Velocity ['+fmt(r.speed,3)+', 0] m/s.</b>';
    }else if(mode==="energy"){
      msg='['+fmt(model.length)+', '+fmt(s)+'] @ C ≈ <b>['+fmt(r.U)+', '+fmt(r.W)+', '+fmt(r.K)+'] J.</b> &nbsp; Balance <b>'+fmt(model.initialPotential)+' J.</b>';
    }else{
      msg='Work at '+fmt(s)+' m is the distance times each downhill component. <b>Net work '+fmt(r.K)+' J.</b>';
    }
    if(!model.canSlide)msg="No slide from rest. Raise the angle or reduce friction. Forces shown assume downhill motion.";
    $("matrix-inspector").innerHTML=msg;
  }
  // Paths are drawn once per model. Only markers and readouts move during a run.
  function graph(kind, traces, unit, grid){
    const svg=$(kind+"-chart"), key=$(kind+"-key"), [w,h]=size(svg);
    const left=xPad.left,right=w-xPad.right,top=h<140?9:14,bottom=h-(h<140?20:26);
    const xs=s=>left+(right-left)*s/model.length;
    const vals=traces.flatMap(tr=>grid.map(tr.read)).filter(Number.isFinite);
    const low=Math.min(...vals,0),high=Math.max(...vals,low===0&&Math.max(...vals)===0?1:0);
    const spread=(high-low)||1;
    const magnitude=10**Math.floor(Math.log10(spread/4));
    const step=[1,1.5,2,2.5,3,4,5,6,8,10].map(v=>v*magnitude).find(v=>v>=spread/4);
    const minimum=Math.floor(low/step)*step,maximum=Math.ceil(high/step)*step;
    const ys=value=>bottom-(bottom-top)*(value-minimum)/(maximum-minimum);
    const digits=Math.max(0,Math.min(5,Math.ceil(-Math.log10(step))+1));
    let plot="";
    const yCount=Math.round((maximum-minimum)/step);
    for(let j=0;j<=yCount;j++){
      const v=minimum+j*step,y=ys(v);
      plot+=makeLine(left,y,right,y,Math.abs(v)<1e-9?"#92a9be":"#e2ebf2");
      if(j===0 || j===yCount || (bottom-top)/yCount>=13 || (j%2===0 && j<yCount-1 && (bottom-top)/yCount>=7)){
        plot+=label(left-6,y,fmt(v,digits),"end",11);
      }
    }
    for(let j=0;j<=4;j++){
      const v=j*model.length/4;
      plot+=label(xs(v),bottom+(h<140?12:15),j===4?v+" m":v,"middle",h<110?11:12);
    }
    traces.forEach(tr=>{
      const pts=grid.map(r=>[r.s,tr.read(r)]).filter(p=>p[1]!=null);
      const path=pts.map(([s,y],i)=>(i?"L":"M")+xs(s).toFixed(2)+" "+ys(y).toFixed(2)).join(" ");
      plot+='<path d="'+path+'" fill="none" stroke="'+tr.color+'" stroke-width="'+(tr.dash?2:2.4)+'" stroke-linejoin="round" stroke-dasharray="'+(tr.dash||"none")+'"/>';
    });
    if(kind==="speed"&&model.canSlide)model.rows.forEach(r=>plot+=dot(xs(r.s),ys(r.speed),3.6,"white",colors[0],1.8));
    if(!model.canSlide&&kind!=="force")plot+=label((left+right)/2,(top+bottom)/2,w<205?"No slide":"No downhill run","middle",12);
    svg.innerHTML=plot+'<g class="cursor"></g>';
    key.innerHTML=traces.map(tr=>'<span><i class="swatch" style="--swatch:'+tr.color+'"></i>'+tr.title+' <b></b></span>').join("");
    const cursor=svg.querySelector(".cursor"),values=[...key.querySelectorAll("b")];
    return function tick(r){
      const x=xs(r.s);
      let live=makeLine(x,top,x,bottom,"#a16505",1.4,"4 3");
      const alt=[];
      traces.forEach((tr,i)=>{
        const v=tr.read(r);
        values[i].textContent=fmt(v);
        if(v!=null)live+=dot(x,ys(v),i===0?4.8:3.6,tr.color,"white",1);
        alt.push(tr.title+" "+fmt(v)+" "+unit);
      });
      cursor.innerHTML=live;
      svg.setAttribute("aria-label",kind+" at "+fmt(r.s)+" m. "+alt.join(", "));
    };
  }
  function drawPlots(){
    const {F,a,mass}=model;
    const series=(title,i,read,dash)=>({title,color:colors[i],read,dash});
    const grid=Array.from({length:121},(_,j)=>model.at(model.length*(j/120)**2));
    const forces=legend.map((l,i)=>series(l,i,()=>F[i][axis]));
    forces.push(series("Net",3,()=>a[0][axis]*mass,"5 5"));
    const amounts=[series("Potential",0,r=>r.U),series("Kinetic",1,r=>r.K),
      series(thermal?"Thermal":"Friction",2,r=>r.W==null?null:thermal?-r.W:r.W),
      series("Balance",3,r=>r.K==null?null:r.U-r.W+r.K,"6 4")];
    const speeds=[series("Newton",0,r=>r.speed),series("Energy",4,r=>r.speedEnergy,"7 5")];
    plots=[graph("force",forces,"N",grid),graph("energy",amounts,"J",grid),graph("speed",speeds,"m/s",grid)];
    $("speed-panel").querySelector(".graph-note").textContent=model.canSlide?
      "Both methods agree at all five points.":"Only the starting point is reached.";
    press($("force-along"),axis===0);press($("force-across"),axis===1);
    press($("energy-work"),!thermal);press($("energy-heat"),thermal);
  }

  function update(){
    const r=model.at(s);
    position.value=s;
    position.setAttribute("aria-valuetext",fmt(s)+" meters");
    $("position-value").textContent=fmt(s)+" m";
    $("distance-title").textContent=!model.canSlide?"No slide":running && model.rows.at(-1).t>maxTime?"Fast play":"Distance s";
    $("time-reading").textContent=fmt(r.t,3)+" s";
    $("newton-reading").textContent=fmt(r.speed,3)+" m/s";
    $("energy-reading").textContent=fmt(r.speedEnergy,3)+" m/s";
    $("max-speed").textContent=fmt(model.maxSpeed,3)+" m/s";
    positionBlock();highlight(r);
    plots.forEach(tick=>tick(r));
  }
  function stop(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;running=false;paused=false;
    $("distance-title").textContent="Distance s";
    release.textContent="Release block";
  }
  function pause(){
    stop();paused=true;release.textContent="Resume";
    $("ramp-status").textContent="Paused at the selected distance.";
  }
  function select(distance){
    stop();
    s=model.canSlide?clamp(distance,0,model.length):0;
    $("ramp-status").textContent=model.canSlide?
      "Drag the block or select a row to compare results.":
      "No slide from rest. Raise the angle or reduce friction.";
    update();
  }
  function refresh(){
    stop();
    const [deg,friction,mass]=inputs.map(input=>Number(input.value));
    model=solve({angle:deg===36.87?defaults.angle:deg,friction,mass});
    $("angle-value").textContent=fmt(model.angle)+"°";
    $("friction-value").textContent=friction.toFixed(2);
    $("mass-value").textContent=fmt(mass)+" kg";
    position.disabled=release.disabled=!model.canSlide;
    drawPlane();buildMatrix();drawPlots();select(s);
  }
  function releaseBlock(){
    if(!model.canSlide)return;
    if(running){pause();return;}
    const start=paused?Math.sqrt(s/model.length):0;
    const full=model.rows.at(-1).t;
    const duration=1000*Math.min(full,maxTime);
    let t0;
    running=true;paused=false;release.textContent="Pause";
    $("ramp-status").textContent=full>maxTime?
      "Faster playback. Travel time shows physical time.":"Sliding from rest. The nearest sample is highlighted.";
    function animate(now){
      if(!running)return;
      if(t0===undefined)t0=now-start*duration;
      const f=reduced.matches?1:Math.min(1,(now-t0)/duration);
      s=model.length*f*f;
      update();
      if(f<1)frame=requestAnimationFrame(animate);
      else {
        stop();
        $("ramp-status").textContent="At the bottom. The maximum speed is "+fmt(model.maxSpeed,3)+" m/s.";
      }
    }
    frame=requestAnimationFrame(animate);
  }
  function changeMode(next,force=-1){
    mode=next;focusForce=force;
    drawPlane();buildMatrix();update();
  }
  $("project-weight").addEventListener("change",()=>{drawPlane();positionBlock()});
  for(const input of inputs)input.addEventListener("input",refresh);
  position.addEventListener("input",()=>select(Number(position.value)));
  release.addEventListener("click",releaseBlock);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&running)pause()});
  $("frictionless").addEventListener("click",()=>{inputs[1].value=0;refresh()});
  $("reset-incline").addEventListener("click",()=>{
    [36.87,defaults.friction,defaults.mass].forEach((v,i)=>inputs[i].value=v);
    $("project-weight").checked=true;
    s=4;mode="velocity";focusForce=-1;axis=0;thermal=false;refresh();
  });
  all("[data-mode]").forEach(b=>b.addEventListener("click",()=>changeMode(b.dataset.mode)));
  all("[data-force]").forEach(b=>b.addEventListener("click",()=>{
    changeMode("forces",focusForce===+b.dataset.force?-1:+b.dataset.force);
  }));
  $("matrix-rows").addEventListener("click",ev=>{
    const b=ev.target.closest("tr")?.querySelector("[data-pick]");
    if(!b||b.disabled)return;
    const i=+b.dataset.pick;
    if(mode==="forces"){
      focusForce=focusForce===i?-1:i;
      all("[data-force]").forEach(btn=>press(btn,+btn.dataset.force===focusForce));
      drawPlane();update();
    }else select(model.rows[i].s);
  });
  ["force-along","force-across","energy-work","energy-heat"].forEach((id,i)=>{
    $(id).addEventListener("click",()=>{
      if(i<2)axis=i;
      else thermal=i===3;
      drawPlots();update();
    });
  });

  // The slider is the keyboard alternative to dragging on a drawing.
  for(const el of [ramp,...charts]){
    const move=event=>{
      if(!model.canSlide)return;
      const rect=el.getBoundingClientRect(),px=event.clientX-rect.left,py=event.clientY-rect.top;
      const {x,y,c,d,length}=geometry;
      const ratio=el===ramp?((px-x)*c+(py-y)*d)/length:(px-xPad.left)/(rect.width-xPad.left-xPad.right);
      const raw=clamp(ratio,0,1)*model.length;
      const nearest=Math.round(raw/2)*2;
      select(Math.abs(raw-nearest)<.13?nearest:Math.round(raw*100)/100);
    };
    el.addEventListener("pointerdown",event=>{
      if(event.button!==0)return;
      el.setPointerCapture(event.pointerId);
      move(event);
    });
    el.addEventListener("pointermove",event=>{if(el.hasPointerCapture(event.pointerId))move(event)});
  }
  const observer=new ResizeObserver(()=>{drawPlane();drawPlots();update()});
  refresh();
  [ramp,...charts].forEach(el=>observer.observe(el));

  // Local file URLs have different clipboard permissions between browsers.
  all("[data-copy]").forEach(b=>b.addEventListener("click",async()=>{
    const source=b.closest("figure").querySelector("code");
    let success=false;
    try {await navigator.clipboard.writeText(source.textContent);success=true;}
    catch{
      const range=document.createRange(),sel=window.getSelection();
      range.selectNodeContents(source);sel.removeAllRanges();sel.addRange(range);
      try{success=document.execCommand("copy")}catch{}
      if(success)sel.removeAllRanges();
    }
    b.textContent=success?"Copied":"Select & copy";
    setTimeout(()=>b.textContent="Copy code",2000);
  }));
  const navLinks=all(".chapter-nav a");
  const chapters=navLinks.map(link=>document.querySelector(link.hash));
  const progress=document.querySelector(".progress");
  const lab=$("experiment"), nav=document.querySelector(".chapter-nav");
  let labInView=false, lastWidth=innerWidth, lastHeight=innerHeight;
  let active=-1;
  function readProgress(){
    // A width change reflows the entire article above the lab. Remember
    // alignment from the last ordinary scroll, before that reflow.
    if(innerWidth===lastWidth && innerHeight===lastHeight){
      const gap=lab.getBoundingClientRect().top-nav.getBoundingClientRect().bottom;
      labInView=gap>=-2 && gap<=18;
    }
    const height=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
    progress.style.transform="scaleX("+clamp(scrollY/height,0,1)+")";
    let index=-1;
    chapters.forEach((section,i)=>{if(section.getBoundingClientRect().top<135)index=i});
    if(scrollY>height-12)index=chapters.length-1;
    if(active!==index){
      active=index;
      navLinks.forEach((link,i)=>{
        link.classList.toggle("current",i===index);
        if(i===index)link.setAttribute("aria-current","location");
        else link.removeAttribute("aria-current");
      });
      if(index>=0){
        const link=navLinks[index],parent=link.parentElement;
        const rect=link.getBoundingClientRect();
        if(rect.left<4||rect.right>innerWidth-4)parent.scrollLeft+=rect.left-24;
      }
    }
  }
  function fitMath(){
    const eqs=all(".reader .eq");
    for(const e of eqs){e.style.removeProperty("font-size");e.classList.remove("wrap-eq");e.classList.add("measuring")}
    const sizes=eqs.map(e=>({px:parseFloat(getComputedStyle(e).fontSize),ratio:e.clientWidth/Math.max(1,e.scrollWidth)}));
    eqs.forEach((e,i)=>{
      e.classList.remove("measuring");
      const {px,ratio}=sizes[i];
      if(ratio>=1)return;
      const size=px*ratio*.954;
      if(size<15)e.classList.add("wrap-eq");
      e.style.fontSize=Math.max(size,15)+"px";
    });
  }
  function resizeArticle(){
    fitMath();
    if(labInView)lab.scrollIntoView({block:"start",behavior:"instant"});
    lastWidth=innerWidth;
    lastHeight=innerHeight;
    readProgress();
  }
  window.addEventListener("resize",resizeArticle);
  window.addEventListener("scroll",readProgress,{passive:true});
  resizeArticle();
})();
