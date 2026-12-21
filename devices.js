export const devices=[
  {name:'天秤',color:'#ffbf63',text:'球の重みで腕が傾き、反対側の重りが上がる。傾いた腕を伝って下のレールへ。'},
  {name:'ベルトコンベア',color:'#55e3cf',text:'回るローラーで水平に運ぶ。端を離れた球はベルトの速さのまま落ち、下のレールを転がる。'},
  {name:'分裂ゲート',color:'#ff86c1',text:'ゲートからもう1球が出て、少し遅れて同じ坂を転がる。分裂は1球につき1度。'},
  {name:'乱反射バンパー',color:'#b497ff',text:'端の反発板が球を跳ね上げる。入ってきた球の回転と重さで着地点が変わる。'},
  {name:'重量プレス',color:'#ff865c',text:'プレスが下り、質量が2倍の橙色の球になる。発射台からは低く飛ぶ。'},
  {name:'軽量リング',color:'#74d9ff',text:'輪をくぐると質量が半分の中空の球になる。発射台からは高く飛ぶ。'}
]
export const BALANCE=0, BELT=1, SPLIT=2, RANDOM=3, HEAVY=4, LIGHT=5
export const bag=[BALANCE,BELT,BALANCE,BELT,SPLIT,RANDOM,HEAVY,LIGHT]
export const gravity=8
export const lip=.26, cup=.59, gate=.165
export const beltSpeed=.83
const slopes=[.44,.32,.53,.35,.58,.46]
const heights=[.182,.155,.17,.143,.16,.192]
export const railY=(x,kind)=>heights[kind]+slopes[kind]*(x-.34)
export const forkDelay=.16
export const stroke=.15
const rolling=gravity*5/7
const travel=(length,v,a)=>2*length/(Math.sqrt(v*v+2*a*length)+v)

// Local coordinates are shared by the rail drawing, the catalog and play.
// The first surface absorbs the vertical impact. Only the bumper can
// impart an upward velocity at the lip. The belt simply runs out.
export function effect(kind,mass=1,choice=2,entry=0) {
  const balance=kind===BALANCE
  const speed=kind===BELT ? beltSpeed:kind===RANDOM ? .535:.76
  const tilt=balance ? .33:0
  const wait=balance ? .145/Math.sqrt(mass):0
  const accel=rolling*tilt/(1+tilt*tilt)
  const vx=balance ? Math.sqrt(2*accel*(lip-entry)):speed
  const vy=kind===RANDOM ? -(.29+choice*.132)/Math.sqrt(mass):vx*tilt
  const end=wait+2*(lip-entry)/(vx+(balance?0:speed))
  const y=tilt*(lip-.045)
  // Intersect a falling parabola with the receiving rail. Project velocity
  // onto the rail, then accelerate down the grade as a rolling solid ball.
  const railSlope=slopes[kind]
  const relative=vy-vx*railSlope
  const air=(Math.sqrt(relative**2+2*gravity*(railY(lip,kind)-y))-relative)/gravity
  const land=lip+vx*air
  const slopeFactor=1/(1+railSlope**2)
  const rollV=(vx+(vy+gravity*air)*railSlope)*slopeFactor
  const rollA=rolling*railSlope*slopeFactor
  const seat=end+air+travel(cup-land,rollV,rollA)
  return {entry,kind,wait,accel,speed,end,y,vx,vy,air,land,rollV,rollA,seat,
    duration:seat+stroke,gateAt:(gate-entry)/speed,
    mass:kind===HEAVY?2:kind===LIGHT?.5:mass}
}

export function onDevice(e,t,child=false) {
  const split=child && e.kind===SPLIT
  if(split && t>=e.gateAt) t=Math.max(e.gateAt,t-forkDelay)
  if(t<e.end) {
    if(e.kind===BALANCE) {
      const f=Math.min(1,t/e.wait)
      const turn=.33*f*f-.16*Math.sin(Math.PI*f)
      const x=e.entry+.5*e.accel*Math.max(0,t-e.wait)**2
      return {x,y:(x-.045)*turn,turn}
    }
    return {x:e.entry+t*e.speed,y:0}
  }
  const free=t-e.end
  if(free<e.air) return {x:lip+e.vx*free,y:e.y+e.vy*free+.5*gravity*free**2}
  if(t<e.seat) {
    const roll=free-e.air
    const x=e.land+roll*(e.rollV+.5*e.rollA*roll)
    return {x,y:railY(x,e.kind)}
  }
  const compression=Math.sin(Math.PI*Math.min(1,(t-e.seat)/stroke))
  return {x:cup,y:railY(cup,e.kind)+.049*compression,compression}
}

export const shortNames=['天秤','ベルト','分裂','反発','重り','軽量']
