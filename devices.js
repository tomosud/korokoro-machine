// Each actuator converts a setting into an impulse on contact. The four
// designs within a family differ in gearing, dwell and incoming energy retained.
const families=[
  // colour, setting scale, exponent, carry, dwell (ticks), variants
  ['#ffb458',12,1,.035,6, ['コイルバネ','二連バネ','板バネ','トランポリン']],
  ['#ff86bd',.13,1,.065,2, ['パドル','シーソー','ハンマー','投石器']],
  ['#b29aff',.085,1,.09,3, ['羽根車','歯車','フライホイール','星形ローター']],
  ['#68efd1',2,.5,.018,9, ['エアノズル','ふいご','送風ファン','噴射タービン']],
  ['#ff8272',1.6,2,.012,4, ['馬蹄磁石','電磁コイル','反発磁石','磁気レール']],
  ['#fbdf76',2.4,.5,.02,8, ['ピストン','パンタグラフ','伸縮シリンダー','油圧ジャッキ']],
  ['#64aaff',1,1,.11,5, ['ローラー','ベルトコンベア','二輪カタパルト','回転ドラム']],
  ['#9ae879',6,1.5,.048,7, ['弓','スリング','ゴム膜','クロスゴム']]
]

export const devices=families.flatMap(([color,scale,exponent,carry,dwell,names],family)=>
  names.map((name,variant)=>({
    name,color,family,variant,exponent,
    scale:scale*[1,1.35,.8,1.15][variant],
    carry:carry*[1,.72,1.1,.9][variant],
    dwell:dwell+[0,4,2,6][variant]
  }))
)

export function tune(kind,speed,power) {
  const d=devices[kind]
  return (Math.max(.001,power-d.carry*speed)/d.scale)**(1/d.exponent)
}

export function impulse(p,speed) {
  const d=devices[p.kind]
  const power=d.scale*p.setting**d.exponent+d.carry*speed
  return [power*Math.cos(p.angle),-power*Math.sin(p.angle)]
}
