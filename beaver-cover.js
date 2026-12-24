// Exact cover: a move uses a set of squares and one physical piece.
window.createBeaverCover = function (controls) {
  "use strict";
  const {pondPicture, put, undo, reset} = controls;
  const {puzzles, names, placements, fits, rows, cols, solve} = window.BeaverLab;
  const get = id => document.getElementById('cover-'+id);
  const size = rows * cols;
  const labels = [...Array.from({length:size},(_,i)=>String(i+1)), ...names];
  const total = mask => mask.reduce((sum,v)=>sum+Number(v),0);
  let target, moves, M, board, active, selected, preview, suggestion, trace, signature;

  function buildMatrix(pond) {
    target = pond;
    moves = names.flatMap(n=>placements[n].flat().filter(p=>fits(p,target)));
    M = moves.map(p=>[
      ...labels.slice(0,size).map((_,i)=>(p.footprint >> i) & 1),
      ...names.map(n=>Number(n===p.name))
    ]);
    const num = puzzles.indexOf(pond)+1;
    get('level').textContent = 'Pond '+num+' · same board as above';
    get('intro').textContent = 'Pond '+num+' has '+moves.length+' possible moves before we place a piece. Each gets a row in M. Click the yellow button seven times to follow one solution, or select a numbered move to try your own path. Every move updates the puzzle above.';
    get('challenge').hidden = num !== 1;
    get('full-title').textContent = 'Inspect all '+moves.length+' × 27 entries of M and the vector x';
  }

  // Use disjoint categories for the two reasons a move can disappear.
  function testRow(k) {
    const pieceColumn = size + names.indexOf(moves[k].name);
    const squares = coordinates(moves[k]).map(n=>n-1);
    const same = active.map((on,i)=>on && i!==k && M[i][pieceColumn]===1);
    const clash = active.map((on,i)=>on && i!==k && !same[i] && squares.some(j=>M[i][j]===1));
    const keep = active.map((on,i)=>on && i!==k && !same[i] && !clash[i]);
    return {same,clash,keep};
  }

  function sync(pond, placed) {
    const key = [pond,...placed.map(p=>p.name+'-'+p.turn+'-'+p.cell)].join('/');
    if (signature===key) return;
    signature = key;
    if (target!==pond) buildMatrix(pond);
    board = placed.slice();
    active = moves.map(()=>true);
    selected = moves.map(()=>false);
    trace = [moves.length];
    for (const move of board) {
      const k = moves.indexOf(move);
      active = testRow(k).keep;
      selected[k] = true;
      trace.push(total(active));
    }
    const path = solve(target,board);
    // Begin with the straight piece in the site’s introductory lesson.
    const next = !board.length ? path?.find(p=>p.name==='C') : path?.[0];
    suggestion = moves.indexOf(next);
    preview = suggestion >= 0 ? suggestion : active.indexOf(true);
    render();
  }

  function state(i, masks) {
    if (selected[i]) return 'taken';
    if (!active[i]) return 'out';
    if (i===preview) return 'pick';
    if (masks.same[i]) return 'same';
    if (masks.clash[i]) return 'clash';
    return 'kept';
  }

  function coordinates(p) {
    return p.cells.map(c=>c.index+1).sort((a,b)=>a-b);
  }

  function render() {
    const move = moves[preview];
    const sums = labels.map((_,j)=>M.reduce((sum,r,i)=>sum+Number(selected[i])*r[j],0));
    const done = sums.every(v=>v===1);
    const left = total(active);
    const masks = move ? testRow(preview) : {keep:active};
    const picked = board.map(p=>moves.indexOf(p)+1);
    const step = board.length;
    get('progress').textContent = 'Placed '+step+' of 7  ·  '+(size-board.reduce((v,p)=>v+p.cells.length,0))+' empty squares';
    get('back').disabled = !step;
    get('reset').disabled = !step && preview===suggestion;
    get('next').disabled = !move;
    get('next').textContent = done ? 'Solved ✓' : move ? 'Place '+move.name+' · #'+(preview+1)+' →' : 'No move';
    get('guide').disabled = suggestion<0 || preview===suggestion;
    get('guide').textContent = suggestion<0 ? (done?'Complete':'No solution') : preview===suggestion?'Guided move':'Suggest a row';
    get('count').textContent = left+' available '+(left===1?'move':'moves');
    get('caption').textContent = done?'All 20 squares covered':move?'Preview · row '+(preview+1):'No moves left';
    get('pond').innerHTML = '<svg viewBox="0 0 400 500" role="img" aria-label="Pond with '+step+' pieces placed'+(move?', previewing '+move.name:'')+'">'+pondPicture(target,board,move)+'</svg>';
    get('detail').textContent = move ? 'Blue outline: '+move.name+' on squares '+coordinates(move).join(', ')+'. The first square is at the top left. Count across each row.' :
      done?'All seven pieces used once.':'Undo your last move to restore the previous mask.';

    const types = moves.map((_,i)=>state(i,masks));
    const binary = get('binary').checked;
    get('mode-note').textContent = binary ? '1 = keep after placing the blue row · 0 = out' : 'Each number is a row of M.';
    get('help').textContent = done ? 'The dark squares mark the seven chosen rows. Open the matrix below to check the totals.' :
      'Blue marks the proposed move. The mask removes gold and coral moves and keeps the green ones.';
    const titles = {pick:'Preview',taken:'Placed',out:'Already removed',same:'Same piece',clash:'Overlapping square',kept:'Still available'};
    for (const name of names) {
      const area = get('group-'+name);
      const ids = moves.map((p,i)=>p.name===name?i:-1).filter(i=>i>=0);
      const n = ids.filter(i=>active[i]).length;
      area.querySelector('small').textContent = n+' / '+ids.length;
      area.querySelector('div').innerHTML = ids.map(i=>{
        const p = moves[i];
        const title = titles[types[i]]+' · '+p.name+' · '+p.turn*90+'° · squares '+coordinates(p).join(', ');
        return '<button class="'+types[i]+'" data-index="'+i+'" aria-pressed="'+(i===preview)+'" aria-label="Row '+(i+1)+', '+title+'" title="'+title+'"'+(active[i]?'':' disabled')+'>'+(binary ? Number(masks.keep[i]) : i+1)+'</button>';
      }).join('');
    }

    get('path').textContent = 'Selected rows: '+(picked.join(' → ') || 'none yet');
    get('history').innerHTML = trace.map((v,i)=>'<span>'+(i?' → ':'')+'<b>'+v+'</b></span>').join('');
    get('sum').innerHTML = move ?
      '<b>'+left+'</b> available − <b class="pick">1</b> chosen − <b class="same">'+total(masks.same)+'</b> same piece − <b class="clash">'+total(masks.clash)+'</b> overlap = <b class="kept">'+total(masks.keep)+'</b> left' :
      done ? 'Seven rows selected. Every column sums to 1.' : 'No compatible moves remain.';
    const message = done ? 'Solved! x @ M = 27 ones. The selected rows are '+picked.join(', ')+'.' :
      suggestion<0 ? 'Dead end. '+left+' moves remain, but no combination can finish the pond. Undo to try a different row.' :
      !step && target===puzzles[0] && preview===16 ? 'Row 17 places C at the bottom left. Of the 17 rows for C, we choose one and rule out the other 16. Seven moves by other pieces touch square 17 or 18.' :
      'We count a row that fails both tests once, under “Same piece.” The solver tries the piece with the fewest options and backtracks if it gets stuck.';
    get('message').textContent = message;
    get('row-name').textContent = move ? 'Row '+(preview+1)+' of M · piece '+move.name : 'x @ M · column totals';
    get('row-tip').textContent = move ? 'A 1 marks each covered square and the piece used. The first 20 columns read across the pond, four cells at a time.' :
      'Each number counts how many selected rows use this square or piece.';
    get('row').innerHTML = (move ? M[preview] : sums).map((v,j)=>
      '<span class="'+(v?'one':'')+'"><small>'+labels[j]+'</small><b>'+v+'</b></span>').join('');
    if (get('full').open) fullMatrix(types,sums);
  }

  function fullMatrix(types,totals) {
    const cells = r=>r.map(v=>'<td class="'+(v?'one':'')+'">'+v+'</td>').join('');
    get('table').innerHTML = '<table><thead><tr><th>Row</th>'+labels.map(l=>'<th scope="col">'+l+'</th>').join('')+'<th>x</th></tr></thead><tbody>'+
      M.map((r,i)=>'<tr class="'+types[i]+'"><th scope="row"><button data-index="'+i+'"'+(active[i]?'':' disabled')+'>'+(i+1)+'</button></th>'+cells(r)+'<td>'+Number(selected[i])+'</td></tr>').join('')+
      '</tbody><tfoot><tr><th>x @ M</th>'+cells(totals)+'<td>'+total(selected)+'</td></tr></tfoot></table>';
  }

  for (const name of names) {
    get('groups').insertAdjacentHTML('beforeend','<div class="cover-group" id="cover-group-'+name+'"><strong>'+name+'</strong><div></div><small></small></div>');
  }
  function inspect(event) {
    const btn = event.target.closest('button[data-index]');
    if (!btn || btn.disabled) return;
    preview = Number(btn.dataset.index);
    render();
    if (event.currentTarget===get('table') || window.matchMedia('(max-width:760px)').matches) {
      get('progress').parentElement.scrollIntoView({block:'start'});
      get('next').focus({preventScroll:true});
    }
    else get('groups').querySelector('[data-index="'+preview+'"]').focus({preventScroll:true});
  }
  get('binary').onchange = render;
  get('groups').onclick = inspect;
  get('table').onclick = inspect;
  get('full').ontoggle = () => {if(get('full').open) render();};
  get('next').onclick = () => {
    if (active[preview]) put(moves[preview]);
  };
  get('guide').onclick = () => {preview = suggestion; render();};
  get('back').onclick = undo;
  get('reset').onclick = reset;
  return {sync};
};
