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
