# Eventernote Ticket Importer

把票务活动信息带到 Eventernote 新增/编辑页，核对后一次填写选中的字段。脚本不会提交活动。

## 安装和使用

1. 安装官方 Tampermonkey 扩展。
2. 将 `eventernote-ticketdive.user.js` 的完整内容粘贴到 Tampermonkey 新建脚本并保存。本地候选版尚未发布，仓库原有安装链接仍提供已发布版本。
3. 登录 Eventernote，打开 https://www.eventernote.com/events/add 。在顶部面板粘贴活动详情链接，点击“解析链接”。首次请求时允许对应票务域名的访问权限。
4. 选择场次，核对日本时间和目标字段，点击“填写所选字段（不提交）”。没有自动匹配的字段可在下拉框中手动指定，填写结果会列出未匹配项。
5. 会场、出演者仍须通过 Eventernote 原生搜索控件选择关联条目。检查重复活动，再使用 Eventernote 自带按钮确认、提交。

如果跨域读取被拦截，或活动内容在加载后才出现：打开票务活动详情页，正常完成站点验证，等待内容加载后点击右下角“带到 Eventernote”，再点击“打开 Eventernote”。新增页会读取这次暂存内容。暂存保存在本脚本的 Tampermonkey 存储中，30 分钟内有效，读取后清除；不要同时导入多个活动。

## 平台覆盖与验证状态

| 平台 | 活动链接 | 当前状态 |
| --- | --- | --- |
| TicketDive | `https://ticketdive.com/event/…` | 保留 NEXT_DATA / SuperJSON，多场次；已验证真实活动页 |
| TIGET | `https://tiget.net/events/数字` | JSON-LD 与详情字段；已验证真实活动页，处理站点 JSON-LD 非法换行 |
| LivePocket | `https://livepocket.jp/e/…`、`https://t.livepocket.jp/e/…` | 结构化数据及语义字段适配，真实页面受站点防护拦截，待实测 |
| Ticket Village | `https://ticketvillage.jp/events/数字` | 结构化数据及语义字段适配，真实页面受站点防护拦截，待实测 |

后两者的页面结构尚未完成真实页面核验，因此属于候选适配，不保证完整提取。ぴあ、eplus、楽天チケット、ZAIKO 等尚未接入；本版不代表覆盖所有日本票务网站。

## 填表行为

- 自动识别常见字段名，以及 Rails 风格的拆分日期 `date(1i/2i/3i)`、拆分时间 `open_time(4i/5i)` 等；找不到或匹配多个目标时不猜测，可手动指定。
- 可填标题、日期、开场、开演、终演、来源 URL、介绍。缺失时间不补零、不推测；UTC 转换到日本时间，无时区的票务时间按日本时间处理。
- TIGET 的 `startDate` 有时表示开场，不能直接当开演。只在找到明确开演文字时填写。
- 对检测到的多日/多场次自由文本，保留原文和提示，不自动选取其中一组时间；须手动核对日期和时间。TicketDive 的结构化场次仍可直接选择。
- 已有文本不覆盖；下拉框按导入值替换，包括默认值及已选择的日期、时间，填写前请核对。脚本发出 `input` / `change` 事件以通知页面。
- 会场、出演者目前只显示为核对信息，**尚未完成自动关联**。登录后的真实新增/编辑表单结构不可用，不能据此确认全部字段可一键填写。补齐这部分需要去除账号信息后的表单 HTML，或可操作的登录表单。

## 权限与更新

仅允许上述活动详情 URL，匿名请求票务页面，不向票务站发送 Eventernote 的登录信息。远程内容以纯文本显示，不注入活动 HTML；不会伪造关联 ID 或自动发布活动。新增票务页面匹配规则和暂存权限后，Tampermonkey 可能要求重新确认授权。

保留原 `@namespace`、`@updateURL`、`@downloadURL` 与文件名。发布时同步 `eventernote-ticketdive.meta.js` 和完整脚本的元数据。Tampermonkey 按更新检查周期拉取新版本，也可手动检查。

## 开发验证

脚本本身无需运行时依赖；测试使用 jsdom 模拟真实 DOM 和表单事件：

```sh
npm ci
npm test
```

测试覆盖 TicketDive 数据格式/跨日/删除场次、URL 白名单、JSON-LD/语义字段、日期时间匹配、午夜、缺失与非法日期、多场次保护、TIGET 非法换行、票务页暂存入口，以及实际脚本的填写按钮、下拉框赋值、事件触发、文本保护和不提交行为。

DOM 回归表单是代表性测试数据，不是登录后 Eventernote 表单的副本。真实页面核验来源：

- https://ticketdive.com/event/Kirafore-Newcomer-Welcome-FreeSP
- https://tiget.net/events/507700
