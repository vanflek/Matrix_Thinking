(() => {
  'use strict';
  const {initial, rows, cols, measure, validate}=window.PickLab;
  const $ = id=>document.getElementById(id);
  const letters='ABCDEFG';
  let vertices=initial.slice(), selected=2, reveal=false, drag=null, cursor=null;
  let state, fileUrl;
  const history=[];
  const same=(p,q)=>p[0]===q[0] && p[1]===q[1];
  const coord=n=>40*n+20;
  const pt=(x,y)=>'('+x+', '+y+')';
  const weights=['0','½','1'];
  const types=['outside','border','inner'];
  const controls=[...document.querySelectorAll('[data-move]')];

  const handles=initial.map((v,i)=>{
    const btn=document.createElement('button');
    btn.className='grab';
    btn.textContent=letters[i];
    $('handles').append(btn);
    $('corner').add(new Option(letters[i],i));
    btn.addEventListener('pointerdown',e=>{
      if (drag || !e.isPrimary || e.button!==0) return;
      choose(i);
      drag={i,id:e.pointerId,start:vertices};
      btn.setPointerCapture(e.pointerId);
    });
    btn.addEventListener('pointermove',e=>{
      if (!drag || drag.id!==e.pointerId) return;
      const pos=$('grid').getBoundingClientRect();
      const x=Math.floor((e.clientX-pos.left)/pos.width*cols);
      const y=Math.floor((e.clientY-pos.top)/pos.height*rows);
      move(i,x,y,false);
    });
    const finish=e=>{
      if (!drag || drag.id!==e.pointerId) return;
      if (!same(drag.start[i],vertices[i])) remember(drag.start);
      drag=null;
      $('undo').disabled=!history.length;
    };
    btn.onpointerup=btn.onlostpointercapture=btn.onpointercancel=finish;
    btn.onclick=()=>choose(i);
    btn.onkeydown=e=>{
      const direction={ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]}[e.key];
      if (direction) {e.preventDefault(); choose(i); shift(...direction);}
    };
    return btn;
  });
  function choose(i) {
    selected=i;
    $('corner').value=String(i);
    handles.forEach((b,j)=>b.classList.toggle('selected',i===j));
  }
  function remember(previous) {
    history.push(previous);
    if (history.length>120) history.shift();
  }
  function note(t,cls='') {
    $('note').textContent=t;
    $('note').className=cls;
  }
  function move(i,x,y,log=true) {
    if(x<0||x>=cols||y<0||y>=rows) {
      note('Keep every vertex on the grid.','warning');
      return;
    }
    const next=vertices.slice();
    next[i]=[x,y];
    const problem=validate(next);
    if(problem){note(problem+' Try another point.','warning'); return;}
    if(same(vertices[i],next[i])) {explain();return;}
    if(log) remember(vertices);
    vertices=next;
    $('result').textContent='';
    render();
  }
  function shift(dx,dy){
    const [x,y]=vertices[selected];
    move(selected,x+dx,y+dy);
  }
  function highlight(i) {
    if(cursor!==null) cells[cursor].classList.remove('highlight');
    cursor=i;
    if(i===null) {
      $('match').textContent='Point to a cell to find its dot.';
      $('marker').setAttribute('visibility','hidden');
      return;
    }
    const x=i%cols, y=Math.floor(i/cols);
    cells[i].classList.add('highlight');
    $('match').textContent='W['+y+', '+x+'] = '+state.W[y][x]+'  ·  (x, y) = '+pt(x,y);
    $('marker').setAttribute('cx',coord(x));
    $('marker').setAttribute('cy',coord(y));
    $('marker').setAttribute('visibility','visible');
  }
  const cells=Array.from({length:rows*cols},(_,i)=>{
    const btn=document.createElement('button');
    btn.onpointerenter=btn.onfocus=btn.onclick=()=>highlight(i);
    btn.onpointerleave=btn.onblur=()=>highlight(null);
    $('weights').append(btn);
    return btn;
  });

  function explain() {
    if(!reveal) {
      note('Choose a letter and use the arrows, or drag it. Keep the sides from crossing.');
      return;
    }
    const extras=state.boundary-vertices.length;
    const original=vertices.every((v,i)=>same(v,initial[i]));
    if(original) note('Halfway from E to F is (5, 7). Its weight is ½ in W[7, 5]. That’s the eighth point.','discovery');
    else note(extras ? 'The purple rings mark '+extras+' extra boundary '+(extras===1?'point.':'points.') :
      'Only the seven vertices lie on the boundary. Try making an edge longer.','discovery');
  }
  function render() {
    state=measure(vertices);
    const {W,inside,boundary,total,area,check}=state;
    let svg='';
    for(let x=0;x<cols;x++) svg+='<path d="M'+coord(x)+' 20v360" stroke="#cbdae2" />';
    for(let y=0;y<rows;y++) svg+='<path d="M20 '+coord(y)+'h320" stroke="#cbdae2" />';
    const points=vertices.map(([x,y])=>coord(x)+','+coord(y)).join(' ');
    svg+='<polygon points="'+points+'" fill="#c3f2e3" fill-opacity=".74" stroke="#006b61" stroke-width="3.3" stroke-linejoin="round"/>';
    for(let y=0;y<rows;y++) for(let x=0;x<cols;x++){
      const i=y*cols+x, w=W[y][x], v=vertices.findIndex(q=>same(q,[x,y]));
      const extra=w===0.5 && v===-1;
      if(v<0) svg+='<circle cx="'+coord(x)+'" cy="'+coord(y)+'" r="'+(extra?9:w?6.6:2.7)+'" fill="'+(extra?'#ffc43f':w?'#006b61':'#a3bac7')+'" stroke="'+(extra?'#563e08':w?'white':'none')+'" stroke-width="1.5"/>';
      if(extra && reveal) svg+='<circle cx="'+coord(x)+'" cy="'+coord(y)+'" r="15" fill="none" stroke="#7733bf" stroke-width="3.4" stroke-dasharray="5 3"/>';
      const b=cells[i];
      b.className=types[2*w]+(extra && reveal?' found':'');
      b.textContent=weights[2*w];
      b.setAttribute('aria-label','Row '+y+', column '+x+', weight '+w+(v<0?'':', vertex '+letters[v]));
    }
    $('plot').innerHTML=svg+'<circle id="marker" r="19" fill="none" stroke="#0c56be" stroke-width="3" visibility="hidden"/>';
    handles.forEach((b,i)=>{
      const [x,y]=vertices[i];
      b.style.left=((x+.5)*100/cols)+'%';
      b.style.top=((y+.5)*100/rows)+'%';
      b.setAttribute('aria-label','Vertex '+letters[i]+' at '+pt(x,y)+'. Move with arrow keys.');
      $('corner').options[i].text=letters[i]+' '+pt(x,y);
    });
    choose(selected);
    $('undo').disabled=!history.length;
    $('reveal').textContent=reveal?'Hide rings':boundary===8?'Find the extra point':'Check the boundary';
    $('reveal').setAttribute('aria-pressed',String(reveal));
    $('inside').textContent=inside;
    $('boundary').textContent=boundary;
    $('sum').textContent=total;
    $('calc').textContent=inside+' + '+boundary+'/2 − 1';
    $('area').textContent=area;
    $('area-check').textContent=check;
    $('agree').textContent=check===area?'The shoelace formula agrees.':'Check the drawing.';
    highlight(cursor);
    explain();
    const src=codeFor(vertices);
    $('source').textContent=src;
    if(fileUrl) URL.revokeObjectURL(fileUrl);
    fileUrl=URL.createObjectURL(new Blob([src],{type:'text/plain;charset=utf-8'}));
    $('download').href=fileUrl;
    $('download').download='pick_current.py';
    $('copy-note').textContent='';
  }
  $('corner').onchange=()=>choose(Number($('corner').value));
  controls.forEach(b=>b.onclick=()=>shift(...b.dataset.move.split(',').map(Number)));
  $('layout').onclick=()=>{
    const stacked=$('lab').classList.toggle('stacked');
    $('layout').textContent=stacked?'Side by side':'Stack grids';
    $('layout').setAttribute('aria-pressed',String(stacked));
  };
  $('reveal').onclick=()=>{reveal=!reveal;render();};
  $('undo').onclick=()=>{
    if(history.length) {
      vertices=history.pop();
      $('result').textContent='';
      render();
    }
  };
  $('reset').onclick=()=>{
    vertices=initial.slice();
    history.length=0;
    selected=2;
    reveal=false;
    $('result').textContent='';
    render();
  };
  $('experiment').onclick=()=>{
    remember(vertices);
    vertices=initial.slice();
    vertices[2]=[1,6];
    selected=2;
    reveal=true;
    render();
    $('result').textContent='C moved from (1, 5) to (1, 6). Compare 19 + 10/2 − 1 with 20 + 8/2 − 1. Undo to restore your drawing.';
    $('lab').scrollIntoView({block:'start'});
  };
  $('copy').onclick=async()=>{
    try {
      await navigator.clipboard.writeText($('source').textContent);
      $('copy-note').textContent='Copied the code for this polygon.';
    } catch {
      const range=document.createRange();
      range.selectNodeContents($('source'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      $('copy-note').textContent='Code selected. Use the Copy command or download the file.';
    }
  };
  function codeFor(points) {
    const vertices='vertices = np.array([\n    '+points.map(v=>'['+v.join(', ')+']').join(', ')+'\n])';
    return "import numpy as np\n\n\ndef weight_matrix(vertices, shape=(10, 9)):\n    \"\"\"Simple polygon with integer vertices (x, y) in the grid, no holes.\"\"\"\n    # One screen coordinate per grid point. The top row is y = 0.\n    y, x = np.indices(shape)\n    boundary = np.zeros(shape, dtype=bool)\n    inside = np.zeros(shape, dtype=bool)\n\n    # Loop over edges. Each operation acts on the entire grid.\n    for (ax, ay), (bx, by) in zip(vertices, np.roll(vertices, -1, axis=0)):\n        cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax)\n        within_x = (min(ax, bx) <= x) & (x <= max(ax, bx))\n        within_y = (min(ay, by) <= y) & (y <= max(ay, by))\n        boundary |= (cross == 0) & within_x & within_y\n\n        # A ray pointing right crosses this edge. Include only one endpoint.\n        spans_y = (ay > y) != (by > y)\n        inside ^= spans_y & (cross * (by - ay) > 0)\n\n    inside &= ~boundary\n    W = inside.astype(float) + 0.5 * boundary\n    return W\n\n\n"+vertices+'\n'+"W = weight_matrix(vertices)\narea = W.sum() - 1\nprint(W)\nprint(\"Inside:\", np.count_nonzero(W == 1))\nprint(\"Boundary:\", np.count_nonzero(W == 0.5))\nprint(\"Area:\", area)\n\n# Check the result independently using the shoelace formula.\nx, y = vertices.T\ncheck = abs(x @ np.roll(y, -1) - y @ np.roll(x, -1)) / 2\nassert area == check\n";
  }
  render();
})();
