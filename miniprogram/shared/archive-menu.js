module.exports=function managePet(page,event,cloud,api){
  const id=event.currentTarget.dataset.id;
  const find=()=>page.data.pets.find(p=>p.id===id);
  if(page.data.busy||!find())return;
  api.showActionSheet({
    itemList:['编辑档案','删除档案'],
    success({tapIndex}){
      if(page.data.busy||!find())return;
      if(tapIndex===0) return cloud?page.edit(event):page.editPet(event);
      if(tapIndex===1) return cloud?page.remove(event):page.deletePet(event);
    }
  });
};
