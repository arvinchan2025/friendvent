# Friendvent 当前用户使用流程

- **更新时间：** 2026-12-03
- **生产地址：** https://friendvent.tinycompressor.com
- **当前状态：** 页面和 Worker 已上线；Turnstile Secret / 自定义域名 hostname 尚未配置，创建、加入、提交暂时返回 `503`

本文按当前代码的实际行为梳理，不描述未来规划。

## 1. 角色

| 角色 | 如何进入 | 能做什么 |
| --- | --- | --- |
| 普通访客 | 拿到公开日历链接 | 查看已经解锁的消息 |
| 贡献者 | 拿到邀请链接并加入 | 认领未来某一天、写自己的消息、解锁前编辑 |
| 发起人 / Host | 创建日历后拿到管理链接 | 查看全部消息、生成邀请、编辑标题/描述、归档、补写空白天 |
| 已归档日历的访客/贡献者 | — | 公开访问 404；贡献者接口 403；Host 仍可管理 |

Friendvent 没有账号、密码、邮箱或第三方登录。所有身份都是“链接 + HttpOnly Cookie”。

## 2. 主流程（Host 发起 → 朋友加入 → 每日解锁）

```mermaid
sequenceDiagram
    participant H as Host
    participant S as Server + D1
    participant C as Contributor
    participant V as Viewer

    H->>S: 首页输入名字 + Turnstile
    S-->>H: owner cookie + 管理/邀请/公开链接
    H->>C: 分享邀请链接
    C->>S: 打开 /claim#join=...
    S-->>C: 设置 1 小时 invite cookie，跳转 /join
    C->>S: 输入显示名 + Turnstile
    S-->>C: contributor cookie + 个人恢复链接
    C->>S: 认领某天 + 写消息
    S-->>C: 201；当天被占用则 409
    H->>V: 分享公开日历链接
    V->>S: GET /api/calendars/:publicId
    S-->>V: 所有日期状态；只返回已解锁消息
```

## 3. Host 流程

### 3.1 最快路径：首页输名字

入口：`/`

1. 在首页输入名字。
2. 完成 Turnstile（`interaction-only`，通常无感）。
3. 点击 **Create my link**（也可按 Enter）。
4. 系统自动创建：
   - 标题：`<名字>'s Friendvent`
   - 开始日期：浏览器本地“今天”
   - 天数：24 天
   - 时区：浏览器本地时区
5. 创建成功后，当前页面展示三个链接：
   - **Management link**：管理链接，私密，只显示一次
   - **Invite link**：邀请朋友加入并认领日期
   - **Public calendar link**：给只看不参与的人
6. Host 的浏览器同时获得 180 天的 owner cookie，可直接打开 `/manage`。

> 管理链接是跨设备管理的唯一凭证；服务器只存哈希，无法找回。丢失链接且丢失 cookie 后，管理权限不可恢复。

### 3.2 高级创建

入口：`/create`

可自定义：

- 日历标题
- 描述
- Host 显示名
- IANA 时区
- 开始日期
- 天数（1–31）

开始日期、时区和天数创建后不可修改，因为所有 `unlock_date` 已预计算。标题、描述、归档状态可以在管理面板修改。

### 3.3 管理面板

入口：`/manage`

Host 可以：

- 查看全部日期的全部消息（包括未解锁）
- 查看贡献者名单及各自消息数
- 编辑标题和描述
- 归档 / 恢复日历
- 生成新的邀请链接（旧邀请立即失效；已有贡献者不受影响）
- 在仍然锁定且无人认领的未来日期补写消息（需要 Turnstile）

归档行为：

- 公开链接返回 404
- 贡献者面板/接口返回 403
- Host 仍可查看和管理
- 恢复后公开访问和贡献恢复

## 4. 贡献者流程

### 4.1 打开邀请

邀请链接形如：

```text
https://friendvent.tinycompressor.com/claim#join=<token>
```

`/claim` 页面没有统计脚本、Turnstile 或其他第三方脚本；第一方 JS 读取 fragment，把 token POST 给服务端，服务端设置 1 小时有效的 invite cookie，然后跳转 `/join`。

### 4.2 加入

入口：`/join`

1. 页面通过 invite cookie 获取日历标题、Host 名字、开始日期和天数。
2. 输入自己的显示名。
3. 完成 Turnstile。
4. 加入成功后：
   - 获得 180 天 contributor cookie
   - 页面显示一次个人恢复链接：`/claim#contrib=<token>`
   - 清除 invite cookie
5. 点击 **Choose a day** 进入 `/contribute`。

约束：

- 每个日历最多 50 个活跃贡献者
- 同一日历内显示名大小写不敏感唯一
- 邀请被 Host 轮换后，旧邀请链接立即失效

### 4.3 认领并写消息

入口：`/contribute`

1. 选择仍锁定且未被认领的未来日期。
2. 写消息（最多 2,000 字符）。
3. 完成 Turnstile。
4. 服务端用单条 guarded SQL 原子认领：
   - 成功：201
   - 日期已被别人抢走：409
5. 每个日期最多一条消息；当前实现允许一个贡献者认领多天。

### 4.4 编辑

