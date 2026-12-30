// ==UserScript==
// @name         Eventernote Importer
// @namespace    eventernote-ticketdive-importer
// @version      0.2.7
// @homepageURL  https://github.com/wr786/eventernote-importer
// @supportURL   https://github.com/wr786/eventernote-importer/issues
// @updateURL    https://raw.githubusercontent.com/wr786/eventernote-importer/main/eventernote-ticketdive.meta.js
// @downloadURL  https://raw.githubusercontent.com/wr786/eventernote-importer/main/eventernote-ticketdive.user.js
// @description  支持 TicketDive / TIGET / LivePocket / Ticket Village / TimeTree；解析、核对并填写 Eventernote。
// @match        https://www.eventernote.com/events/add*
// @match        https://www.eventernote.com/events/*/edit*
// @match        https://eventernote.com/events/add*
// @match        https://eventernote.com/events/*/edit*
// @match        https://ticketdive.com/event/*
// @match        https://tiget.net/events/*
// @match        https://livepocket.jp/e/*
// @match        https://t.livepocket.jp/e/*
// @match        https://ticketvillage.jp/events/*
// @match        https://timetreeapp.com/public_calendars/*/events/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @connect      ticketdive.com
// @connect      tiget.net
// @connect      livepocket.jp
// @connect      t.livepocket.jp
// @connect      ticketvillage.jp
// @connect      timetreeapp.com
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  function parseTicketDive(html, url) {
    const match = html.match(/<script\b(?=[^>]*\bid=["']__NEXT_DATA__["'])[^>]*>([\s\S]*?)<\/script>/i);
    if (!match) throw Error('未找到 TicketDive 数据，页面结构可能发生变化。');
    const props = JSON.parse(match[1]).props?.pageProps;
    const data = props?.__superjsonProps?.json?.eventDetail || props?.eventDetail;
    if (!data?.event?.name || !data.stages?.length) throw Error('缺少活动名称或场次数据。');
    const local = japanTime;
    return data.stages.filter(s => !s.isDeleted).map(s => ({
      title: data.event.name, venue: s.venue?.name || s.stageName || '',
      date: local(s.startStage || s.openVenue).slice(0,10), open: local(s.openVenue).slice(11),
      start: local(s.startStage).slice(11), end: local(s.endStage).slice(11), artists: (s.artists || []).map(a => a.name).join('、'),
      url, detail: data.event.detail || ''
    }));
  }
  const platforms = {
    'ticketdive.com': /^\/event\/[^/]+\/?$/,
    'tiget.net': /^\/events\/\d+\/?$/,
    'livepocket.jp': /^\/e\/[\w-]+\/?$/,
    't.livepocket.jp': /^\/e\/[\w-]+\/?$/,
    'ticketvillage.jp': /^\/events\/\d+\/?$/,
    'timetreeapp.com': /^\/public_calendars\/[\w-]+\/events\/\d+\/?$/
  };
  function sourceURL(value) {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !platforms[url.hostname]?.test(url.pathname)) {
      throw Error('请输入 TicketDive、TIGET、LivePocket、Ticket Village 或 TimeTree 公开活动的详情链接。');
    }
    url.search = ''; url.hash = '';
    return url.href;
  }
  function validDate(value) {
    const stamp = Date.parse(value + 'T00:00:00Z');
    return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === value;
  }
  function japanTime(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value) || !validDate(value.slice(0,10))) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : value + '+09:00';
    if (!Number.isFinite(Date.parse(normalized))) return '';
    return new Date(Date.parse(normalized) + 9 * 3600000).toISOString().slice(0,16);
  }
  function fieldKey(field) {
    const ids = [field.name, field.id].filter(Boolean).join(' ').toLowerCase();
    const part = ids.match(/(?:\(|_)([1-5])i\)?(?:\]|\b)/)?.[1];
    const time = /(?:^|[^a-z])open(?:[^a-z]|$)/.test(ids) ? 'open' : /(?:^|[^a-z])start(?:[^a-z]|$)/.test(ids) ? 'start' : /(?:^|[^a-z])(?:end|finish)(?:[^a-z]|$)/.test(ids) ? 'end' : '';
    if (part) {
      if (time) return part === '4' ? time + 'Hour' : part === '5' ? time + 'Minute' : '';
      if (/date/.test(ids)) return {1:'year',2:'month',3:'day'}[part] || '';
    }
    const tokens = ids.replace(/[^a-z0-9]+/g, '_');
    if (time && /hour/.test(tokens)) return time + 'Hour';
    if (time && /min/.test(tokens)) return time + 'Minute';
    if (time && /time|open|start|end|finish/.test(tokens)) return time;
    if (/(?:^|_)year(?:_|$)/.test(tokens)) return 'year';
    if (/(?:^|_)month(?:_|$)/.test(tokens)) return 'month';
    if (/(?:^|_)day(?:_|$)/.test(tokens)) return 'day';
    if (/(?:^|_)(?:event_)?date(?:_|$)/.test(tokens)) return 'date';
    if (/(?:^|_)(?:event_name|event_title|title)(?:_|$)/.test(tokens)) return 'title';
    if (/(?:^|_)(?:url|link|website|official_url)(?:_|$)/.test(tokens)) return 'url';
    if (/detail|description|note/.test(tokens)) return 'detail';
    const text = [field.placeholder, ...Array.from(field.labels || [], l => l.textContent)].filter(Boolean).join(' ');
    if (/イベント名|公演名/.test(text)) return 'title';
    if (/開催日/.test(text) && field.type === 'date') return 'date';
    if (field.type === 'time' && /開場/.test(text)) return 'open';
    if (field.type === 'time' && /開演/.test(text)) return 'start';
    if (field.type === 'time' && /終演/.test(text)) return 'end';
    if (/公式サイト|関連URL/.test(text)) return 'url';
    if (/詳細|備考|概要/.test(text)) return 'detail';
    return '';
  }
  function fieldValues(ev) {
    const values = {title:ev.title, date:ev.date, url:ev.url, detail:ev.detail};
    if (ev.date) Object.assign(values, {year:ev.date.slice(0,4), month:String(Number(ev.date.slice(5,7))), day:String(Number(ev.date.slice(8,10)))});
    for (const key of ['open','start','end']) {
      if (ev[key]) Object.assign(values, {[key]:ev[key], [key+'Hour']:ev[key].slice(0,2), [key+'Minute']:ev[key].slice(3)});
    }
    return values;
  }
  function parse(html, url) {
    url = sourceURL(url);
    if (new URL(url).hostname === 'ticketdive.com') return parseTicketDive(html, url);
    if (typeof DOMParser === 'undefined') throw Error('此平台需要浏览器 DOMParser。');
    return parseDocument(new DOMParser().parseFromString(html, 'text/html'), url);
  }
  function parseDocument(doc, url) {
    url = sourceURL(url);
    if (new URL(url).hostname === 'ticketdive.com') return parseTicketDive(doc.documentElement.outerHTML, url);
    const text = node => {
      if (!node) return '';
      const copy = node.cloneNode(true);
      copy.querySelectorAll('script,style,noscript,iframe').forEach(n => n.remove());
      copy.querySelectorAll('br').forEach(n => n.replaceWith('\n'));
      copy.querySelectorAll('p,div,dl,dt,dd,li,h1,h2,h3').forEach(n => n.append('\n'));
      return copy.textContent.replace(/\r/g,'').replace(/[ \t]+/g,' ').replace(/\n[ \t]+/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
    };
    // Decode remote markup in an inert document; never attach it to the live page.
    const plain = value => text(new DOMParser().parseFromString(String(value || ''), 'text/html').body);
    const records = [];
    function collect(data) {
      if (Array.isArray(data)) return data.forEach(collect);
      if (!data || typeof data !== 'object') return;
      const types = [].concat(data['@type'] || []);
      if (!data.subEvent && types.some(t => /^(?:Event|MusicEvent|Festival)$/.test(t))) records.push(data);
      if (data['@graph']) collect(data['@graph']);
      if (data.subEvent) collect(data.subEvent);
    }
    doc.querySelectorAll('script[type="application/ld+json"]').forEach(node => {
      try {
        // TIGET emits literal line breaks inside JSON-LD description strings.
        const json = node.textContent.replace(/"(?:\\.|[^"\\])*"/g, value => value.replace(/[\u0000-\u001f]/g, ch => JSON.stringify(ch).slice(1,-1)));
        collect(JSON.parse(json));
      } catch { /* Other site metadata may not be JSON. */ }
    });
    const section = doc.querySelector('.pg-event__detail__description, #event_detail, .event_detail, [itemprop="description"]');
    const body = text(section || doc.querySelector('main, article, #content') || doc.body);
    const pageText = text(doc.querySelector('main, article, #content') || doc.body);
    function labelled(pattern) {
      for (const node of doc.querySelectorAll('dt,th,.pg-event__detail__title')) {
        if (pattern.test(text(node))) return text(node.nextElementSibling);
      }
      return '';
    }
    const dateText = labelled(/^開催日$|^日程$/) || text(doc.querySelector('[itemprop=\"startDate\"]'));
    const fallbackTitle = text(doc.querySelector('h1.pg-event__header__title') || doc.querySelector('h1'));
    const line = pattern => pageText.split('\n').map(v => v.trim()).find(v => pattern.test(v)) || '';
    function named(pattern, source = body) {
      const lines = source.split('\n').map(v => v.trim()).filter(Boolean);
      const index = lines.findIndex(v => pattern.test(v));
      if (index < 0) return '';
      const value = lines[index].replace(pattern,'').trim();
      return value || lines[index+1] || '';
    }
    function clock(value, pattern) {
      const before = value.match(new RegExp('(?:' + pattern + ')[ \t:：]*([0-2]?\\d[:：][0-5]\\d)', 'i'));
      const after = value.match(new RegExp('([0-2]?\\d[:：][0-5]\\d)[ \t]*(?:' + pattern + ')', 'i'));
      const found = before?.[1] || after?.[1] || '';
      if (found && Number(found.split(/[:：]/)[0]) > 23) return '';
      return found ? found.replace('：',':').padStart(5,'0') : '';
    }
    const dated = value => {
      const m = value.match(/(20\d{2})[年./-]\s*(\d{1,2})[月./-]\s*(\d{1,2})/);
      const date = m ? `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}` : '';
      return validDate(date) ? date : '';
    };
    if (new URL(url).hostname === 'timetreeapp.com') {
      const node = doc.getElementById('react-data');
      if (!node) throw Error('未找到 TimeTree 公开活动数据，请确认活动公开且链接有效。');
      const state = JSON.parse(node.textContent);
      const event = state.public_event;
      const [, calendar, id] = new URL(url).pathname.match(/^\/public_calendars\/([^/]+)\/events\/(\d+)/);
      if (!event || event.id !== id || typeof event.title !== 'string' || !event.title.trim() ||
          (state.public_calendar?.alias_code && state.public_calendar.alias_code !== calendar)) {
        throw Error('TimeTree 活动数据与链接不匹配。');
      }
      if (typeof event.start_at !== 'number' || !Number.isFinite(new Date(event.start_at).getTime()) || typeof event.all_day !== 'boolean') {
        throw Error('TimeTree 缺少有效的活动日期。');
      }
      const allDay = event.all_day;
      if (allDay && (typeof event.start_timezone !== 'string' || !event.start_timezone)) throw Error('TimeTree 全天日程缺少日期时区。');
      const startLocal = japanTime(new Date(event.start_at).toISOString());
      const endLocal = typeof event.end_at === 'number' && Number.isFinite(new Date(event.end_at).getTime()) && event.end_at > event.start_at
        ? japanTime(new Date(event.end_at).toISOString()) : '';
      // All-day dates belong to the source timezone, not the computer's timezone or JST.
      const calendarDate = allDay ? new Intl.DateTimeFormat('sv-SE', {timeZone:event.start_timezone, year:'numeric', month:'2-digit', day:'2-digit'}) : null;
      const date = allDay ? calendarDate.format(event.start_at) : startLocal.slice(0,10);
      const detail = plain(event.overview);
      const timing = detail.normalize('NFKC');
      const pairPattern = /(?:OPEN|開場)\s*\/\s*(?:START|開演)\s*[:：]?\s*([0-2]?\d:[0-5]\d)\s*\/\s*([0-2]?\d:[0-5]\d)/gi;
      const pairs = [...timing.matchAll(pairPattern)];
      const starts = [...timing.replace(pairPattern,'').matchAll(/(?:START|開演)[ \t:：]*([0-2]?\d:[0-5]\d)|([0-2]?\d:[0-5]\d)[ \t]*開演/gi)].map(m => m[1] || m[2]);
      const multi = new Set([...pairs.map(m => m[2]), ...starts]).size > 1;
      const endDate = endLocal ? allDay ? calendarDate.format(event.end_at) : endLocal.slice(0,10) : '';
      const crossDay = endDate && endDate !== date;
      const open = multi ? '' : pairs.length ? clock('OPEN '+pairs[0][1], 'OPEN') : clock(timing, 'OPEN|開場(?:時間)?');
      const start = multi ? '' : pairs.length ? clock('START '+pairs[0][2], 'START') : clock(timing, 'START|開演(?:時間)?') || (allDay ? '' : startLocal.slice(11));
      const end = multi || crossDay ? '' : clock(timing, 'END|終演(?:時間)?') || (allDay ? '' : endLocal.slice(11));
      return [{
        title:event.title.trim(), date, open, start, end,
        venue:plain(event.location_name || event.location?.title) || named(/^[■◆◼︎【\s]*会場[】\s:：]*/, detail),
        artists:named(/^[■◆◼︎【\s]*(?:出演者|出演)[】\s:：]*/, detail),
        url, detail,
        warning:[
          allDay && !open && !start && !end ? 'TimeTree 全天日程：未提供明确时间，请按活动原文或图片补充。' : '',
          multi ? '检测到多场次信息，时间未自动选择，请核对场次。' : '',
          crossDay ? 'TimeTree 日程跨日，终演时间未填写，请核对日期及终演。' : '',
          !allDay ? 'TimeTree 日程起止时间已转换为日本时间，请核对是否为开演和终演。' : ''
        ].filter(Boolean).join(' ')
      }];
    }
    const sources = records.length ? records : [{}];
    const events = sources.map(data => {
      const detail = data.description ? plain(data.description) : body;
      const timing = labelled(/^時間$|^開場.*開演$/) || detail;
      const local = japanTime(data.startDate);
      const dates = [...new Set([...detail.matchAll(/20\d{2}[年./-]\s*\d{1,2}[月./-]\s*\d{1,2}/g)].map(m => dated(m[0])))];
      const rangeText = dateText || line(/20\d{2}[年./-]/);
      const showTimes = [...timing.matchAll(/(?:START|開演)[ \t:：]*([0-2]?\d[:：][0-5]\d)|([0-2]?\d[:：][0-5]\d)[ \t]*開演/gi)].map(m => m[1] || m[2]);
      const multi = new Set(showTimes).size > 1 || /[〜～~]/.test(rangeText) || (dates.length > 1 && (!data.startDate || records.length === 1));
      const performers = [].concat(data.performer || []).map(a => plain(typeof a === 'string' ? a : a.name)).filter(Boolean);
      const open = clock(timing, 'OPEN|開場(?:時間)?') || clock('OPEN ' + labelled(/^開場(?:時間)?$/), 'OPEN');
      const start = clock(timing, 'START|開演(?:時間)?') || clock('START ' + labelled(/^開演(?:時間)?$/), 'START');
      return {
        title:plain(data.name) || fallbackTitle,
        date:local.slice(0,10) || dated(dateText) || dated(line(/20\d{2}[年./-]/)),
        open:multi ? '' : open,
        // TIGET startDate can mean doors-open, not show-start.
        start:multi ? '' : start || (new URL(url).hostname !== 'tiget.net' ? local.slice(11) : ''),
        end:multi ? '' : clock(timing, 'END|終演(?:時間)?') || japanTime(data.endDate).slice(11),
        venue:plain(data.location?.name) || labelled(/^会場$/) || named(/^[■◆◼︎【\s]*会場[】\s:：]*/),
        artists:performers.join('、') || labelled(/^出演者?$|^出演アーティスト$/) || named(/^[■◆◼︎【\s]*(?:出演者|出演)[】\s:：]*/),
        url, detail,
        warning:multi ? '检测到多日或多场次信息，时间未自动选择。请按原文确认日期和场次后填写。' : ''
      };
    }).filter(ev => ev.title && ev.date);
    if (!events.length) throw Error('未读取到活动名称和日期。请打开活动详情页，等待加载完成后点击“带到 Eventernote”。');
    return events;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { parse, sourceURL, fieldKey, fieldValues, japanTime, parseDocument }; return; }

  if (!['www.eventernote.com','eventernote.com'].includes(location.hostname)) {
    const send = document.createElement('button');
    send.type = 'button'; send.textContent = '带到 Eventernote';
    send.style.cssText = 'position:fixed;right:20px;bottom:24px;z-index:2147483647;padding:12px 18px;background:#234f91;color:white;border:0;border-radius:6px;font:16px sans-serif;cursor:pointer';
    document.body.append(send);
    send.onclick = () => {
      try {
        const events = parseDocument(document, location.href);
        GM_setValue('pendingImport', {events, savedAt:Date.now()});
        send.textContent = '已读取，打开 Eventernote 新增页';
        let link = document.getElementById('en-import-link');
        if (!link) {
          link = document.createElement('a'); link.id = 'en-import-link';
          link.href = 'https://www.eventernote.com/events/add'; link.target = '_blank'; link.rel = 'noopener';
          link.textContent = '打开 Eventernote →'; link.style.cssText = send.style.cssText + ';bottom:80px';
          document.body.append(link);
        }
      } catch (e) { send.textContent = e.message + '（点击重试）'; }
    };
    return;
  }
  const root = document.createElement('section');
  root.style.cssText = 'margin:16px;padding:16px;border:2px solid #4671b9;background:#fff;color:#222;position:relative;z-index:10;font:14px/1.6 sans-serif';
  const heading = document.createElement('strong'); heading.textContent = '活动信息 → Eventernote 导入'; root.append(heading);
  const input = document.createElement('input'); input.type = 'url'; input.placeholder = 'TicketDive / TIGET / LivePocket / Ticket Village / TimeTree 活动链接'; input.setAttribute('aria-label','活动链接'); input.style.cssText='display:block;width:95%;margin:10px 0'; root.append(input);
  const load = document.createElement('button'); load.type='button'; load.textContent='解析链接'; root.append(load);
  const status = document.createElement('p'); status.setAttribute('role','status'); root.append(status);
  const result = document.createElement('div'); root.append(result);
  (document.querySelector('main') || document.body).prepend(root);
  const fields = () => [...(document.getElementById('event_form') || document).querySelectorAll('input,textarea,select')].filter(e => !root.contains(e) && !e.disabled && !e.readOnly && !['hidden','submit','button','password','checkbox','radio'].includes(e.type) && e.closest('form'));
  function label(e) {
    return [e.name,e.id,e.placeholder,...[...(e.labels || [])].map(l=>l.textContent)].filter(Boolean).join(' ');
  }
  function set(e,value) {
    if (e.tagName === 'SELECT') {
      const option = [...e.options].find(o=>o.value===value || o.textContent.trim()===value || (value !== '' && /^\d+$/.test(value) && /^\d+\D*$/.test(o.textContent.trim()) && Number(o.textContent.replace(/\D/g,''))===Number(value)));
      if (!option) throw Error('下拉选项不匹配：'+value);
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,option.value);
    } else {
      const proto = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto,'value').set.call(e,value);
      if(e.value !== value)throw Error('目标字段不接受此值：'+value);
    }
    e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function waitFor(container, read) {
    return new Promise((resolve, reject) => {
      const observer = new MutationObserver(check);
      const timer = setTimeout(() => finish(Error('站内搜索超时，请手动选择。')), 8000);
      function finish(error, value) {
        observer.disconnect(); clearTimeout(timer);
        if (error) reject(error); else resolve(value);
      }
      function check() {
        try { const value = read(); if (value) finish(null, value); } catch (e) { finish(e); }
      }
      observer.observe(container, {childList:true, subtree:true, attributes:true}); check();
    });
  }
  async function associate(kind, name) {
    const input = document.getElementById(kind + '_suggest');
    const results = document.getElementById(kind + '_search_result');
    if (!input || !results) throw Error('未找到站内关联控件，请手动选择。');
    if (input.value) throw Error('搜索框已有内容，请先完成当前选择。');
    const normalized = value => {
      let text = value.normalize('NFKC').trim();
      if(kind === 'places') text = text.replace(/^(?:LIVE\s*HOUSE(?:\s*&\s*CLUB)?|ライブハウス)\s+/i,'').replace(/\([ァ-ヶー・\s]+\)$/u,'');
      return text.replace(/\s+/g,'').trim();
    };
    results.replaceChildren();
    const pending = waitFor(results, () => {
      const candidates = [...results.querySelectorAll('li[id^="suggest_"]')];
      if (!candidates.length) return null;
      const exact = candidates.filter(node => {
        const copy = node.cloneNode(true); copy.querySelectorAll('span').forEach(n => n.remove());
        return normalized(copy.textContent) === normalized(name);
      });
      if (exact.length !== 1) throw Error('没有唯一同名候选，请在站内搜索结果中手动选择。');
      return exact[0];
    });
    set(input, name); input.dispatchEvent(new KeyboardEvent('keyup', {bubbles:true, key:'Unidentified'}));
    const candidate = await pending;
    const id = candidate.id.match(/_(\d+)$/)?.[1];
    if (!id) throw Error('候选 ID 无效，请手动选择。');
    candidate.click();
    if (kind === 'places') {
      const select = document.getElementById('places_list');
      if (!select) throw Error('未找到会场关联字段。');
      await waitFor(select, () => select.value === id);
    } else if (!document.getElementById('actor_' + id) || !document.getElementById('actor_ids')?.value.split(',').includes(id)) {
      throw Error('出演者关联未生效，请手动选择。');
    }
  }
  function preview(events) {
    result.replaceChildren();
    const stage = document.createElement('select'); stage.setAttribute('aria-label','导入场次'); events.forEach((ev,i)=>stage.add(new Option(`${ev.date} ${ev.start} ${ev.venue}`,String(i)))); result.append(stage);
    const panel = document.createElement('div'); result.append(panel);
    function draw() {
      panel.replaceChildren(); const ev=events[Number(stage.value)];
      if(ev.warning){const warning=document.createElement('p');warning.textContent=ev.warning;panel.append(warning);}
      const note=document.createElement('p'); note.textContent='日本时间。会场和出演者仅自动选择唯一同名的站内候选；其他情况请手动选择。已有文本会跳过；下拉框会替换现有日期、时间。不会确认或提交活动。';panel.append(note);
      const controls=[];
      const values=fieldValues(ev);
      const available=fields();
      const keys=new Set(available.map(fieldKey));
      for(const [whole, parts] of [['date',['year','month','day']], ...['open','start','end'].map(k=>[k,[k+'Hour',k+'Minute']])]) {
        if(parts.every(k=>keys.has(k))) delete values[whole];
        else if(keys.has(whole)) parts.forEach(k=>delete values[k]);
      }
      if(!ev.end && (ev.open || ev.start)) {
        const missing=document.createElement('p'); missing.textContent='来源未提供终演时间；Eventernote 要求填写，请在提交前手动确认并补充。';panel.append(missing);
      }
      for(const [key,value] of Object.entries(values)) {
        if(!value)continue;
        const row=document.createElement('div'); const caption=document.createElement('span');caption.textContent=key+' → ';row.append(caption);
        const select=document.createElement('select'); select.add(new Option('不填写 / 选择目标字段','')); select.setAttribute('aria-label',key+' 目标字段');
        available.forEach((f,i)=>select.add(new Option(label(f)||`${f.tagName} ${i}`,String(i))));
        const matches=available.map((f,i)=>fieldKey(f)===key?i:-1).filter(i=>i>=0);
        if(matches.length===1)select.value=String(matches[0]); row.append(select);
        const edit=document.createElement(key==='detail'?'textarea':'input');edit.value=value;edit.setAttribute('aria-label',key+' 导入值');edit.style.cssText='display:block;width:95%;margin:4px 0 10px';row.append(edit); panel.append(row);controls.push({select,edit,available,key});
      }
      const refs=document.createElement('p'); refs.textContent=`会场：${ev.venue}　出演：${ev.artists}`;panel.append(refs);
      const fill=document.createElement('button');fill.type='button';fill.textContent='填写所选字段（不提交）';panel.append(fill);
      fill.onclick=async()=>{
        fill.disabled=true; load.disabled=true; stage.disabled=true;
        const times=available.filter(f=>/^(?:open|start|end)(?:Hour|Minute)?$/.test(fieldKey(f))).map(f=>[f,f.value]);
        let done=0; const issues=[]; const used=new Set();
        for(const c of controls){if(c.select.value===''){issues.push(c.key+'：未匹配目标字段');continue;} const target=c.available[Number(c.select.value)];
          if(!target.isConnected){issues.push(c.key+'：表单已变化，请重新解析');continue;}
          if(used.has(target)){issues.push(c.key+'：目标字段重复');continue;}used.add(target);
          if(target.value===c.edit.value)continue;
          if(target.value && target.tagName!=='SELECT'){issues.push(c.key+'：已有内容，已跳过');continue;}
          try{set(target,c.edit.value);done++;}catch(e){issues.push(c.key+'：'+e.message);}
        }
        // Eventernote change handlers invent start/end times; retain only requested changes.
        for(const [target, value] of times) {
          if(!used.has(target) && target.value!==value) {
            try {set(target,value);} catch(e) {issues.push('时间恢复：'+e.message);}
          }
        }
        status.textContent='正在匹配会场、出演者…';
        if(ev.venue) {
          if(document.getElementById('places_list')?.value) issues.push('会场：已有选择，已保留');
          else try {await associate('places',ev.venue);done++;} catch(e) {issues.push('会场：'+e.message);}
        }
        for(const name of [...new Set((ev.artists || '').split(/[、\n]/).map(s=>s.trim()).filter(Boolean))]) {
          const selected=[...document.querySelectorAll('#selected_actors li')].some(li=>li.firstChild?.textContent.trim()===name);
          if(selected)continue;
          try {await associate('actors',name);done++;} catch(e) {issues.push(name+'：'+e.message);}
        }
        fill.disabled=false;load.disabled=false;stage.disabled=false;
        status.textContent=`已填写 ${done} 项。请核对日期、时间和关联条目，再自行提交。${issues.join('；')}`;
      };
    }
    stage.onchange=draw;draw();
  }
  const saved = GM_getValue('pendingImport', null);
  if (saved && Date.now() - saved.savedAt < 30 * 60 * 1000) {
    try {
      const events = saved.events;
      if (!Array.isArray(events) || !events.length || events.some(ev => !ev || typeof ev.title !== 'string' || !ev.date || sourceURL(ev.url) !== ev.url)) throw Error('暂存活动数据无效，请重新读取。');
      preview(events); status.textContent = '已读取票务页暂存内容，请核对后填写。';
    } catch (e) { status.textContent = e.message; }
  }
  GM_deleteValue('pendingImport');
  load.onclick=()=>{
    let url;try { url=new URL(sourceURL(input.value.trim())); }catch(e) {status.textContent=e.message;return;}
    load.disabled=true;status.textContent='正在读取…';result.replaceChildren();
    GM_xmlhttpRequest({method:'GET',url:url.href,anonymous:true,timeout:20000,
      onload:r=>{load.disabled=false;try{if(r.status!==200)throw Error('HTTP '+r.status+'。可在票务详情页完成验证后点击“带到 Eventernote”。');if(r.finalUrl && sourceURL(r.finalUrl)!==url.href)throw Error('页面跳转，请打开最终活动详情链接重新导入。');const events=parse(r.responseText,url.href);if(!events.length)throw Error('没有可导入的场次');preview(events);status.textContent=`解析到 ${events.length} 个场次，请核对并选择字段。`;}catch(e){status.textContent=e.message;}},
      onerror:()=>{load.disabled=false;status.textContent='读取失败，请检查网络和油猴跨域权限。';},
      ontimeout:()=>{load.disabled=false;status.textContent='请求超时，请重试。';}
    });
  };
})();
