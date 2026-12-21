// Novelty is measured on real crossings, never on simulated futures.
export const resolution=5
export class Coverage {
  constructor(cols,rows) {
    this.cols=cols
    this.rows=rows
    this.cells=new Uint8Array(cols*rows)
    this.tiles=new Uint16Array(cols*rows*resolution**2)
    this.count=0
    this.filled=0
    this.lastBonus=0
  }
  tile(x,y) {
    if(x<0 || y<0 || x>=this.cols || y>=this.rows) return -1
    const row=Math.floor(y),col=Math.floor(x)
    const cell=row*this.cols+(row%2 ? this.cols-1-col : col)
    return cell*25+Math.floor((y-row)*5)*5+Math.floor((x-col)*5)
  }
  visit(x,y) {
    const tile=this.tile(x,y)
    if(tile<0) return
    const cell=Math.floor(tile/25)
    if(!this.cells[cell]) {
      this.cells[cell]=1
      this.count++
    }
    if(!this.tiles[tile]) this.filled++
    if(this.tiles[tile]<65535) this.tiles[tile]++
  }
  get reward() {return 40*this.count+this.filled*2}

  // Compare parabolas in world coordinates. Crossing an untouched cell
  // matters more than collecting small gaps; break close ties stochastically.
  steer(x,y,mass,rng) {
    const speed=5.7/Math.sqrt(mass)
    let best=-Infinity, velocity
    for(let i=0;i<18;i++) {
      const angle=(i+rng())*2*Math.PI/18
      const v=speed*(.52+.48*rng())
      const vx=v*Math.cos(angle),vy=v*Math.sin(angle)
      let score=rng()*3-v*v*.09
      const tiles=new Set(),cells=new Set()
      for(let j=1;j<=60;j++) {
        const t=j/40, key=this.tile(x+vx*t,y+vy*t+4*t*t)
        if(key<0) break
        const cell=Math.floor(key/25)
        if(!this.cells[cell] && !cells.has(cell)) score+=40
        if(!tiles.has(key)) score+=this.tiles[key] ? .2/Math.sqrt(this.tiles[key]) : 2
        tiles.add(key)
        cells.add(cell)
      }
      if(score>best) {best=score;velocity={vx,vy}}
    }
    return velocity
  }
}
