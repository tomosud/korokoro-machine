// Contacts are emitted by fixed simulation steps. Replay their offsets
// within a frame at the selected speed. Drop crowded voices, never queue
// a delayed "catch-up" burst when a tab returns to the foreground.
const pitches=[330,440,740,554,220,880]
export class Sound {
  constructor(context) {
    this.ctx=context
    this.bus=context.createGain()
    this.bus.gain.value=.36
    this.bus.connect(context.destination)
    this.last=new Map()
  }
  frame(time,speed,cols) {
    this.start=time
    this.speed=speed
    this.cols=cols
    this.now=this.ctx.currentTime
  }
  play(type,time,mass,impact,x,kind) {
    const ctx=this.ctx
    const t=this.now+Math.max(0,time-this.start)/this.speed
    const interval={catch:.095,rail:.16,launch:.15,split:.13,goal:.1,record:0,blast:0}[type]
    if(t-(this.last.get(type)??-Infinity)<interval-1e-6) return
    this.last.set(type,t)
    const pan=ctx.createStereoPanner()
    pan.pan.value=Math.max(-1,Math.min(1,1.5*(x/this.cols-.5)))
    pan.connect(this.bus)
    function hit(hz,end,volume,duration,wave='sine',delay=0) {
      const at=t+delay
      const osc=ctx.createOscillator(),amp=ctx.createGain()
      osc.type=wave
      osc.frequency.setValueAtTime(hz,at)
      osc.frequency.exponentialRampToValueAtTime(end,at+duration)
      amp.gain.setValueAtTime(.0001,at)
      amp.gain.exponentialRampToValueAtTime(volume,at+.002)
      amp.gain.exponentialRampToValueAtTime(.0001,at+duration)
      osc.connect(amp).connect(pan)
      osc.start(at)
      osc.stop(at+duration)
    }
    const f=pitches[kind]/Math.sqrt(mass)
    const level=Math.min(.23,.04+.035*impact*Math.sqrt(mass))
    switch(type) {
      case 'catch': hit(f*1.09,f,level,.115); break
      case 'rail': hit(f*2.4,f*2,.55*level,.048,'triangle'); break
      case 'launch': hit(f*.47,f*.92,.5*level,.068); break
      case 'split':
        hit(f,f,.11,.099)
        hit(f*1.5,f*1.5,.1,.1,'sine',.044)
        break
      case 'record':
        hit(1318,1318,.16,.36,'sine',.13)
        // fall through to the goal chime
      case 'goal':
        hit(659,659,.21,.24)
        hit(988,988,.18,.27,'sine',.062)
        break
      case 'blast':
        hit(180,27,.6,.36,'triangle')
        hit(750,41,.14,.115,'sawtooth')
    }
  }
}
