import {draw,grid} from './draw.js'
import {Machine,dimensions} from './machine.js'
const canvas=document.querySelector('canvas')
const {cols,rows}=dimensions(canvas.clientWidth,canvas.clientHeight)
const machine=new Machine(Number(new URLSearchParams(location.search).get('seed')||Date.now()),cols,rows)
let last=0
function tick(t) {
  machine.advance(Math.min(80,t-last)/1000)
  last=t
  const {cells,index,current,frame,playing,candidate}=machine
  canvas.dataset.laps=machine.laps
  grid(machine.cols,machine.rows)
  cells.forEach((cell,i)=>{ if(i!==index) draw(cell.parts,null,i,machine.cols) })
  draw(current.parts,current.trial.frames[Math.floor(frame)],index,machine.cols)
  document.querySelector('output').value = (playing?'通し運転 ':'組立中 ')+(index+1)+' / '+machine.total+
    (playing?'':'　試行 '+(candidate+1)+'　'+current.wins+'/20')
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
