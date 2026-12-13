const Pets=require('./pets');
function describe(pet,now=new Date()){
  const year=now.getFullYear(),month=now.getMonth(),day=now.getDate();
  let age='',days='';
  if(pet.birthday){
    const [y,m,d]=pet.birthday.split('-').map(Number);
    const months=(year-y)*12+month-m+1-(day<d?1:0);
    age=months>=12?Math.floor(months/12)+'岁'+(months%12?months%12+'个月':''):months>0?months+'个月':'未满月';
  }
  if(pet.arrived){
    const [y,m,d]=pet.arrived.split('-').map(Number);
    days='相伴第 '+(1+Math.round((Date.UTC(year,month,day)-Date.UTC(y,m-1,d))/86400000))+' 天';
  }
  return {...pet,age,days};
}
function thumbnail(page,path,journal=false,edge=480,maxLength=65536){
  return new Promise((resolve,reject)=>{
    const fail=()=>reject(new Error('照片处理失败，请换一张重试'));
    wx.createSelectorQuery().in(page).select('#avatarCanvas').node(result=>{
      if(!result||!result.node)return fail();
      try{
        const canvas=result.node;
        const image=canvas.createImage();
        image.onerror=fail;
        image.onload=()=>{
          try{
            const size=Math.min(image.width,image.height);
            const scale=Math.min(1,edge/Math.max(image.width,image.height));
            const width=journal?Math.max(1,Math.round(image.width*scale)):160;
            const height=journal?Math.max(1,Math.round(image.height*scale)):160;
            canvas.width=width;canvas.height=height;
            const ctx=canvas.getContext('2d');
            ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
            if(journal)ctx.drawImage(image,0,0,width,height);
            else ctx.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,160,160);
            wx.canvasToTempFilePath({canvas,destWidth:width,destHeight:height,fileType:'jpg',quality:journal?0.64:0.75,
              success:res=>wx.getFileSystemManager().readFile({filePath:res.tempFilePath,encoding:'base64',
                success:r=>{
                  if(journal&&r.data.length>maxLength&&edge>160){
                    resolve(thumbnail(page,path,true,Math.max(160,Math.floor(edge*0.72)),maxLength));
                    return;
                  }
                  if(journal&&r.data.length>maxLength){reject(Error('照片过大，请换一张重试'));return;}
                  try{resolve(journal?Pets.validatePhoto(r.data):Pets.validateAvatar(r.data));}catch(e){reject(e);}},fail}),fail},page);
          }catch(e){fail();}
        };
        image.src=path;
      }catch(e){fail();}
    }).exec();
  });
}
const methods={
  async preparePhoto(path){
    try{const journal=!!this.data.journal;const image=await thumbnail(this,path,journal);if(this.alive!==false)this.setData(journal?{photo:image}:{avatar:image});}
    catch(e){if(this.alive!==false)this.setData({error:e.message});}
    finally{if(this.alive!==false)this.setData({busy:false});}
  },
  choosePhoto(){
    if(this.data.busy)return;
    this.setData({busy:true,error:''});
    const finish=patch=>{if(this.alive!==false)this.setData({...patch,busy:false});};
    try{
      wx.chooseMedia({count:1,mediaType:['image'],sourceType:['album','camera'],sizeType:['compressed'],
        success:r=>this.preparePhoto(r.tempFiles[0].tempFilePath),
        fail:e=>finish({error:/cancel/i.test(e.errMsg||'')?'':'无法选择照片，请检查相册或相机权限'})});
    }catch(e){finish({error:'当前微信无法选择照片，请更新后重试'});}
  },
  clearPhoto(){if(!this.data.busy)this.setData({avatar:''});},
  setSex(e){this.setData({sex:e.currentTarget.dataset.value});},
  clearDate(e){this.setData({[e.currentTarget.dataset.field]:''});}
};
module.exports={describe,methods,thumbnail};
