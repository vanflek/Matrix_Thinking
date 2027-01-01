(function (root) {
  'use strict';
  // Unit grid, screen coordinates. Row 0 is the top of the page.
  const initial = [[2,3],[3,4],[1,5],[3,8],[4,6],[6,8],[7,1]];
  const rows = 10, cols = 9;
  const cross = ([ax,ay],[bx,by],[cx,cy]) => (bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
  const between = (n,a,b) => Math.min(a,b)<=n && n<=Math.max(a,b);
  const on = (a,b,p) => cross(a,b,p)===0 && between(p[0],a[0],b[0]) && between(p[1],a[1],b[1]);

  function intersects(a,b,c,d) {
    if (on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)) return true;
    return cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0;
  }

  function validate(vertices) {
    const n = vertices.length;
    if (new Set(vertices.map(v=>v.join(','))).size<n) return 'Two corners would coincide.';
    for (let i=0;i<n;i++) {
      const a=vertices[i], b=vertices[(i+1)%n], c=vertices[(i+2)%n];
      if (cross(a,b,c)===0 && (on(a,b,c)||on(b,c,a))) return 'Two edges would double back.';
      for (let j=i+2;j<n;j++) {
        if (i===0 && j===n-1) continue;
        if (intersects(a,b,vertices[j],vertices[(j+1)%n])) return 'The sides would cross or touch.';
      }
    }
    return '';
  }

  function weight(point, vertices) {
    let inside=false;
    for (let i=0;i<vertices.length;i++) {
      const a=vertices[i], b=vertices[(i+1)%vertices.length];
      if (on(a,b,point)) return 0.5;
      // A horizontal ray counts one end of a straddling edge, never both.
      if ((a[1]>point[1])!==(b[1]>point[1]) && cross(a,b,point)*(b[1]-a[1])>0) inside=!inside;
    }
    return Number(inside);
  }

  function measure(vertices) {
    const W=Array.from({length:rows},(_,y)=>Array.from({length:cols},(_,x)=>weight([x,y],vertices)));
    const values=W.flat();
    const inside=values.filter(v=>v===1).length;
    const boundary=values.filter(v=>v===0.5).length;
    const total=values.reduce((s,v)=>s+v,0);
    const twiceArea=vertices.reduce((sum,[x,y],i)=>{
      const [u,v]=vertices[(i+1)%vertices.length];
      return sum + x*v-y*u;
    },0);
    return {W,inside,boundary,total,area:total-1,check:Math.abs(twiceArea)/2};
  }

  const lab={initial,rows,cols,measure,validate};
  if (typeof module!=='undefined') module.exports=lab;
  else root.PickLab=lab;
})(typeof globalThis!=='undefined'?globalThis:this);
