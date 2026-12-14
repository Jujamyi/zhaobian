(function(root){
  const version='demo-rules-2',key='zhaobian.matching.v1';
  const yesNo=[['yes','是'],['no','否'],['unknown','不确定']];
  const steps=[
    {title:'家庭与居住',fields:[
      {id:'housing',label:'居住处是否允许养宠？',options:yesNo},
      {id:'family',label:'共同居住的人是否同意？',options:yesNo},
      {id:'allergy',label:'家庭成员是否有宠物过敏情况？',options:yesNo},
      {id:'area',label:'可提供的室内空间',options:[['20','约20平方米'],['60','约60平方米'],['100','约100平方米及以上'],['unknown','不确定']]},
      {id:'children',label:'家中是否有儿童？',options:yesNo}]},
    {title:'时间与预算',fields:[
      {id:'minutes',label:'每天可稳定陪伴的时间',options:[['15','约15分钟'],['60','约1小时'],['120','约2小时及以上'],['unknown','不确定']]},
      {id:'walk',label:'每天可用于遛宠的时间',options:[['0','暂时没有'],['30','约30分钟'],['90','约90分钟及以上'],['unknown','不确定']]},
      {id:'budget',label:'每月日常养护预算上限',options:[['200','200元'],['600','600元'],['1500','1500元'],['unknown','不确定']]},
      {id:'travel',label:'是否经常出差或长时间离家？',options:yesNo},
      {id:'backup',label:'离家时是否有可靠的备用照护？',options:yesNo}]},
    {title:'偏好与经验',fields:[
      {id:'preference',label:'更想了解哪类宠物？',options:[['either','猫狗都可以'],['cat','猫咪'],['dog','狗狗']]},
      {id:'experience',label:'你的养宠经验',options:[['new','首次养宠'],['experienced','有独立养宠经验']]},
      {id:'existing',label:'家中已有宠物',options:[['none','暂时没有'],['cat','已有猫'],['dog','已有狗'],['unknown','不确定']]}]}
  ];
  const profiles=[
    {id:'sample-cat',name:'示例档案：成年家猫',species:'cat',minTime:30,minBudget:300,minWalk:0,idealSpace:40,idealTime:90,idealBudget:800,newcomer:true},
    {id:'sample-small-dog',name:'示例档案：小型成年犬',species:'dog',minTime:60,minBudget:500,minWalk:30,idealSpace:60,idealTime:120,idealBudget:1000,newcomer:true},
    {id:'sample-active-dog',name:'示例档案：活跃成年犬',species:'dog',minTime:120,minBudget:800,minWalk:90,idealSpace:100,idealTime:180,idealBudget:1500,newcomer:false}
  ];
  // Fictional examples for comparing the three questionnaire profiles.
  const examples={
    'sample-cat':{breed:'中华田园猫',food:200,supplies:100,activity:'分早晚两次互动，安排追逐游戏和安静独处时间。',setup:'准备猫砂盆、抓板与躲藏处，检查门窗。'},
    'sample-small-dog':{breed:'比熊犬',food:280,supplies:220,activity:'分早晚安排散步，回家后留出梳理和陪玩时间。',setup:'准备合身的牵引装备、梳子和固定休息区。'},
    'sample-active-dog':{breed:'边境牧羊犬',food:500,supplies:300,activity:'把户外探索、嗅闻游戏与安静休息分开安排。',setup:'规划户外活动场地，准备牵引装备与互动玩具。'}
  };
  function report(p,a){
    const sample=examples[p.id];
    const monthly=sample.food+sample.supplies;
    const reasons=[
      '每天可陪伴约 '+a.minutes+' 分钟，达到示例最低要求 '+p.minTime+' 分钟。'
        +(p.minWalk?' 可遛宠 '+a.walk+' 分钟，示例至少 '+p.minWalk+' 分钟。':' 这份档案不要求固定遛宠时间。'),
      '室内约 '+a.area+' ㎡，'+(Number(a.area)>=p.idealSpace?'达到示例空间目标。':'低于示例目标 '+p.idealSpace+' ㎡，需规划活动区。'),
      a.preference==='either'?'你愿意了解猫和狗，偏好项统一按 90 分计算。':
        a.preference===p.species?'与你选择的宠物类型一致。':'与你偏好的类型不同，可作为对照。'
    ];
    if(Number(a.minutes)<p.idealTime)reasons.push('陪伴时间达到最低要求，但低于示例目标 '+p.idealTime+' 分钟。');
    if(Number(a.budget)<p.idealBudget)reasons.push('预算可覆盖示例日常开支，但低于评分目标每月 '+p.idealBudget+' 元。');
    if(a.experience==='new')reasons.push(p.newcomer
      ?'首次养宠，经验项按 80 分计算，加权后少 3 分。'
      :'这份档案更适合有经验的主人。首次养宠时经验项按 40 分计算，加权后少 9 分。');
    const plan=[
      {label:'接宠前',text:sample.setup+(a.experience==='new'?' 首次养宠，先试排一周照护日程。':'')},
      {label:'每一天',text:sample.activity},
      {label:'离家时',text:a.backup==='yes'?(a.travel==='yes'?'你经常出差，提前与备用照护人约定交接时间。':'把日常作息和联系方式留给备用照护人。'):'先落实临时照护人，再安排长时间外出。'}
    ];
    if(a.children==='yes')plan.push({label:'家人',text:'约定由成人负责照护，给宠物留出不被打扰的空间。'});
    if(a.existing!=='none')plan.push({label:'多宠',text:'为家中原有的'+(a.existing==='cat'?'猫咪':'狗狗')+'保留独立空间，分开准备食具和休息区。'});
    return {breed:sample.breed,monthly,food:sample.food,supplies:sample.supplies,
      remaining:Number(a.budget)-monthly,plan,reasons};
  }
  function validate(answers,step){const fields=step===undefined?steps.flatMap(s=>s.fields):steps[step].fields;for(const f of fields)if(!f.options.some(o=>o[0]===answers[f.id]))throw new Error('请完成：'+f.label);return Object.fromEntries(steps.flatMap(s=>s.fields).filter(f=>answers[f.id]!==undefined).map(f=>[f.id,answers[f.id]]));}
  function weightedScore(s){return Math.round(s.space*.2+s.time*.3+s.budget*.25+s.experience*.15+s.preference*.1);}
  function evaluate(input){
    const a=validate(input),base={ruleVersion:version,knowledgeVersion:'fictional-care-profiles-2',questionnaireVersion:'questions-1',candidates:[],reasons:[],preparation:['确认全家共识与居住许可','安排日常与备用照护','准备日常开销、一次性用品和应急预算','接宠前了解个体性格与照护需求']};
    const blocks=[];
    if(a.housing==='no')blocks.push('居住处尚未允许养宠');if(a.family==='no')blocks.push('共同居住者尚未达成共识');if(a.allergy==='yes')blocks.push('需要先评估家庭过敏风险，样例不推荐所谓绝对低敏宠物');if(a.travel==='yes'&&a.backup==='no')blocks.push('经常离家时尚无可靠备用照护');
    if(blocks.length)return {...base,outcome:'defer',title:'先把养宠条件准备好',reasons:blocks};
    const uncertain=steps.flatMap(s=>s.fields).filter(f=>a[f.id]==='unknown');
    if(uncertain.length)return {...base,outcome:'incomplete',title:'先确认这些条件',reasons:uncertain.map(f=>f.label+'：仍不确定')};
    const candidates=profiles.filter(p=>Number(a.minutes)>=p.minTime&&Number(a.budget)>=p.minBudget&&Number(a.walk)>=p.minWalk).map(p=>{
      const scores={space:Math.min(100,Number(a.area)/p.idealSpace*100),time:Math.min(100,Number(a.minutes)/p.idealTime*100),budget:Math.min(100,Number(a.budget)/p.idealBudget*100),experience:a.experience==='experienced'?100:p.newcomer?80:40,preference:a.preference==='either'?90:a.preference===p.species?100:50};
      return {id:p.id,name:p.name,species:p.species,score:weightedScore(scores),dimensions:Object.entries(scores).map(([id,score])=>({id,label:{space:'空间',time:'陪伴时间',budget:'预算',experience:'经验',preference:'偏好'}[id],score:Math.round(score)})),...report(p,a),concerns:[...(a.children==='yes'?['有儿童家庭需进一步确认相处与照护安排']:[]),...(a.existing!=='none'?['已有宠物，需进一步评估相处与隔离安排']:[]),...(a.preference!=='either'&&a.preference!==p.species?['与物种偏好不同，仅作为条件比较']:[]),'个体需求不同，需以实际宠物情况与专业复核为准']};
    }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
    return {...base,candidates,outcome:candidates.length?'matched':'defer',title:candidates.length?'看看条件如何影响结果':'当前条件未通过样例底线',reasons:candidates.length?['分数仅为规则演示，不表示养宠成功概率']:['当前陪伴时间、遛宠时间或预算未覆盖任何样例的最低条件，不强行推荐']};
  }
  function createStore(adapter){
    function draftAnswers(a){if(!a||typeof a!=='object'||Array.isArray(a))throw new Error('问卷草稿格式异常');const out={};for(const f of steps.flatMap(s=>s.fields)){if(a[f.id]!==undefined){if(a[f.id]!==''&&!f.options.some(o=>o[0]===a[f.id]))throw new Error('问卷答案格式异常');out[f.id]=a[f.id];}}return out;}
    function read(){
      const raw=adapter.getItem(key);if(raw===undefined||raw===null||raw==='')return {version:1,draft:{answers:{},step:0},history:[]};
      let d;try{d=JSON.parse(raw);}catch(error){throw new Error('选宠本地数据读取失败，请保留原数据');}
      if(!d||d.version!==1||!d.draft||!Number.isInteger(d.draft.step)||d.draft.step<0||d.draft.step>2||!Array.isArray(d.history))throw new Error('选宠数据格式异常');
      d.draft.answers=draftAnswers(d.draft.answers);
      const strings=a=>Array.isArray(a)&&a.every(s=>typeof s==='string'),ids=new Set();
      for(const record of d.history){
        const r=record&&record.result;
        if(!record||typeof record.id!=='string'||!record.id||ids.has(record.id)||!Number.isFinite(Date.parse(record.createdAt))||!r||typeof r.title!=='string'||typeof r.ruleVersion!=='string'||!['matched','defer','incomplete'].includes(r.outcome)||!strings(r.reasons)||!strings(r.preparation)||!Array.isArray(r.candidates))throw new Error('历史结果格式异常');
        validate(record.answers);ids.add(record.id);
        for(const c of r.candidates)if(!c||typeof c.id!=='string'||typeof c.name!=='string'||!Number.isFinite(c.score)||c.score<0||c.score>100||!strings(c.reasons)||!strings(c.concerns)||!Array.isArray(c.dimensions)||c.dimensions.some(v=>!v||typeof v.label!=='string'||!Number.isFinite(v.score)))throw new Error('历史候选格式异常');
      }
      return d;
    }
    function write(d){adapter.setItem(key,JSON.stringify(d));}
    function draft(answers,step,questionId){if(!Number.isInteger(step)||step<0||step>2)throw new Error('问卷步骤无效');const d=read();d.draft={answers:draftAnswers(answers),step};if(questionId && steps[step].fields.some(f=>f.id===questionId))d.draft.questionId=questionId;write(d);}
    function save(answers){const result=evaluate(answers),d=read();if(d.history.length>=20)throw new Error('本地已保存20份结果，请先删除不需要的历史结果');const record={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12),createdAt:new Date().toISOString(),answers:validate(answers),result};d.history.unshift(record);d.draft={answers:validate(answers),step:2};write(d);return record;}
    function remove(id){const d=read();if(!d.history.some(r=>r.id===id))throw new Error('历史结果已不存在');d.history=d.history.filter(r=>r.id!==id);write(d);}
    return {read,draft,save,remove};
  }
  const api={version,key,steps,validate,weightedScore,evaluate,createStore};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Matching=api;
})(typeof globalThis!=='undefined'?globalThis:this);
