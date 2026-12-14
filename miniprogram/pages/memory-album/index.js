const {example}=require('../../shared/memory-album');

Page({
  data:{title:'时光相册',kind:'',total:0,index:0,frame:null,playing:false,ended:false,
    busy:false,error:'',duration:5,serial:0,broken:false},
  onLoad(options){
    if(options.source==='memorial'){
      this.getOpenerEventChannel().on('memories',({title,slides})=>{
        if(this.closed)return;
        this.original={title,slides};
        this.restore();
      });
    }else this.sample();
  },
  restore(){
    if(this.original)this.loadFilm(this.original.title,this.original.slides,'纪念页');
    else this.sample();
  },
  sample(){this.loadFilm('小满的四季',example(),'示例故事');},
  loadFilm(title,slides,kind){
    this.slides=slides.flatMap(frame=>{
      const chars=Array.from(frame.text);
      const parts=[];
      do {
        parts.push({...frame,text:chars.splice(0,54).join('')});
      } while(chars.length);
      return parts;
    });
    this.setData({title,kind,total:this.slides.length,error:''});
    this.startOnShow=!!this.hidden;
    this.display(0,!this.hidden);
  },
  display(index,playing){
    if(!this.slides || !this.slides[index])return;
    this.stopTimer();
    const frame=this.slides[index];
    this.remaining=Math.max(5000,Math.ceil(Array.from(frame.text).length/6)*1000);
    this.setData({index,frame,playing,ended:false,broken:false,serial:this.data.serial+1,
      duration:this.remaining/1000});
    if(playing)this.schedule();
  },
  stopTimer(){
    clearTimeout(this.timer);
    this.timer=null;
  },
  schedule(){
    this.stopTimer();
    this.started=Date.now();
    this.timer=setTimeout(()=>{
      if(this.closed||!this.data.playing)return;
      const next=this.data.index+1;
      if(next===this.data.total){
        this.timer=null;
        this.setData({playing:false,ended:true});
      }else this.display(next,true);
    },this.remaining);
  },
  pause(){
    if(!this.data.playing)return;
    this.remaining=Math.max(1,this.remaining-(Date.now()-this.started));
    this.stopTimer();
    this.setData({playing:false});
  },
  toggle(){
    if(!this.data.frame||this.data.busy)return;
    if(this.data.ended)return this.display(0,true);
    if(this.data.playing)return this.pause();
    this.setData({playing:true});
    this.schedule();
  },
  step(e){
    if(!this.data.busy)this.display(this.data.index+Number(e.currentTarget.dataset.delta),this.data.playing);
  },
  replay(){if(!this.data.busy)this.display(0,true);},
  failed(e){
    if(Number(e.currentTarget.dataset.serial)===this.data.serial)this.setData({broken:true});
  },
  choose(){
    if(this.data.busy)return;
    this.pause();
    this.setData({busy:true,error:''});
    const fail=err=>{
      if(!this.closed)this.setData({busy:false,error:/cancel/i.test(err.errMsg||'')?'':'选图失败，请重试。'});
    };
    try{
      wx.chooseMedia({count:9,mediaType:['image'],sourceType:['album'],sizeType:['compressed'],fail,
        success:res=>{
          if(this.closed)return;
          const files=(res.tempFiles||[]).filter(f=>f.tempFilePath);
          this.setData({busy:false});
          if(!files.length)return;
          const slides=files.map((file,i)=>({src:file.tempFilePath,date:'第 '+(i+1)+' 张',text:''}));
          this.loadFilm('我们的时光',slides,'临时照片');
        }
      });
    }catch(err){fail(err);}
  },
  onShow(){
    this.hidden=false;
    if(this.startOnShow){
      this.startOnShow=false;
      this.toggle();
    }
  },
  onHide(){this.hidden=true;this.pause();},
  onUnload(){this.closed=true;this.stopTimer();}
});
