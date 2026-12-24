(() => {
  "use strict";
  const {names, rows, cols, puzzles, placements, variants, count, masks, solve} = window.BeaverLab;
  const el = id => document.getElementById(id);
  const indices = Array.from({length: rows * cols}, (_, i) => i);
  const has = (mask, i) => Boolean(mask & (1 << i));
  const coord = i => 'row ' + (1 + Math.floor(i / cols)) + ', column ' + (1 + i % cols);
  const land = {A:'#a3d86e', B:'#85ca92', C:'#b8e078', D:'#85d797', E:'#94c96b', F:'#c3dd7b', G:'#77c7a3'};
  const symbols = `<defs>
    <g id="face" stroke="#502f29" stroke-width="3">
      <circle cx="-27" cy="-23" r="11" fill="#874835"/><circle cx="27" cy="-23" r="11" fill="#874835"/>
      <path d="M-36 2Q-34-34 0-34Q34-34 36 2C43 45-43 45-36 2" fill="#bc653e"/>
      <path d="M-10 15h20v16q-10 5-20 0Z" fill="#fffef3"/><path d="M0 20v13" stroke-width="2"/>
      <g fill="#ffcf91" stroke="none"><ellipse cx="-10" cy="10" rx="16" ry="12"/><ellipse cx="10" cy="10" rx="16" ry="12"/></g>
      <g fill="#291e20" stroke="none"><circle cx="-15" cy="-7" r="4.5"/><circle cx="15" cy="-7" r="4.5"/><ellipse cy="4" rx="8" ry="5"/></g>
      <path d="M-31 6l-10-3m10 9-10 2M31 6l10-3m-10 9 10 2" stroke-width="2"/>
    </g>
    <g id="profile" stroke="#49271f" stroke-width="3" stroke-linejoin="round">
      <path d="M34 0C34-32 11-37-9-32Q-26-29-31-12Q-48-8-39 10Q-34 23-14 23C-4 40 33 34 34 0Z" fill="#b96235"/>
      <circle cx="13" cy="-24" r="10" fill="#90482d"/><circle cx="13" cy="-24" r="5" fill="#ffad74" stroke="none"/>
      <path d="M-36 11h16v17h-13Z" fill="white"/><path d="M-28 14v13" stroke-width="1.8"/>
      <ellipse cx="-23" cy="5" rx="18" ry="11" fill="#ffd193" stroke="none"/>
      <ellipse cx="-37" cy="-4" rx="7" ry="5" fill="#291e20"/>
      <circle cx="-14" cy="-12" r="5" fill="#291e20"/><circle cx="-15" cy="-14" r="2" fill="white" stroke="none"/>
      <path d="M-30 9q5 6 12 0" fill="none"/>
    </g>
    <g id="tail" stroke="#47271e" stroke-width="4" stroke-linejoin="round">
      <path d="M24-12Q59-20 92-27C145-33 145 33 92 27Q59 20 24 12Z" fill="#995135"/>
      <path d="M55-13l30 32m-6-36 31 34m-8-34 15 17M55 13l30-32m-6 36 31-34m-8 34L117 0" fill="none" stroke="#603020" stroke-width="3"/>
    </g></defs>`;
  const at = (x,y,body) => '<g transform="translate(' + (100*x+50) + ' ' + (100*y+50) + ')">' + body + '</g>';
  const rect = (x,y,w,h,fill,r=12) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>';
  const dot = '<circle r="44" fill="none" stroke="#ffcf35" stroke-width="8"/>';
  const water = '<path d="M-24 0q6 6 12 0t12 0 12 0 12 0M-12 10q6 6 12 0t12 0" stroke="#84c9cf" stroke-width="4" fill="none" stroke-linecap="round"/>';
  let target, board, chosen, turns, hint, free;
  const arrows = {'0':'→ right','90':'↓ down','180':'← left','-90':'↑ up'};

  function direction(cells, head) {
    const tail = cells.find(q => q.role === 'T' && Math.abs(q.x-head.x)+Math.abs(q.y-head.y) === 1);
    return Math.atan2(tail.y-head.y,tail.x-head.x)*180/Math.PI;
  }
  function sideView(angle) {
    return '<use href="#profile" transform="'+(Math.abs(angle)===180?'scale(-1 1)':'rotate('+angle+')')+'"/>';
  }
  function tile(cells, name, mini, highlight) {
    const color = land[name];
    let base = '', tails = '', heads = '';
    for (const {x,y,role} of cells) {
      base += rect(x*100+3,y*100+3,94,94,color);
      if (cells.some(q => q.x === x+1 && q.y === y)) base += rect(x*100+75,y*100+3,50,94,color,0);
      if (cells.some(q => q.x === x && q.y === y+1)) base += rect(x*100+3,y*100+75,94,50,color,0);
      if (role !== 'H') continue;
      const angle = direction(cells,{x,y});
      tails += at(x,y,'<use href="#tail" transform="rotate('+angle+') scale('+(name==='A'?'.76': '1')+')"/>');
      const marked = highlight && y*cells.cols+x === highlight.index;
      heads += at(x,y,'<circle r="37" fill="'+(mini?'white':'#d5f7fb')+'" stroke="#246362" stroke-width="4"/>' +
        (mini?'':sideView(angle)) + (marked ? dot : ''));
    }
    return base + tails + heads;
  }

  function picture(name, marked) {
    const {shape,anchor,offsets} = variants[name][turns[name]];
    const cells = offsets.map(p => ({x:p.dx+anchor.x,y:p.dy+anchor.y,role:p.role}));
    cells.cols = shape[0].length;
    return '<svg aria-hidden="true" viewBox="0 0 '+(cells.cols*100)+' '+(shape.length*100)+'">'+
      tile(cells,name,true,marked ? {index:anchor.y*cells.cols+anchor.x}:null)+'</svg>';
  }

  // Use the same drawings for the instructions, loose piece and assembled pond.
  function lesson() {
    const strip = [{x:0,y:0,role:'H'},{x:1,y:0,role:'T'}];
    strip.cols = 2;
    const example = body => '<svg viewBox="0 0 200 100">'+body+'</svg>';
    el('before').innerHTML = example(rect(2,2,196,96,'#bce8ec')+
      at(0,0,'<use href="#face"/>')+at(1,0,water));
    el('loose').innerHTML = example(tile(strip,'C',true,{index:0}));
    el('after').innerHTML = example(tile(strip,'C',false,null));
  }

  function pondPicture(target, board, candidate = null) {
    let drawing = '';
    for (const i of indices) {
      drawing += at(i%cols,Math.floor(i/cols),rect(-48,-48,96,96,'#bce8ec',10)+(has(target,i)?'<use href="#face"/>':water));
    }
    for (const p of candidate ? [...board, candidate] : board) {
      const cells = p.cells.map(c => ({x:c.index%cols,y:Math.floor(c.index/cols),role:c.role}));
      drawing += tile(cells,p.name,false,null);
      if (p === candidate) {
        drawing += cells.map(c=>at(c.x,c.y,'<rect x="-46" y="-46" width="92" height="92" rx="11" fill="none" stroke="#0958c6" stroke-dasharray="13 5" stroke-width="6"/>')).join('');
      }
      drawing += at(p.cell%cols,Math.floor(p.cell/cols),'<circle cx="-32" cy="-32" r="14" fill="#16394b"/><text x="-32" y="-25" fill="white" font-size="20" font-weight="bold" text-anchor="middle">'+p.name+'</text>');
    }
    return drawing;
  }

  function paint() {
    el('drawing').innerHTML = '<svg viewBox="0 0 400 500">'+symbols+pondPicture(target,board)+'<g id="ghost"></g></svg>';
  }

  function preview(i) {
    const focus = hint ? hint.cell : i !== null && has(free,i) ? i : null;
    const move = focus !== null ? placements[chosen][turns[chosen]][focus] : null;
    const cells = move ? move.cells.map(c => ({x:c.index%cols,y:Math.floor(c.index/cols),role:c.role})) : [];
    el('ghost').innerHTML = move ? tile(cells,chosen,false,null) : '';
    indices.forEach(j => {
      targets[j].classList.toggle('preview',!!move && has(move.footprint,j));
      targets[j].classList.toggle('suggest',!!hint && hint.cell===j);
      bits[j].classList.toggle('cross', focus === j);
    });
  }

  const filters = [...el('filters').querySelectorAll('button')];
  function showStage(step) {
    const result = chosen ? masks(chosen,turns[chosen],target,board) : {inside:0,matching:0,free:0};
    filters.forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.step === step));
      btn.querySelector('strong').textContent = count(result[btn.dataset.step]);
    });
    bits.forEach((btn,i) => {
      const included = has(result[step],i);
      btn.textContent = included?'1':'0';
      btn.classList.toggle('pending',included && !has(free,i));
      btn.setAttribute('aria-label',btn.textContent+', '+(has(free,i)?'place '+chosen:'unavailable')+' at '+coord(i));
    });
    el('legend').innerHTML = step === 'free' ? '<b>1</b> Legal move &nbsp; <span>0</span> Ruled out' :
      '<b>1</b> Legal &nbsp; <b class="pending">1</b> Passes this step only &nbsp; <span>0</span> Out';
  }
  filters.forEach(btn => btn.onclick = () => showStage(btn.dataset.step));

  function draw(message='') {
    const done = board.length === names.length;
    const used = new Set(board.map(p => p.name));
    const result = done ? {inside:0,matching:0,free:0} : masks(chosen,turns[chosen],target,board);
    free = result.free;
    paint();
    el('progress').textContent = board.length+' / 7 placed';
    el('undo').disabled = !board.length;
    el('turn').disabled = done;
    el('hint').disabled = done;
    el('hint').textContent = done ? 'Solved ✓' : 'Hint';
    for (const name of names) {
      const btn = el('piece'+name);
      btn.className = used.has(name)?'placed':chosen===name?'active':'';
      btn.setAttribute('aria-pressed',String(chosen===name));
      btn.setAttribute('aria-label',(used.has(name)?'Lift ':'Select ')+name+(name==='C'?', straight piece':''));
      btn.innerHTML = picture(name,name===chosen)+'<b>'+name+(used.has(name)?' ✓':'')+'</b>';
    }
    indices.forEach(i => {
      const piece = board.find(p=>has(p.footprint,i));
      const allowed = has(free,i);
      targets[i].className = piece ? 'lift' : allowed ? 'legal' : '';
      const action = piece ? 'Lift '+piece.name : allowed ? 'Place '+chosen : has(target,i)?'Beaver':'Water';
      targets[i].setAttribute('aria-label',action+' at '+coord(i));
      bits[i].disabled = !allowed;
    });
    el('sample').innerHTML = done?'✓':picture(chosen,true);
    el('chosen').textContent = done?'Pond complete!':'Piece '+chosen+'  ·  '+turns[chosen]*90+'°';
    const offsets = done ? [] : variants[chosen][turns[chosen]].offsets;
    const cells = offsets.map(p=>({x:p.dx,y:p.dy,role:p.role}));
    const directions = cells.filter(q=>q.role==='H').map(q=>arrows[direction(cells,q)]);
    const label = (directions.length>1?'Tails: ':'Tail: ')+directions.join(' and ');
    el('tip').textContent = done?'All eight tails are in place.':label+'. A blue 1 marks a face you can tap.';
    el('mini').innerHTML = done?'✓':picture(chosen,true);
    el('stepTitle').textContent = done?'Pond complete!':'Piece '+chosen+'  ·  '+label;
    el('instruction').textContent = done?'All eight faces have a tail.':hint && board.length===0 && target===puzzles[0] && chosen==='C' && hint.cell===16 && hint.turn===0 ?
      'Look at the bottom left. Tap Place C to give this beaver a tail on the right.' : hint ?
      'Preview only. Tap the blue outline to attach the tail'+(chosen==='A'?'s.':'.') :
      !free ? 'Turn the piece or pick another one below.' :
      chosen==='A' ? 'Two holes, two faces. Tap the gold ring to fit both at once.' :
      'Tap a face in a gold ring. The tail goes on the water behind it.';
    el('demo').disabled = done;
    el('demo').textContent = done?'Solved ✓':board.length?'Show next move':'Show first move';
    el('put').hidden = !hint;
    el('put').textContent = 'Place '+chosen;
    el('total').textContent = done?'Solved':count(free)+(count(free)===1?' move':' moves');
    showStage('free');
    el('explain').textContent = done ? 'Every square is covered once. Choose another pond to play again.' :
      'Each cell tests one position of the gold ring. A 1 checks this move only. Hint looks ahead to a complete solution.';
    el('status').textContent = done ? 'All eight beavers have tails! Try the next pond.' :
      message || (free?'Choose a piece, rotate it, then tap a face with a gold ring.':'No moves at this angle. Rotate or choose another piece.');
    preview(null);
    cover.sync(target, board);
  }

  function next() {
    chosen = names.find(name => !board.some(p=>p.name===name) && masks(name,turns[name],target,board).free)
      || names.find(name=>!board.some(p=>p.name===name));
  }
  function lift(name) {
    board = board.filter(p => p.name !== name);
    chosen = name;
    hint = null;
    draw();
  }
  function play(i) {
    const prior = board.find(p=>has(p.footprint,i));
    if (prior) return lift(prior.name);
    if (hint && has(hint.footprint,i)) i = hint.cell;
    if (!has(free,i)) {
      el('status').textContent='Try a gold ring, rotate the piece or ask for a hint.';
      return;
    }
    place(placements[chosen][turns[chosen]][i]);
  }

  // Both interfaces have already checked legality in their own masks.
  function place(move) {
    board.push(move);
    turns[move.name] = move.turn;
    hint = null;
    const first = board.length === 1 && move.name === 'C' && target === puzzles[0] && move.cell === 16 && move.turn === 0;
    next();
    const success = first ? 'C is in place! The face shows through the hole. Now try A with its two holes.' : '';
    draw(solve(target,board)?success:'This fits, but blocks a solution. Undo or lift a piece.');
  }

  function start() {
    target = puzzles[Number(el('level').value)];
    board = [];
    chosen = 'C';
    turns = Object.fromEntries(names.map(n=>[n,0]));
    hint = null;
    draw();
  }
  function grid(id) {
    return indices.map(i => {
      const btn = document.createElement('button');
      btn.addEventListener('click',()=>play(i));
      btn.addEventListener('pointerenter',()=>preview(i));
      btn.addEventListener('pointerleave',()=>preview(null));
      btn.addEventListener('focus',()=>preview(i));
      btn.addEventListener('blur',()=>preview(null));
      el(id).append(btn);
      return btn;
    });
  }
  const targets = grid('targets'), bits = grid('matrix');
  puzzles.forEach((_,i)=>el('level').add(new Option('Pond '+(i+1)+' of '+puzzles.length,i)));
  el('level').onchange = start;
  el('reset').onclick = start;
  el('turn').onclick = () => {
    turns[chosen] = (turns[chosen]+1)%4;
    hint = null;
    draw();
  };
  el('undo').onclick = () => {if (board.length) lift(board.at(-1).name);};
  el('hint').onclick = () => {
    const solution = solve(target,board);
    if (!solution) {
      el('status').textContent='There’s no way to finish from here. Undo a move and try Hint again.';
      return;
    }
    hint = solution.find(p=>p.name===chosen) || solution[0];
    chosen = hint.name;
    turns[chosen] = hint.turn;
    draw('Try '+chosen+' at '+coord(hint.cell)+'. Tap the blue preview or Place '+chosen+'.');
  };
  el('demo').onclick = () => {
    if (board.length) {
      el('hint').click();
      el('pond').scrollIntoView({block:'center',behavior:'instant'});
      return;
    }
    chosen = 'C';
    // Keep the current pond and find a playable orientation of the straight piece.
    hint = solve(target,board).find(p=>p.name==='C');
    turns.C = hint.turn;
    draw('The blue outline shows where C will go. Tap Place C to try it.');
    el('pond').scrollIntoView({block:'center',behavior:'instant'});
  };
  el('put').onclick = () => {if (hint) play(hint.cell);};
  for (const name of names) {
    const btn = document.createElement('button');
    btn.id = 'piece'+name;
    btn.onclick = () => {
      if (board.some(p=>p.name===name)) return lift(name);
      chosen = name;
      hint = null;
      draw();
    };
    el('tray').append(btn);
  }
  const cover = window.createBeaverCover({
    pondPicture,
    put: place,
    undo: () => el('undo').click(),
    reset: start
  });
  start();
  lesson();
})();
