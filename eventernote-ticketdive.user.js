// ==UserScript==
// @name         Eventernote TicketDive Importer
// @namespace    eventernote-ticketdive-importer
// @version      0.1.1
// @homepageURL  https://github.com/wr786/eventernote-ticketdive-importer
// @supportURL   https://github.com/wr786/eventernote-ticketdive-importer/issues
// @updateURL    https://raw.githubusercontent.com/wr786/eventernote-ticketdive-importer/main/eventernote-ticketdive.meta.js
// @downloadURL  https://raw.githubusercontent.com/wr786/eventernote-ticketdive-importer/main/eventernote-ticketdive.user.js
// @description  粘贴 TicketDive 链接，解析并辅助填写 Eventernote；提交前人工核对。
// @match        https://www.eventernote.com/events/add*
// @match        https://www.eventernote.com/events/*/edit*
// @grant        GM_xmlhttpRequest
// @connect      ticketdive.com
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  function parse(html, url) {
    const match = html.match(/<script\b(?=[^>]*\bid=["']__NEXT_DATA__["'])[^>]*>([\s\S]*?)<\/script>/i);
    if (!match) throw Error('未找到 TicketDive 数据，页面结构可能发生变化。');
    const props = JSON.parse(match[1]).props?.pageProps;
    const data = props?.__superjsonProps?.json?.eventDetail || props?.eventDetail;
    if (!data?.event?.name || !data.stages?.length) throw Error('缺少活动名称或场次数据。');
    const local = value => {
      if (!value || !Number.isFinite(Date.parse(value))) return '';
      return new Date(Date.parse(value) + 9 * 3600000).toISOString().slice(0,16);
    };
    return data.stages.filter(s => !s.isDeleted).map(s => ({
      title: data.event.name, venue: s.venue?.name || s.stageName || '',
      date: local(s.startStage).slice(0,10), open: local(s.openVenue).slice(11),
      start: local(s.startStage).slice(11), artists: (s.artists || []).map(a => a.name).join('、'),
      url, detail: data.event.detail || ''
    }));
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { parse }; return; }

  const root = document.createElement('section');
  root.style.cssText = 'margin:16px;padding:16px;border:2px solid #4671b9;background:#fff;color:#222;position:relative;z-index:10;font:14px/1.6 sans-serif';
  const heading = document.createElement('strong'); heading.textContent = 'TicketDive → Eventernote 导入'; root.append(heading);
  const input = document.createElement('input'); input.type = 'url'; input.placeholder = 'https://ticketdive.com/event/…'; input.style.cssText='display:block;width:95%;margin:10px 0'; root.append(input);
  const load = document.createElement('button'); load.type='button'; load.textContent='解析链接'; root.append(load);
  const status = document.createElement('p'); root.append(status);
  const result = document.createElement('div'); root.append(result);
  (document.querySelector('main') || document.body).prepend(root);
  const fields = () => [...document.querySelectorAll('input,textarea,select')].filter(e => !root.contains(e) && !['hidden','submit','button','password','checkbox','radio'].includes(e.type));
  function label(e) {
    return [e.name,e.id,e.placeholder,...[...(e.labels || [])].map(l=>l.textContent)].filter(Boolean).join(' ');
  }
  function set(e,value) {
    if (e.tagName === 'SELECT') {
      const option = [...e.options].find(o=>o.value===value || o.textContent.trim()===value || (value !== '' && /^\d+$/.test(value) && /^\d+\D*$/.test(o.textContent.trim()) && Number(o.textContent.replace(/\D/g,''))===Number(value)));
      if (!option) throw Error('下拉选项不匹配：'+value);
      e.value=option.value;
    } else {
      const proto = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto,'value').set.call(e,value);
    }
    e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function preview(events) {
    result.replaceChildren();
    const stage = document.createElement('select'); events.forEach((ev,i)=>stage.add(new Option(`${ev.date} ${ev.start} ${ev.venue}`,String(i)))); result.append(stage);
    const panel = document.createElement('div'); result.append(panel);
    function draw() {
      panel.replaceChildren(); const ev=events[Number(stage.value)];
      const note=document.createElement('p'); note.textContent='日本时间。会场和出演者请在站内搜索并选中关联条目；脚本不写入隐藏 ID，也不会自动提交。已有值的字段会跳过。';panel.append(note);
      const controls=[];
      const values={title:ev.title,date:ev.date,year:ev.date.slice(0,4),month:String(Number(ev.date.slice(5,7))),day:String(Number(ev.date.slice(8,10))),open:ev.open,openHour:ev.open.slice(0,2),openMinute:ev.open.slice(3),start:ev.start,startHour:ev.start.slice(0,2),startMinute:ev.start.slice(3),url:ev.url,detail:ev.detail};
      const patterns={title:/event.*(?:name|title)|イベント名|公演名/i,date:/^(?:event_)?date$|開催日$/i,year:/year|開催年/i,month:/month/i,day:/(?:^|_)day$/i,open:/^open(?:_time)?$|開場時間/i,openHour:/open.*hour/i,openMinute:/open.*min/i,start:/^start(?:_time)?$|開演時間/i,startHour:/start.*hour/i,startMinute:/start.*min/i,url:/url|公式サイト/i,detail:/detail|description|概要|備考|詳細/i};
      for(const [key,value] of Object.entries(values)) {
        if(!value)continue;
        const row=document.createElement('div'); const caption=document.createElement('span');caption.textContent=key+' → ';row.append(caption);
        const select=document.createElement('select'); select.add(new Option('不填写 / 选择目标字段',''));
        const available=fields(); available.forEach((f,i)=>select.add(new Option(label(f)||`${f.tagName} ${i}`,String(i))));
        const matches=available.map((f,i)=>patterns[key].test(label(f))?i:-1).filter(i=>i>=0);
        if(matches.length===1)select.value=String(matches[0]); row.append(select);
        const edit=document.createElement(key==='detail'?'textarea':'input');edit.value=value;edit.style.cssText='display:block;width:95%;margin:4px 0 10px';row.append(edit); panel.append(row);controls.push({select,edit,available,key});
      }
      const refs=document.createElement('p'); refs.textContent=`会场：${ev.venue}　出演：${ev.artists}`;panel.append(refs);
      const fill=document.createElement('button');fill.type='button';fill.textContent='填写所选字段（不提交）';panel.append(fill);
      fill.onclick=()=>{
        let done=0; const issues=[]; const used=new Set();
        for(const c of controls){if(c.select.value==='')continue; const target=c.available[Number(c.select.value)];
          if(used.has(target)){issues.push(c.key+'：目标字段重复');continue;}used.add(target);
          if(target.value && target.tagName!=='SELECT'){issues.push(c.key+'：已有内容，已跳过');continue;}
          try{set(target,c.edit.value);done++;}catch(e){issues.push(c.key+'：'+e.message);}
        }
        status.textContent=`已填写 ${done} 项。请核对日期、时间和关联条目，再自行提交。${issues.join('；')}`;
      };
    }
    stage.onchange=draw;draw();
  }
  load.onclick=()=>{
    let url;try { url=new URL(input.value.trim()); if(url.protocol!=='https:' || url.hostname!=='ticketdive.com' || !/^\/event\/[^/]+\/?$/.test(url.pathname))throw Error();url.search='';url.hash=''; }catch {status.textContent='请输入有效的 https://ticketdive.com/event/… 链接。';return;}
    load.disabled=true;status.textContent='正在读取…';result.replaceChildren();
    GM_xmlhttpRequest({method:'GET',url:url.href,anonymous:true,timeout:20000,
      onload:r=>{load.disabled=false;try{if(r.status!==200)throw Error('HTTP '+r.status);const events=parse(r.responseText,url.href);if(!events.length)throw Error('没有可导入的场次');preview(events);status.textContent=`解析到 ${events.length} 个场次，请核对并选择字段。`;}catch(e){status.textContent=e.message;}},
      onerror:()=>{load.disabled=false;status.textContent='读取失败，请检查网络和油猴跨域权限。';},
      ontimeout:()=>{load.disabled=false;status.textContent='请求超时，请重试。';}
    });
  };
})();
