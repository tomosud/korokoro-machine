export const devices=[
  {name:'天秤',color:'#ffbf63',text:'球が乗ると腕が傾き、反対側の重りが上がる。傾いた腕を伝って球が転がる。'},
  {name:'ベルトコンベア',color:'#55e3cf',text:'回るローラーが球を水平に運ぶ。出口ではベルトの速さで飛び出す。'},
  {name:'分裂ゲート',color:'#ff86c1',text:'球が2つに分かれる。桃色の球は空白を狙ってマスを飛び越える。'},
  {name:'乱反射バンパー',color:'#b497ff',text:'一球ごとに反射角が変わる。飛び出した球も別の仕掛けに当たる。'},
  {name:'重量プレス',color:'#ff865c',text:'球の質量を2倍にする。同じ力で押しても大きな橙色の球は低く飛ぶ。'},
  {name:'軽量リング',color:'#74d9ff',text:'球の質量を半分にする。中空の水色の球は同じ力でも高く飛ぶ。'}
]
export const BALANCE=0, BELT=1, SPLIT=2, RANDOM=3, HEAVY=4, LIGHT=5
export const bag=[BALANCE,BELT,BALANCE,BELT,SPLIT,RANDOM,HEAVY,LIGHT]
export const hz=240
export const angles=[-.18,-.54,-.95,-1.37,-1.73]

// Motion on a device is shared by the search, playback, and loose balls.
// The weight gates both apply the same vertical impulse, Δv = J / m.
export function effect(kind,mass=1,choice=2) {
  switch(kind) {
    case BALANCE: return {dx:.145,dy:.055,vy:.32,mass,ticks:Math.round(110/Math.sqrt(mass))}
    case BELT: return {dx:.15,dy:0,vy:0,mass,ticks:94}
    case SPLIT: return {dx:.115,dy:-.078,vy:-.66,mass,ticks:52}
    case RANDOM: return {dx:0,dy:0,vy:angles[choice]/Math.sqrt(Math.max(1,mass)),mass,ticks:26}
    case HEAVY: return {dx:.083,dy:0,vy:-.65/2,mass:2,ticks:65}
    case LIGHT: return {dx:.083,dy:0,vy:-.65/.5,mass:.5,ticks:65}
  }
}

export function onDevice(kind,e,entry,u) {
  const turn=kind===BALANCE ? (u<.32 ? -.68*Math.sin(u/.32*Math.PI) : Math.min(1,(u-.32)*4)) : 0
  const progress=kind===BALANCE ? Math.max(0,(u-.32)/.68)**2 : u
  const x=entry+(e.dx-entry)*progress
  const y=kind===BALANCE ? turn*(e.dy/e.dx)*x : e.dy*progress
  return {x,y,turn}
}

export function flightTime(dy,vy) {
  return (Math.sqrt(vy*vy+16*dy)-vy)/8
}
