(function(root){
'use strict';
const VERSION=1,KEY='etwiki_example_ox_v1';
const RETIRED_IDS={
  tg:new Set(['TGD04-016','TGD26-023']),
  'transform-new':new Set(['TFA01-05','TFA01-08','TFA02-06','TFA03-05','TFA03-07','TFA07-07','TFA08-01','TFA09-04']),
  'aep-new':new Set([
    'AN01-05','AN01-07','AN01-09','AN05-07','AN06-03',
    'AN08-04','AN08-05','AN08-06','AN08-08','AN08-09','AN08-12','AN08-13','AN08-16','AN08-17','AN08-18','AN08-19',
    'AN09-01','AN09-04','AN09-05','AN09-07','AN09-08','AN09-09','AN09-11','AN09-12','AN09-13',
  ]),
};
function levelOf(c){return ['exam','essence','detail'].includes(c.level)?c.level:c.filter==='exam'?'exam':'essence';}
function inScope(q,c){return (!c.unit||q.unit===c.unit)&&(levelOf(c)==='exam'?examDerived(q):levelOf(c)==='detail'||q.level!=='detail');}
function kstDay(date=new Date()){return new Date(date.getTime()+9*60*60*1000).toISOString().slice(0,10);}
function hash(text){let h=2166136261;for(const c of text){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function shuffle(items,seed){const a=[...items];let s=hash(String(seed));const rand=()=>{s+=0x6D2B79F5;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function normalize(config,banks){const bank=banks.find(b=>b.id===config.bank)||banks[0];const u=Number(config.unit);return {bank:bank.id,unit:bank.units.some(x=>x.id===u)?u:0,mode:['unit','random','daily'].includes(config.mode)?config.mode:'unit',level:levelOf(config),filter:levelOf(config)==='exam'?'exam':'all',size:[5,10,20].includes(Number(config.size))?Number(config.size):10};}
function sessionKey(c,date){return [c.bank,c.unit,c.mode,levelOf(c),c.mode==='daily'?date:'all',c.mode==='daily'?c.size:'all'].join(':');}
function buildOrder(bank,c,date,nonce){let ids=bank.questions.filter(q=>inScope(q,c)).map(q=>q.id);if(c.mode==='random')ids=shuffle(ids,nonce);if(c.mode==='daily')ids=shuffle(ids,date+':'+bank.id+':'+c.unit+':'+levelOf(c)).slice(0,c.size);return ids;}
function validSession(saved,bank,c,date){
  if(!saved||saved.version!==VERSION||!Array.isArray(saved.order)||!saved.order.length||saved.key!==sessionKey(c,date))return null;
  if(new Set(saved.order).size!==saved.order.length)return null;
  const expected=new Set(bank.questions.filter(q=>inScope(q,c)).map(q=>q.id));
  const isRetired=id=>RETIRED_IDS[c.bank]?.has(id)
    ||(c.bank==='aep-new'&&typeof id==='string'&&/^AN07-(?:0[1-9]|1[0-9]|20)$/.test(id));
  const order=saved.order.filter(id=>expected.has(id));
  const migrated=order.length!==saved.order.length;
  if(migrated&&(saved.order.some(id=>!expected.has(id)&&!isRetired(id))||!order.length))return null;
  const cursor=Number.isInteger(saved.cursor)?saved.cursor:0;
  const nextCursor=migrated?saved.order.slice(0,Math.max(0,cursor)).filter(id=>expected.has(id)).length:cursor;
  if(c.mode==='daily'){
    const targetCount=Math.min(c.size,expected.size);
    if(order.length>targetCount)return null;
    if(migrated&&order.length<targetCount){
      const fresh=buildOrder(bank,c,date).filter(id=>!order.includes(id));
      order.push(...fresh.slice(0,targetCount-order.length));
    }
  }else if(order.length<expected.size){
    order.push(...[...expected].filter(id=>!order.includes(id)));
  }
  const answers={};
  for(const id of order)if(typeof saved.answers?.[id]==='boolean')answers[id]=saved.answers[id];
  return {version:VERSION,key:saved.key,order,answers,cursor:Math.max(0,Math.min(order.length,nextCursor))};
}
function examDerived(q){return q.provenance?.kind==='exam-derived'&&q.provenance?.verified===true&&/^https:\/\/etwiki\.net\//.test(q.provenance?.examUrl||'');}
const BOOKS=[{id:'tg',title:'TG · The Teacher’s Grammar of English',desc:'학교문법 · 예문 판단',banks:['tg','school'],concept:'../../school-grammar.html'},{id:'tf',title:'TF · Transformational Grammar',desc:'정문·비문 · 구조 판단',banks:['transform-new','transform','syntax'],concept:'https://namkicheol.github.io/transformational-grammar/index.html#chapters'},{id:'aep',title:'AEP · Applied English Phonology',desc:'음성·음운 · 자료 판단',banks:['aep-new','aep'],concept:'https://namkicheol.github.io/phonetics-phonology/phonetics.html'},{id:'general',title:'일반 영어학',desc:'형태 · 의미 · 화용',banks:['general']}];
function bookFor(id){return BOOKS.find(b=>b.banks.includes(id));}
function banksForBook(id,banks){const b=bookFor(id);return b?banks.filter(x=>b.banks.includes(x.id)):banks.filter(x=>x.id==='exam');}
const api={BOOKS,bookFor,banksForBook,levelOf,inScope,kstDay,shuffle,normalize,sessionKey,buildOrder,validSession,examDerived};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
root.ExampleOX=api;
const sourceBanks=root.EXAMPLE_OX_BANKS;if(!Array.isArray(sourceBanks)||!sourceBanks.length)return;
const examSources=sourceBanks.filter(b=>b.questions.some(examDerived));
const banks=[...sourceBanks,{id:'exam',title:'기출 OX · 전체 모아보기',kind:'analysis',units:examSources.map((b,i)=>({id:i+1,title:displayTitle(b)})),questions:examSources.flatMap((b,i)=>b.questions.filter(examDerived).map(q=>({...q,unit:i+1,responseKind:b.kind})))}];
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function html(s){const t=document.createElement('template');t.innerHTML=String(s??'');for(const n of Array.from(t.content.querySelectorAll('*'))){if(!['P','BR','DIV','SPAN','STRONG','B','EM','I','U','SUB','SUP','CODE','MARK','UL','OL','LI'].includes(n.tagName)){n.replaceWith(document.createTextNode(n.textContent));continue;}for(const a of Array.from(n.attributes))n.removeAttribute(a.name);}return t.innerHTML;}
function safeURL(s){if(typeof s!=='string'||!s)return '';try{const u=new URL(s,location.href);if(u.protocol!=='https:'||!['namkicheol.github.io','etwiki.net'].includes(u.hostname))return '';return u.href;}catch{return '';}}
function link(url,label){const u=safeURL(url);return u?`<a href="${esc(u)}">${esc(label)}</a>`:'';}
let cache={sessions:{},prefs:null},persist=true;
try{const raw=JSON.parse(localStorage.getItem(KEY)||'null');if(raw&&typeof raw==='object'&&raw.sessions&&typeof raw.sessions==='object'&&!Array.isArray(raw.sessions)){cache=raw;for(const [oldKey,value] of Object.entries(cache.sessions)){const parts=oldKey.split(':');if(parts.length===6&&parts[3]==='all'){parts[3]='essence';const key=parts.join(':');if(!cache.sessions[key])cache.sessions[key]={...value,key};}}}}catch{persist=false;}
let config,bank,session,date=kstDay(),review=false,sound=false;
function save(){if(!review){cache.sessions[session.key]={...session,updated:Date.now()};const keys=Object.keys(cache.sessions).sort((a,b)=>(cache.sessions[b].updated||0)-(cache.sessions[a].updated||0));for(const k of keys.slice(30))delete cache.sessions[k];}cache.prefs=config;try{localStorage.setItem(KEY,JSON.stringify(cache));persist=true;}catch{persist=false;}$('storage-status').textContent=persist?'이 기기에 진도가 저장됩니다. 데일리는 한국 시간 자정 기준입니다.':'이 브라우저에서는 진도 저장을 사용할 수 없습니다. 현재 화면의 학습은 계속할 수 있습니다.';}
function selected(){return normalize({bank:$('bank').value,unit:$('unit').value,mode:document.querySelector('input[name="mode"]:checked')?.value,size:$('daily-size').value,level:document.querySelector('input[name="level"]:checked')?.value},banks);}
function fillUnits(value=0){const b=banks.find(x=>x.id===$('bank').value)||banks[0];$('unit').innerHTML='<option value="0">전체 단원</option>'+b.units.filter(u=>b.questions.some(q=>q.unit===u.id&&inScope(q,{unit:0,level:document.querySelector('input[name="level"]:checked')?.value}))).map(u=>`<option value="${u.id}">${esc(u.title)}</option>`).join('');$('unit').value=String(value);if($('unit').selectedIndex<0)$('unit').value='0';updateHint();}
function updateHint(){const c=selected(),b=banks.find(x=>x.id===c.bank);const count=b.questions.filter(q=>inScope(q,c)).length;$('scope-count').textContent=(c.mode==='daily'?Math.min(c.size,count):count)+'문항';$('start').disabled=!count;$('daily-size-label').hidden=c.mode!=='daily';$('mode-help').textContent=!count?(c.level==='exam'?'이 자료에는 확인된 기출 문항이 없습니다. 필수 또는 전체를 선택하거나 다른 자료를 골라 주세요.':'이 범위에 문항이 없습니다. 다른 자료나 단원을 선택해 주세요.'):c.mode==='daily'?'오늘의 문항은 같은 범위에서 고정됩니다. 날짜가 바뀌면 새 회차가 열립니다.':'설정을 적용하면 해당 범위의 진도를 이어갑니다. 새 회차는 아래 ‘새로 풀기’를 누르세요.';}
function syncControls(c){fillBooks(c.bank);$('bank').value=c.bank;document.querySelector(`input[name="level"][value="${c.level}"]`).checked=true;fillUnits(c.unit);document.querySelector(`input[name="mode"][value="${c.mode}"]`).checked=true;$('daily-size').value=String(c.size);updateHint();}
function setURL(){const u=new URL(location.href);for(const k of ['bank','unit','mode','size','filter','level'])u.searchParams.set(k,String(config[k]));if(u.href!==location.href)history.pushState(null,'',u);}
function begin(c,{fresh=false,url=true}={}){date=kstDay();config=normalize(c,banks);bank=banks.find(b=>b.id===config.bank);const key=sessionKey(config,date);review=false;session=fresh?null:validSession(cache.sessions[key],bank,config,date);if(!session)session={version:VERSION,key,order:buildOrder(bank,config,date,Date.now()+':'+Math.random()),answers:{},cursor:0};syncControls(config);$('setup-summary').textContent=[{exam:'기출만',essence:'필수',detail:'전체'}[config.level],config.unit?$('unit').selectedOptions[0].textContent:'전체 단원',{unit:'순서대로',random:'랜덤',daily:'데일리'}[config.mode]].join(' · ');if(url)setURL();save();render();}
function stats(){let done=0,right=0;for(const id of session.order){if(typeof session.answers[id]==='boolean'){done++;if(session.answers[id]===bank.questions.find(q=>q.id===id).ans)right++;}}return {done,right,total:session.order.length};}
function pick(value){if(config.mode==='daily'&&date!==kstDay()){$('storage-status').textContent='한국 시간 날짜가 바뀌었습니다. 학습 시작을 눌러 오늘 회차를 열어 주세요.';return;}const id=session.order[session.cursor];if(!id||typeof session.answers[id]==='boolean')return;session.answers[id]=value;save();if(sound){const q=bank.questions.find(x=>x.id===id);const fn=value===q.ans?root.playOk:root.playNg;if(typeof fn==='function')fn();}render();$('feedback')?.focus({preventScroll:true});}
function jump(i){session.cursor=Math.max(0,Math.min(session.order.length,i));save();render();$('question').focus({preventScroll:true});$('question').scrollIntoView({block:'start',behavior:'auto'});}
function next(){const start=session.cursor+1;let n=session.order.findIndex((id,i)=>i>=start&&typeof session.answers[id]!=='boolean');if(n<0)n=session.order.findIndex(id=>typeof session.answers[id]!=='boolean');jump(n<0?session.order.length:n);}
function displayTitle(b){return b.id==='transform-new'?'Transformational · 단원별 예문 판단':b.id==='aep-new'?'AEP · 단원별 자료 판단':b.title;}
function brief(q){const raw=String(q.why||''),s=raw.replace(/<[^>]+>/g,'');let result=esc(s);const terms=[...raw.matchAll(/<(?:strong|b|u)>([^<]+)<\/(?:strong|b|u)>/gi)].map(m=>esc(m[1])).filter(Boolean);for(const term of [...new Set(terms)])if(result.includes(term))result=result.replace(term,'<strong><u>'+term+'</u></strong>');return result;}
function examBack(url){const back=new URL(location.href);const id=session.order[session.cursor];if(id)back.searchParams.set('q',id);return root.OXReturn?root.OXReturn.withReturn(url,back.href):url;}
function render(){const st=stats();$('session-title').textContent=(review?'오답 복습 · ':'')+displayTitle(bank)+(' · '+{exam:'기출만',essence:'필수 · 에센스',detail:'전체 · 자세히'}[config.level])+(config.mode==='daily'?' · '+date:'');$('progress').textContent=`${st.done}/${st.total} 응답 · 정답 ${st.right}`;$('progress-bar').max=Math.max(1,st.total);$('progress-bar').value=st.done;$('retry-wrong').disabled=!session.order.some(id=>typeof session.answers[id]==='boolean'&&session.answers[id]!==bank.questions.find(q=>q.id===id).ans);
$('jump-number').max=String(st.total);$('jump-number').value=String(Math.min(st.total,session.cursor+1)||1);$('jump-total').textContent='/ '+st.total;$('jump-number').disabled=!st.total;$('jump-go').disabled=!st.total;$('previous-question').disabled=!st.total||session.cursor===0;$('next-question').disabled=!st.total||session.cursor>=st.total-1;$('jump-status').textContent='';
const navSet=new Set([0,session.order.length-1]);for(let j=Math.max(0,session.cursor-2);j<=Math.min(session.order.length-1,session.cursor+2);j++)navSet.add(j);const navIndices=$('question-list').open?Array.from({length:session.order.length},(_,i)=>i):[...navSet].filter(i=>i>=0&&i<session.order.length).sort((a,b)=>a-b);$('question-list-label').textContent=$('question-list').open?'문제목록 접기':'문제목록 펼치기';$('question-nav').innerHTML=navIndices.map((i,n)=>{const id=session.order[i];const a=session.answers[id],q=bank.questions.find(x=>x.id===id);return `${n>0&&i-navIndices[n-1]>1?'<span aria-hidden="true" class="nav-gap">…</span>':''}<button data-jump="${i}" aria-label="${i+1}번${typeof a==='boolean'?(a===q.ans?' 정답':' 오답'):' 미응답'}" aria-current="${i===session.cursor}" class="${typeof a==='boolean'?(a===q.ans?'answered-ok':'answered-wrong'):''}">${i+1}</button>`;}).join('');
if(!st.total){$('question').innerHTML='<div class="question-card">이 범위에는 해당 문항이 없습니다. 다른 학습 자료나 단원을 선택하세요.</div>';return;}
if(session.cursor>=st.total){$('question').innerHTML=`<div class="question-card result"><h2>학습 결과</h2><p class="big">${st.right} / ${st.total}</p><p>${st.done===st.total?'끝까지 확인했어요.':'아직 답하지 않은 문항이 있어요.'}</p><button data-next>문항 다시 확인하기</button></div>`;return;}
const q=bank.questions.find(x=>x.id===session.order[session.cursor]),a=session.answers[q.id],answered=typeof a==='boolean',isExam=examDerived(q),ok=a===q.ans;
const label=isExam?'기출 기반 OX':q.provenance?.kind==='book-example'?'교재 예시 · 판단 재구성':q.provenance?.relatedExam?'자체 연습 · 관련 기출 연결':'자체 연습';
let feedback='';if(answered){const comparison=(q.compare||[]).map(c=>`<div class="comparison"><strong>${html(c.title)}</strong>${html(c.desc)}</div>`).join('');const exam=q.provenance?.relatedExam;
feedback=`<section class="feedback" id="feedback" tabindex="-1" aria-live="polite"><h3 class="${ok?'':'incorrect'}">${ok?'정답입니다':'다시 확인해 보세요'} · 정답 ${q.ans?'O':'X'}</h3><div class="explanation"><strong>해설</strong>${html(q.why)}</div>${comparison?`<details><summary>관련 예문 비교</summary>${comparison}</details>`:''}<div class="feedback-links">${exam?link(examBack(exam.url),'기출 문제 자세히 보기 · '+exam.label):''}</div><details class="source"><summary>문항 근거</summary>${html(q.source)}</details></section><button class="next" data-next>${st.done===st.total?'결과 보기':'다음 미응답'} →</button>`;}
$('question').innerHTML=`<p>🌱 한 문장씩 차근차근 판단해 보세요.</p><article class="question-card${isExam?' exam-derived':''}"><div class="q-meta"><span>${session.cursor+1} / ${st.total}</span><span class="badge${isExam?' exam':''}">${esc(label)}</span>${isExam&&q.provenance.relatedExam?link(examBack(q.provenance.examUrl),q.provenance.relatedExam.label):''}${q.representative?'<span class="badge representative">대표예문</span>':''}</div><h2 class="q-title">${esc(q.cat)}</h2>${q.data?`<div class="data-box"><h3>판단 자료</h3>${html(q.data)}${q.figure&&/^[a-z0-9-]+\.svg$/.test(q.figure.src)?`<figure><img src="./${esc(q.figure.src)}" alt="${esc(q.figure.alt)}" loading="lazy"></figure>`:''}</div>`:''}<div class="q-text">${html(q.text)}</div>${q.claim?`<p class="analysis-claim"><strong>판단할 분석</strong><br>${html(q.claim)}</p>`:''}${q.context?`<details class="condition"><summary>설명 보기</summary><div>${html(q.context)}</div></details>`:''}<div class="answers"><button class="answer${answered&&a===true?(ok?' chosen':' wrong'):''}" data-answer="true" ${answered?'disabled':''}>O<small>${(q.responseKind||bank.kind)==='sentence'?'문법적이다':'판단이 맞다'}</small></button><button class="answer${answered&&a===false?(ok?' chosen':' wrong'):''}" data-answer="false" ${answered?'disabled':''}>X<small>${(q.responseKind||bank.kind)==='sentence'?'비문이다':'판단이 틀리다'}</small></button></div>${feedback}</article>`;}
$('question-list').addEventListener('toggle',()=>render());
function jumpToNumber(){const n=Number($('jump-number').value);if(!Number.isInteger(n)||n<1||n>session.order.length){$('jump-status').textContent='1부터 '+session.order.length+'까지 번호를 입력하세요.';return;}jump(n-1);}
$('jump-go').addEventListener('click',jumpToNumber);$('jump-number').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();jumpToNumber();}});$('previous-question').addEventListener('click',()=>jump(session.cursor-1));$('next-question').addEventListener('click',()=>jump(Math.min(session.order.length-1,session.cursor+1)));
const bankLabels={'tg':'단원별 예문 · 조건·예외','school':'학교문법 OX','transform-new':'개념·예문 판단','transform':'정문·비문 OX','syntax':'구조 분석 OX','aep-new':'단원별 음성·음운 자료','aep':'음운 자료 OX','general':'형태·의미·화용 자료','exam':'모든 책 · 검증된 기출'};
const BOOK_AREAS=[{title:'영어학',ids:['tg','tf','aep','general']}];
function fillBooks(id,draft=false){
  const active=bookFor(id);
  if(!draft&&$('page-title'))$('page-title').textContent=(active?displayTitle(active)+' · ':'')+(id==='aep'?'자료 OX':'OX');
  const concept=$('book-concept');
  const home=$('book-home');
  if(concept&&!draft){
    concept.hidden=!active?.concept;
    if(active?.concept)concept.href=active.concept;
    else concept.removeAttribute('href');
  }
  if(home&&!draft)home.href='../../index.html#'+(active?.concept?'book-'+active.id:'book-practice');
  $('book-cards').innerHTML=BOOK_AREAS.map(area=>`<section class="concept-area"><h2>${area.title}</h2><div class="concept-area-books">${BOOKS.filter(b=>area.ids.includes(b.id)).map(b=>`<button type="button" data-book="${b.id}" aria-pressed="${b.id===active?.id}"><strong>${esc(displayTitle(b))}</strong><span>${esc(b.desc)}</span></button>`).join('')}</div></section>`).join('');
  $('bank').innerHTML=banksForBook(id,banks).map(b=>`<option value="${esc(b.id)}">${esc(bankLabels[b.id]||b.title)}</option>`).join('');
  $('bank').value=id;
}
$('book-cards').addEventListener('click',e=>{const target=e.target.closest('[data-book]');if(!target)return;const b=BOOKS.find(x=>x.id===target.dataset.book);if(!b)return;const current=selected();const preferred=current.level==='exam'?b.banks.find(id=>banks.find(x=>x.id===id)?.questions.some(examDerived))||b.banks[0]:b.banks[0];fillBooks(preferred,true);fillUnits();});
$('setup').addEventListener('toggle',()=>{if(!$('setup').open)syncControls(config);});
$('bank').addEventListener('change',()=>fillUnits());$('unit').addEventListener('change',updateHint);for(const r of document.querySelectorAll('input[name="level"]'))r.addEventListener('change',()=>{const level=r.value;if($('bank').value==='exam'&&level!=='exam'){fillBooks('tg',true);}const group=banksForBook($('bank').value,banks);if(level==='exam'&&!banks.find(b=>b.id===$('bank').value)?.questions.some(examDerived)){const eligible=group.find(b=>b.questions.some(examDerived));if(eligible)$('bank').value=eligible.id;}fillUnits();updateHint();});$('daily-size').addEventListener('change',updateHint);for(const r of document.querySelectorAll('input[name="mode"]'))r.addEventListener('change',updateHint);
$('start').addEventListener('click',()=>{begin(selected());$('setup').open=false;$('question').focus({preventScroll:true});$('question').scrollIntoView({block:'start',behavior:'auto'});});$('restart').addEventListener('click',()=>begin(config,{fresh:true}));$('retry-wrong').addEventListener('click',()=>{const order=session.order.filter(id=>typeof session.answers[id]==='boolean'&&session.answers[id]!==bank.questions.find(q=>q.id===id).ans);if(!order.length)return;review=true;session={...session,order,answers:{},cursor:0};render();});$('sound').addEventListener('click',()=>{sound=!sound;$('sound').setAttribute('aria-pressed',String(sound));$('sound').textContent=sound?'소리 켜짐':'소리 꺼짐';});
$('question').addEventListener('click',event=>{const answer=event.target.closest('[data-answer]');if(answer)pick(answer.dataset.answer==='true');if(event.target.closest('[data-next]')){if(session.cursor>=session.order.length)jump(0);else next();}});$('question-nav').addEventListener('click',event=>{const n=event.target.closest('[data-jump]');if(n)jump(Number(n.dataset.jump));});
function fromURL(){const p=new URLSearchParams(location.search);return p.has('bank')||p.has('level')||p.has('filter')?Object.fromEntries(p):cache.prefs||{};}
window.addEventListener('popstate',()=>begin(fromURL(),{url:false}));begin(fromURL(),{url:false});const returnId=new URLSearchParams(location.search).get('q');if(returnId){const n=session.order.indexOf(returnId);if(n>=0)jump(n);}
})(typeof window!=='undefined'?window:globalThis);
