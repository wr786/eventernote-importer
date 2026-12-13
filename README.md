# Eventernote TicketDive Importer

把 TicketDive 活动链接粘贴到 Eventernote 新增页，解析活动并辅助填表的 Tampermonkey（油猴）脚本。

## 安装和使用

1. 在浏览器安装官方 Tampermonkey 扩展。
2. 打开[安装链接](https://raw.githubusercontent.com/wr786/eventernote-ticketdive-importer/main/eventernote-ticketdive.user.js)，在 Tampermonkey 安装页面点击安装。如果浏览器显示源码，则在 Tampermonkey 管理面板的“实用工具 → 从 URL 安装”中粘贴该地址。
3. 登录 Eventernote，打开 https://www.eventernote.com/events/add 。
4. 在页面顶部的导入面板中粘贴 `https://ticketdive.com/event/…` 链接，点击“解析链接”。首次请求时允许访问 ticketdive.com。
5. 如有多个场次，选择正确场次。确认日本时间和解析结果，并逐项核对目标字段。无法确定的字段默认不填写，可手动选择。
6. 点击“填写所选字段”。会场和出演者需在 Eventernote 站内搜索，选中正确候选项。脚本不伪造关联 ID。
7. 检查已存在的同名活动，核对表单，再使用 Eventernote 自带按钮确认和提交。

## 自动更新

仓库为公开仓库。脚本的 `@updateURL` 指向轻量元数据文件，`@downloadURL` 指向完整脚本。Tampermonkey 在启用脚本更新检查时按其配置周期检测；不是推送即时更新。发布新版本时递增 `@version`，并同步生成元数据。也可在 Tampermonkey 管理面板手动检查更新。无需 GitHub token。

## 范围及限制

- 目前支持 TicketDive 页面内的 `__NEXT_DATA__` / SuperJSON 数据；不支持任意票务网站。
- UTC 时间固定转换为日本时间，不依赖电脑时区；缺失的结束时间不会推测。
- 原始介绍保留为纯文本，远程内容不会作为 HTML 执行。
- 仅请求 ticketdive.com，匿名读取公开页面，不发送 Eventernote 登录信息。
- 自动匹配表单字段只是辅助；页面结构变动时可在下拉框手动指定。尚未在登录后的 Eventernote 表单中完成端到端验证。
- 现有文本字段不覆盖；下拉字段可能有默认值，因此按用户选择赋值，请核对。
- 脚本不会自动发布活动。此版本尚未实现会场和出演者关联条目的自动搜索。

## 开发验证

Node.js 无第三方依赖：

```sh
node --check eventernote-ticketdive.user.js
node test.cjs
```

`test.cjs` 使用最小化、无账号信息的固定数据，验证 SuperJSON/直接数据格式、跨日日本时区、多场次、缺失时间、删除场次和错误结构。
