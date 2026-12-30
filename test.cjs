(async () => {
const assert = require('assert');
const {parse}=require('./eventernote-ticketdive.user.js');
const wrap = data => '<script id="__NEXT_DATA__" type="application/json">'+JSON.stringify({props:{pageProps:data}}).replace(/</g,'\\u003c')+'</script>';
const detail = {event:{name:'テスト',detail:'<script>alert(1)</script>'},stages:[
  {venue:{name:'会場'},startStage:'2026-12-13T16:00:00Z',openVenue:'2026-12-13T15:40:00Z',artists:[{name:'出演者'}]},
  {stageName:'第二会場',startStage:'2026-12-14T08:00:00Z'},
  {isDeleted:true,startStage:'2026-12-14T09:00:00Z'}
]};
const result=parse(wrap({__superjsonProps:{json:{eventDetail:detail}}}),'https://ticketdive.com/event/test');
assert.equal(result.length,2);
assert.equal(result[0].date,'2026-12-14');
assert.equal(result[0].start,'01:00');
assert.equal(result[0].open,'00:40');
assert.equal(result[0].artists,'出演者');
assert.equal(result[0].detail,detail.event.detail);
assert.equal(result[1].open,'');
assert.equal(result[1].venue,'第二会場');
assert.deepEqual(parse(wrap({eventDetail:detail}),'https://ticketdive.com/event/test'),result);
assert.throws(()=>parse('<html>error</html>',''));
assert.throws(()=>parse(wrap({eventDetail:{}}),''));
console.log('Parser tests passed');

const fs = require('node:fs');
const {JSDOM} = require('jsdom');
const {sourceURL, fieldKey, fieldValues, japanTime, parseDocument} = require('./eventernote-ticketdive.user.js');
const dom = new JSDOM('');
global.DOMParser = dom.window.DOMParser;
const documentOf = html => new DOMParser().parseFromString(html, 'text/html');
for (const [name, key] of Object.entries({
  'event[date(1i)]':'year', 'event[date(2i)]':'month', 'event[date(3i)]':'day',
  'event[open_time(4i)]':'openHour', 'event[start_time(5i)]':'startMinute',
  'event[end_time(4i)]':'endHour', 'event_date':'date', 'event[title]':'title',
  'event[name]':'title', 'event[url]':'url', 'event[detail]':'detail', 'open_hour':'openHour'
})) assert.equal(fieldKey({name}), key, name);
assert.equal(fieldKey({name:'event_date',id:'event_date',labels:[{textContent:'開催日'}]}),'date');
assert.equal(fieldKey({name:'attendee_count'}),'');
assert.equal(fieldValues({date:'',open:'',start:''}).month,undefined);
assert.equal(fieldValues({date:'2026-12-14',open:'00:00'}).openHour,'00');
assert.equal(japanTime('2026-12-14T17:00:00'),'2026-12-14T17:00');
assert.equal(japanTime('2026-12-14'),'2026-12-14');
assert.equal(sourceURL('https://t.livepocket.jp/e/a_b-1?x=1#ticket'),'https://t.livepocket.jp/e/a_b-1');
for (const url of ['http://tiget.net/events/1','https://evil.test/events/1','https://tiget.net.evil.test/events/1','https://tiget.net/events/1/tickets','https://a:b@tiget.net/events/1']) assert.throws(()=>sourceURL(url));

const ld = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g,'\\u003c')}</script>`;
const base = {'@type':'MusicEvent',name:'テスト &amp; LIVE',startDate:'2026-12-14T18:00:00+09:00',location:{name:'会場'},performer:[{name:'出演A'},{name:'出演B'}],description:'OPEN 17:30 / START 18:00 / END 20:00'};
for (const url of ['https://tiget.net/events/123','https://livepocket.jp/e/example','https://ticketvillage.jp/events/123']) {
  const [ev] = parse(ld({'@graph':[base]}),url);
  assert.equal(ev.title,'テスト & LIVE');
  assert.equal(ev.date,'2026-12-14'); assert.equal(ev.open,'17:30'); assert.equal(ev.start,'18:00'); assert.equal(ev.end,'20:00');
  assert.equal(ev.artists,'出演A、出演B'); assert.equal(ev.venue,'会場');
}
const [tiget] = parse(ld({...base,startDate:'2026-12-14T17:30:00+09:00',description:'時刻未定'}),'https://tiget.net/events/123');
assert.equal(tiget.start,'', 'TIGET startDate must not be mistaken for show-start');
const [multi] = parse(ld({...base,description:'2026年12月14日 OPEN 17:00 START 18:00\n2026年12月15日 OPEN 12:00 START 13:00'}),'https://tiget.net/events/123');
assert.equal(multi.start,''); assert(multi.warning);
const [markup] = parse(ld({...base,description:'<p>OPEN 17:30</p><script>alert(1)</script><p>START 18:00</p>'}),'https://tiget.net/events/123');
assert(!markup.detail.includes('alert')); assert.equal(markup.start,'18:00');
const [semantic] = parse('<main><h1>DOM event</h1><dl><dt>開催日</dt><dd>2026年12月14日</dd><dt>開場時間</dt><dd>17:30</dd><dt>開演時間</dt><dd>18:00</dd><dt>会場</dt><dd>ROCKTOWN</dd><dt>出演者</dt><dd>A、B</dd></dl></main>','https://livepocket.jp/e/example');
assert.equal(semantic.open,'17:30'); assert.equal(semantic.start,'18:00'); assert.equal(semantic.venue,'ROCKTOWN');
assert.throws(()=>parse('<main><h1>Verify you are human</h1></main>','https://livepocket.jp/e/example'));

// TimeTree's real example is all-day: do not turn midnight into show times.
const timeTreeURL='https://timetreeapp.com/public_calendars/kirafore_info/events/3129807738542684098';
const timeTreeHTML=fs.readFileSync('./fixtures/timetree-event.html','utf8');
const [timeTree]=parse(timeTreeHTML,timeTreeURL);
assert.equal(timeTree.title,'🇰🇷①Astra Live');
assert.equal(timeTree.date,'2027-01-23');
assert.equal(timeTree.open,''); assert.equal(timeTree.start,''); assert.equal(timeTree.end,'');
assert.equal(timeTree.venue,''); assert.equal(timeTree.artists,'');
assert.equal(timeTree.url,timeTreeURL); assert(timeTree.warning.includes('全天'));
assert.equal(sourceURL(timeTreeURL+'?from=share#details'),timeTreeURL);
for(const url of ['https://timetreeapp.com/public_calendars/kirafore_info', 'https://timetreeapp.com/public_calendars/kirafore_info/events/not-an-id', timeTreeURL+'/edit', timeTreeURL.replace('timetreeapp.com','timetreeapp.com.evil.test')]) assert.throws(()=>sourceURL(url));
const timeTreeState=JSON.parse(documentOf(timeTreeHTML).getElementById('react-data').textContent);
const timeTreePage=event=>'<script id="react-data" type="application/json">'+JSON.stringify({...timeTreeState,public_event:{...timeTreeState.public_event,...event}}).replace(/</g,'\\u003c')+'</script>';
const [timedTree]=parse(timeTreePage({all_day:false,start_at:Date.parse('2027-01-22T16:00:00Z'),end_at:Date.parse('2027-01-22T17:00:00Z'),overview:'<p>OPEN 00:40 / START 01:00</p><p>【出演】テスト出演者</p>',location_name:'テスト会場'}),timeTreeURL);
assert.equal(timedTree.date,'2027-01-23'); assert.equal(timedTree.open,'00:40'); assert.equal(timedTree.start,'01:00'); assert.equal(timedTree.end,'02:00');
assert.equal(timedTree.venue,'テスト会場'); assert.equal(timedTree.artists,'テスト出演者');
const [dayTree]=parse(timeTreePage({start_at:Date.parse('2027-01-22T15:00:00Z'),end_at:Date.parse('2027-01-22T15:00:00Z'),start_timezone:'Asia/Tokyo'}),timeTreeURL);
assert.equal(dayTree.date,'2027-01-23'); assert.equal(dayTree.start,'');
const [multiTree]=parse(timeTreePage({overview:'1部 OPEN 12:00 START 13:00\n2部 OPEN 17:00 START 18:00'}),timeTreeURL);
assert.equal(multiTree.start,''); assert(multiTree.warning);
assert.throws(()=>parse(timeTreePage({id:'3129807738542684099'}),timeTreeURL));
assert.throws(()=>parse(timeTreePage({start_at:'unknown'}),timeTreeURL));
assert.throws(()=>parse('<h1>Private calendar</h1>',timeTreeURL));
const [pairedTree]=parse(timeTreePage({overview:'開場／開演 １６：４０／１７：００'}),timeTreeURL);
assert.equal(pairedTree.open,'16:40'); assert.equal(pairedTree.start,'17:00');
const [mixedTree]=parse(timeTreePage({overview:'1部 OPEN / START 12:00 / 13:00\n2部 START 18:00'}),timeTreeURL);
assert.equal(mixedTree.open,''); assert.equal(mixedTree.start,'');
const [overnightTree]=parse(timeTreePage({all_day:false,start_at:Date.parse('2027-01-23T14:00:00Z'),end_at:Date.parse('2027-01-23T16:00:00Z')}),timeTreeURL);
assert.equal(overnightTree.start,'23:00'); assert.equal(overnightTree.end,''); assert(overnightTree.warning.includes('跨日'));
assert.throws(()=>parse(timeTreePage({start_timezone:null}),timeTreeURL));
console.log('TimeTree public-event, all-day and timezone tests passed');

// Exercise the actual userscript handlers against a representative Rails form.
const source = fs.readFileSync('./eventernote-ticketdive.user.js','utf8');
const form = `<form><input name="event[name]"><select name="event[date(1i)]"><option></option><option>2026</option></select><select name="event[date(2i)]"><option></option><option value="12">12月</option></select><select name="event[date(3i)]"><option></option><option value="14">14日</option></select><select name="event[open_time(4i)]"><option></option><option value="0">0時</option></select><select name="event[open_time(5i)]"><option></option><option value="40">40分</option></select><input type="time" name="start_time"><input name="event[url]"><textarea name="event[detail]"></textarea><button type="submit">Submit</button></form>`;
const ui = new JSDOM(form,{url:'https://www.eventernote.com/events/add',runScripts:'outside-only'});
let submitted = false, changes = 0, removed = false;
ui.window.document.querySelector('form').onsubmit = e => { submitted=true; e.preventDefault(); };
ui.window.document.querySelector('form').addEventListener('change',()=>changes++);
ui.window.GM_getValue = ()=>({events:result,savedAt:Date.now()});
ui.window.GM_deleteValue = ()=>{removed=true;};
ui.window.eval(source);
const fill = [...ui.window.document.querySelectorAll('button')].find(b=>b.textContent.startsWith('填写所选字段'));
assert(fill); await fill.onclick();
const controls = ui.window.document.querySelector('form').elements;
assert.equal(controls.namedItem('event[name]').value,'テスト');
assert.equal(controls.namedItem('event[date(1i)]').value,'2026');
assert.equal(controls.namedItem('event[date(2i)]').value,'12');
assert.equal(controls.namedItem('event[date(3i)]').value,'14');
assert.equal(controls.namedItem('event[open_time(4i)]').value,'0');
assert.equal(controls.namedItem('event[open_time(5i)]').value,'40');
assert.equal(controls.namedItem('start_time').value,'01:00');
assert.equal(controls.namedItem('event[detail]').value,detail.event.detail);
assert.equal(submitted,false); assert(changes>=9); assert(removed);
controls.namedItem('event[name]').value='手动输入'; await fill.onclick();
assert.equal(controls.namedItem('event[name]').value,'手动输入');
assert(ui.window.document.querySelector('[role=status]').textContent.includes('已有内容'));
const sourcePage = new JSDOM(ld(base),{url:'https://tiget.net/events/123',runScripts:'outside-only'});
let saved;
sourcePage.window.GM_setValue = (key,value)=>{saved=value;};
sourcePage.window.eval(source);
sourcePage.window.document.querySelector('button').click();
assert.equal(saved.events[0].start,'18:00');
assert.equal(sourcePage.window.document.querySelector('a').href,'https://www.eventernote.com/events/add');
const treePage=new JSDOM(timeTreeHTML,{url:timeTreeURL,runScripts:'outside-only'});
let treeSaved;
treePage.window.GM_setValue=(key,value)=>{treeSaved=value;};
treePage.window.eval(source);
treePage.window.document.querySelector('button').click();
assert.equal(treeSaved.events[0].date,'2027-01-23'); assert.equal(treeSaved.events[0].start,'');
const treeForm=new JSDOM(fs.readFileSync('./fixtures/eventernote-add.html','utf8'),{url:'https://www.eventernote.com/events/add',runScripts:'outside-only'});
let treeSubmitted=false;
treeForm.window.GM_getValue=()=>null; treeForm.window.GM_deleteValue=()=>{};
treeForm.window.GM_xmlhttpRequest=request=>{assert.equal(request.anonymous,true);assert.equal(request.url,timeTreeURL);request.onload({status:200,responseText:timeTreeHTML,finalUrl:timeTreeURL});};
treeForm.window.document.querySelector('form').onsubmit=e=>{treeSubmitted=true;e.preventDefault();};
treeForm.window.eval(source);
treeForm.window.document.querySelector('input[type=url]').value=timeTreeURL;
[...treeForm.window.document.querySelectorAll('button')].find(b=>b.textContent==='解析链接').click();
await [...treeForm.window.document.querySelectorAll('button')].find(b=>b.textContent.startsWith('填写所选字段')).onclick();
assert.equal(treeForm.window.document.querySelector('[name=event_name]').value,'🇰🇷①Astra Live');
assert.equal(treeForm.window.document.querySelector('#date_year').value,'2027');
assert.equal(treeForm.window.document.querySelector('#date_month').value,'1');
assert.equal(treeForm.window.document.querySelector('#date_day').value,'23');
assert.equal(treeForm.window.document.querySelector('[name=link]').value,timeTreeURL);
for(const id of ['open_time_hour','start_time_hour','end_time_hour'])assert.equal(treeForm.window.document.getElementById(id).value,'');
assert.equal(treeForm.window.document.querySelector('#actor_ids').value,''); assert.equal(treeSubmitted,false);
console.log('Platform, field mapping and userscript interaction tests passed');
assert.equal(japanTime('2026-02-30T18:00:00+09:00'),'');
assert.equal(japanTime('2026-02-30'),'');
const [range] = parse('<main><h1>X</h1><div>2026年12月14日〜15日 OPEN 17:00 START 18:00</div></main>','https://ticketvillage.jp/events/123');
assert(range.warning); assert.equal(range.open,''); assert.equal(range.start,'');
const [sameDay] = parse(ld({...base,description:'1部 OPEN 12:00 START 13:00\n2部 OPEN 17:00 START 18:00'}),'https://tiget.net/events/123');
assert(sameDay.warning); assert.equal(sameDay.start,'');
const [rawBreaks] = parse('<h1>Site header</h1><h1 class="pg-event__header__title">Actual title</h1><script type="application/ld+json">{"@type":"Event","name":"Actual title","startDate":"2026-12-14T17:00:00+09:00","description":"OPEN 17:00\nSTART 18:00"}</script>','https://tiget.net/events/123');
assert.equal(rawBreaks.title,'Actual title'); assert.equal(rawBreaks.start,'18:00');
console.log('Invalid dates, ambiguous sessions and real TIGET markup regressions passed');

const real = new JSDOM('<form action="/events/search"><input name="keyword" placeholder="声優やイベント名を入力"></form>' + fs.readFileSync('./fixtures/eventernote-add.html','utf8'), {url:'https://www.eventernote.com/events/add',runScripts:'outside-only'});
const rd=real.window.document;
real.window.GM_getValue=()=>({events:[result[0]],savedAt:Date.now()});
real.window.GM_deleteValue=()=>{};
rd.querySelector('#open_time_hour').addEventListener('change',()=>{
  if(!rd.querySelector('#start_time_hour').value)rd.querySelector('#start_time_hour').value='01';
  if(!rd.querySelector('#end_time_hour').value)rd.querySelector('#end_time_hour').value='04';
  for(const id of ['open_time_minute','start_time_minute','end_time_minute'])if(!rd.getElementById(id).value)rd.getElementById(id).value='00';
});
rd.querySelector('#start_time_hour').addEventListener('change',()=>{rd.querySelector('#end_time_hour').value='05';});
for(const [kind, name, id] of [['places','会場','123'],['actors','出演者','456']]) {
  rd.getElementById(kind+'_suggest').addEventListener('keyup',()=>{
    const li=rd.createElement('li');li.id='suggest_'+(kind==='places'?'place':'actor')+'_'+id;
    li.textContent=kind==='places'?'LIVE HOUSE＆CLUB '+name+'(カイジョウ)':name;const span=rd.createElement('span');span.textContent='追加する';li.append(span);
    li.onclick=()=>{
      if(kind==='places')rd.getElementById('places_list').add(new real.window.Option(name,id,true,true));
      else {
        rd.getElementById('actor_ids').value=id;
        const selected=rd.createElement('li');selected.id='actor_'+id;selected.textContent=name;rd.getElementById('selected_actors').append(selected);
      }
      li.remove();rd.getElementById(kind+'_suggest').value='';
    };
    rd.getElementById(kind+'_search_result').append(li);
  });
}
real.window.eval(source);
const realFill=[...rd.querySelectorAll('button')].find(b=>b.textContent.startsWith('填写所选字段'));
await realFill.onclick();
assert.equal(rd.querySelector('[name=event_name]').value,result[0].title);
assert.equal(rd.querySelector('[name=link]').value,result[0].url);
assert.equal(rd.querySelector('#date_day').value,'14');
assert.equal(rd.querySelector('#open_time_hour').value,'00');
assert.equal(rd.querySelector('#open_time_minute').value,'40');
assert.equal(rd.querySelector('#start_time_hour').value,'01');
assert.equal(rd.querySelector('#start_time_minute').value,'00');
assert.equal(rd.querySelector('#end_time_hour').value,'','Site-generated end time must be removed');
assert.equal(rd.querySelector('#end_time_minute').value,'');
assert.equal(rd.querySelector('#places_list').value,'123');
assert.equal(rd.querySelector('#actor_ids').value,'456');
console.log('Captured Eventernote form, native association and time-side-effect tests passed');

})().catch(error => { console.error(error); process.exitCode=1; });
