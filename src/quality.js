// Require sustained load before changing resolution. Keep separate histories
// because an orbiting portrait costs much less than the outdoor reflection pass.
export class Quality {
  constructor(mobile) {
    this.ceiling=mobile?1:1.65;
    this.mode=mobile?'low':'auto';
    this.reset();
  }
  reset() {
    this.scale=1;
    this.elapsed=this.frames=this.fast=0;
  }
  ratio(dpr) {
    if(this.mode==='low') return Math.min(1,dpr);
    if(this.mode==='high') return Math.min(2,dpr);
    return Math.min(dpr,this.ceiling)*this.scale;
  }
  sample(dt) {
    if(this.mode!=='auto'||dt<=0||dt>.25) return false;
    this.frames++;
    this.elapsed+=dt;
    if(this.elapsed<1.5) return false;
    const fps=this.frames/this.elapsed;
    this.frames=this.elapsed=0;
    const before=this.scale;
    this.fast=fps>58?this.fast+1:0;
    if(fps<52) this.scale=Math.max(.65,this.scale-.15);
    if(this.fast>=4) {
      this.scale=Math.min(1,this.scale+.1);
      this.fast=0;
    }
    return this.scale!==before;
  }
}