- 贡献者只能编辑自己的消息。
- 只能在该日期解锁前编辑。
- 解锁后 PATCH 返回 404，即使手工构造请求也无法修改。
- 编辑不强制 Turnstile，但仍受贡献者 cookie 和频率限制保护。

### 4.5 贡献者能看到什么

- 自己未解锁的消息
- 所有已解锁消息（通过公开日历链接/页面）
- 其他贡献者的未解锁消息：看不到，内容不会从 D1 返回
- 其他贡献者的显示名：未解锁前不展示

## 5. 普通访客流程

入口：

```text
https://friendvent.tinycompressor.com/c/<publicId>
```

1. 打开公开链接，无需登录。
2. 页面显示所有日期的状态。
3. 已解锁日期：显示消息正文和作者名。
4. 未解锁日期：只显示 “Sealed / Opens <日期>”，没有正文。
5. 没有消息但已解锁的日期：显示 “No note for this day”。

服务端行为：

- 公开 API 只 SELECT `unlock_date <= today` 的消息
- 未解锁正文不会出现在 JSON、HTML 或页面源码中
- 响应 `Cache-Control: no-store`
- 公开读取有频率限制

## 6. 每日解锁

- 解锁时间：日历时区的本地午夜
- 判断方式：服务端每次请求计算 `today`，与 `calendar_days.unlock_date` 比较
- 没有 Cron Trigger，也没有“已解锁”写库标记
- Host 可以提前看到全部内容
- 贡献者可以提前看到自己的内容
- 访客只能看到已解锁内容
- 页面如果在午夜前一直开着，需要刷新才会看到新一天

## 7. 恢复与换设备

| 场景 | 结果 |
| --- | --- |
| Host 换设备 / 清 cookie | 打开管理链接，重新设置 owner cookie |
| Host 丢失管理链接且无 cookie | 无法恢复管理权限 |
| 贡献者换设备 / 清 cookie | 打开个人恢复链接 `/claim#contrib=...` |
| 贡献者丢失个人恢复链接和 cookie | 用邀请链接重新加入；可能需要换一个显示名，旧消息仍归旧贡献者 |
| 邀请链接泄露 | Host 在管理面板生成新邀请，旧邀请失效 |
| Host 管理多个日历 | 浏览器同一时间只有一个 owner cookie；打开对应管理链接切换 |
| 贡献者参与多个日历 | 浏览器同一时间只有一个 contributor cookie；打开对应邀请/恢复链接切换 |

## 8. 错误与边界

| 情况 | 用户看到 |
| --- | --- |
| 名字为空 | 前端提示先输入名字 |
| Turnstile 未完成 | 创建按钮不可用；服务端缺少 token 时拒绝 |
| Turnstile Secret 未配置 | 受保护写接口 `503 temporarily_unavailable` |
| Turnstile hostname 不匹配 | `403 forbidden` |
| 日期刚被别人认领 | `409 conflict` |
| 显示名重复 | `409 conflict`（大小写不敏感） |
| 第 51 个贡献者 | `409 conflict` |
| 频率限制 | `429 rate_limited`，带 `Retry-After` |
| 请求体超过 16 KB | `413 payload_too_large` |
| 日历归档 | 公开 404；贡献者 403；Host 正常 |
| 未登录访问管理面板 | 401 + 提示打开管理链接 |
| 管理链接失效 | 401 + 提示向 Host 要新链接 |

## 9. 当前生产状态（2026-12-03）

已完成：

- D1 `friendvent-db` 创建并迁移
- Worker 部署到 `https://friendvent.tinycompressor.com`
- `/api/health` 200
- 首页和 `/create` 200
- 生产构建已包含 Turnstile Site Key
- `workers.dev` 已关闭（当前中国网络不可达，自定义域名可访问）

尚未完成，导致完整流程暂时无法走通：

1. **Turnstile Secret 未设置**
   - Worker secret list 为空
   - 受保护写接口会返回 503（已实测创建日历接口）
2. **Turnstile widget hostname 需要确认**
   - 需要确保 Turnstile widget 的 Hostnames 包含 `friendvent.tinycompressor.com`
   - 否则首页 Turnstile 可能无法签发 token

完成这两步后，完整流程为：

```text
首页输名字
  → 保存管理链接
  → 分享邀请链接
  → 朋友加入
  → 朋友认领日期并写消息
  → 分享公开链接
  → 每日午夜按日历时区解锁
```

## 10. 路由地图

| 路由 | 使用者 | 作用 |
| --- | --- | --- |
| `/` | 所有人 / Host | 首页，一键输名字创建 |
| `/create` | Host | 高级创建（标题、日期、天数） |
| `/claim#owner=...` | Host | 管理链接换 owner cookie |
| `/claim#join=...` | 贡献者 | 邀请链接换 invite cookie |
| `/claim#contrib=...` | 贡献者 | 恢复链接换 contributor cookie |
| `/manage` | Host | 管理面板 |
| `/join` | 贡献者 | 填显示名并加入 |
| `/contribute` | 贡献者 | 认领日期、写/改自己的消息 |
| `/c/<publicId>` | 访客 | 查看已解锁消息 |
| `/api/health` | 运维 | 健康检查 |
