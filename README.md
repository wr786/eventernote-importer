# Eventernote Importer

把票务活动和 TimeTree 公开日程信息带到 Eventernote 新增/编辑页，核对后一次填写选中的字段。脚本不会提交活动。

## 安装和使用

1. 安装官方 Tampermonkey 扩展。
2. 打开 [Greasy Fork 发布页](https://greasyfork.org/zh-CN/scripts/610970-eventernote-importer)，点击安装并在 Tampermonkey 中确认。也可使用 [GitHub 安装链接](https://raw.githubusercontent.com/wr786/eventernote-importer/main/eventernote-ticketdive.user.js)。
3. 登录 Eventernote，打开 https://www.eventernote.com/events/add 。在顶部面板粘贴票务或 TimeTree 公开活动详情链接，点击“解析链接”。首次请求时允许对应票务域名的访问权限。
4. 选择场次，核对日本时间和目标字段，点击“填写所选字段（不提交）”。没有自动匹配的字段可在下拉框中手动指定，填写结果会列出未匹配项。
5. 填写时会通过 Eventernote 原生搜索控件匹配会场、出演者，只有唯一同名候选才自动选择；会场比较时忽略 `LIVE HOUSE＆CLUB` 装饰前缀及括号内的片假名读音。未找到或存在歧义时，按提示手动选择。检查重复活动，再使用 Eventernote 自带按钮确认、提交。

如果跨域读取被拦截，或活动内容在加载后才出现：打开票务活动详情页，正常完成站点验证，等待内容加载后点击右下角“带到 Eventernote”，再点击“打开 Eventernote”。新增页会读取这次暂存内容。暂存保存在本脚本的 Tampermonkey 存储中，30 分钟内有效，读取后清除；不要同时导入多个活动。

## 平台覆盖与验证状态

| 平台 | 活动链接 | 当前状态 |
| --- | --- | --- |
| TimeTree | `https://timetreeapp.com/public_calendars/日历/events/数字` | 支持公开活动页的 `react-data`；已验证用户示例的真实页面解析和表单回归 |
| TicketDive | `https://ticketdive.com/event/…` | 保留 NEXT_DATA / SuperJSON，多场次；已验证真实活动页 |
| TIGET | `https://tiget.net/events/数字` | JSON-LD 与详情字段；已验证真实活动页，处理站点 JSON-LD 非法换行 |
| LivePocket | `https://livepocket.jp/e/…`、`https://t.livepocket.jp/e/…` | 结构化数据及语义字段适配，真实页面受站点防护拦截，待实测 |
| Ticket Village | `https://ticketvillage.jp/events/数字` | 结构化数据及语义字段适配，真实页面受站点防护拦截，待实测 |

后两者的页面结构尚未完成真实页面核验，因此属于候选适配，不保证完整提取。ぴあ、eplus、楽天チケット、ZAIKO 等尚未接入；本版不代表覆盖所有日本票务网站。

## 填表行为

- 自动识别常见字段名，以及 Rails 风格的拆分日期 `date(1i/2i/3i)`、拆分时间 `open_time(4i/5i)` 等；找不到或匹配多个目标时不猜测，可手动指定。
- 可填标题、日期、开场、开演、终演、相关链接（真实字段 `link`）、介绍，以及唯一同名的会场、出演者关联。缺失时间不补零、不推测；UTC 转换到日本时间，无时区的票务时间按日本时间处理。
- TimeTree 全天日程按来源时区保留日期；没有明确文字时间时不填写时间。非全天日程起止时间转换为日本时间，导入前核对其是否对应开演和终演；跨日终演留空。日历名称不自动当作出演者，图片中的信息需手动补充。
- TIGET 的 `startDate` 有时表示开场，不能直接当开演。只在找到明确开演文字时填写。
- 对检测到的多日/多场次自由文本，保留原文和提示，不自动选取其中一组时间；须手动核对日期和时间。TicketDive 的结构化场次仍可直接选择。
- 已有文本不覆盖；下拉框按导入值替换，包括默认值及已选择的日期、时间，填写前请核对。脚本发出 `input` / `change` 事件以通知页面。
- 会场、出演者通过页面已有搜索事件及候选点击完成关联，不直接伪造 ID；已有会场选择保留，已有出演者不重复添加。站内无唯一同名候选时须手动选择。
- 恢复页面变更事件自动推测出的未导入时间，避免把推测终演当作来源数据。来源没有终演时保留为空并提示；Eventernote 要求终演时间，提交前须手动确认并补充。

## 权限与更新

仅允许上述活动详情 URL，匿名请求票务页面，不向票务站发送 Eventernote 的登录信息。远程内容以纯文本显示，不注入活动 HTML；不会伪造关联 ID 或自动发布活动。新增票务页面匹配规则和暂存权限后，Tampermonkey 可能要求重新确认授权。

仓库地址为 `wr786/eventernote-importer`，`@updateURL` 和 `@downloadURL` 已指向新仓库。脚本保留原 `@namespace` 和文件名，供已安装版本继续更新；不要重新使用旧仓库名，以免 GitHub 的旧地址重定向失效。发布时同步 `eventernote-ticketdive.meta.js` 和完整脚本的元数据。Greasy Fork 已设置为从 GitHub `main` 分支定期自动同步代码。Tampermonkey 按更新检查周期拉取新版本，也可手动检查；不是每次 Git 提交立即推送。

## 开发验证

脚本本身无需运行时依赖；测试使用 jsdom 模拟真实 DOM 和表单事件：

```sh
npm ci
npm test
```

测试覆盖 TimeTree 真实公开活动、全天/非全天日程、来源时区、日本时间跨日、文字时间、多场次保护、详情页暂存和链接导入填表，以及 TicketDive 数据格式/跨日/删除场次、URL 白名单、JSON-LD/语义字段、日期时间匹配、午夜、缺失与非法日期、多场次保护、TIGET 非法换行、票务页暂存入口，以及实际脚本的填写按钮、下拉框赋值、事件触发、文本保护和不提交行为。

`fixtures/eventernote-add.html` 来自登录后的真实新增表单，已移除账号元数据和 CSRF 字段；测试还覆盖原生候选关联协议及页面自动补时间的副作用。真实页面核验来源：

- https://ticketdive.com/event/Kirafore-Newcomer-Welcome-FreeSP
- https://tiget.net/events/507700
- https://timetreeapp.com/public_calendars/kirafore_info/events/3129807738542684098

### 浏览器验收（2026-12-14，0.2.3）

已在 Chrome / Tampermonkey 5.5.1 的登录后新增页，使用上述 TicketDive 活动完成真实填写：标题、2026-12-13、开场 16:40、开演 17:00、相关链接、介绍，以及煌めき☆アンフォレント出演者和 LIVE HOUSE＆CLUB ANTHEM AKIBA(アンセムアキバ)会场关联均生效。来源未提供终演，终演保持空白。测试停留在填写页，没有进入确认页或创建活动。

油猴的此脚本“检查更新”已开启；实际通过油猴更新检查从仓库拉取了 0.2.2 和 0.2.3，确认更新链路可用。自动检查按油猴周期执行，不是每次 Git 提交立即推送。
