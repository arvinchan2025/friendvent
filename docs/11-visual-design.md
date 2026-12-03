# Friendvent 视觉设计实现记录

- **日期：** 2026-12-03
- **参考图：** `public/design/friendvent-design-reference.png`
- **生产地址：** https://friendvent.tinycompressor.com
- **当前生产版本：** `481d5692-9e91-4dae-8d7d-fd657431504a`

## 1. 参考图分析

参考图是一个暖色调的圣诞主题落地页，核心特征：

- 奶油米白背景，Evergreen Green 为主色，Festive Red / Champagne Gold 为强调色。
- 顶部：金色礼物 Logo + 衬线字标 Friendvent，导航 Create / Explore / About，右侧深绿色 CTA。
- 左侧：大号衬线 Friendvent 标题、斜体 tagline “A little surprise. A lot of friendship.”、说明文案、深绿色 CTA。
- 中央：4 栏 × 6 行的 24 天日历板，深绿色画框 + 金色内框 + 红色蝴蝶结 + 松枝浆果花环；24 个格子使用红/绿/奶油/金色交替，格子内有圣诞图标和日期数字。
- 右侧：深色手机外框中的移动端预览，含迷你 24 格日历、Day 1 卡片和 “Unlock Today's Surprise” 按钮。
- 前景：礼物盒、信封 + 手写便签、Polaroid 照片、松枝和红色丝带，形成桌面色调。

实现时没有把参考图作为整页背景，而是拆成 HTML/CSS/React 组件和独立 SVG 装饰。

## 2. 页面结构

```text
SiteHeader
  BrandMark + Friendvent
  Create / Explore / About
  Start Your Friendvent CTA

Home hero
  HeroDecor
    PineSpray (left/right)
    Sparkle
    GiftStack
    LetterScene (envelope + handwritten note)
    PolaroidStack
    RibbonSwoosh
  hero__copy
    h1 Friendvent
    tagline + HeartDoodle
    lede
    QuickCreate
  AdventBoard
    PineGarland
    RibbonBow
    AdventCalendar (24 days)
  PhonePreview
    mini AdventCalendar
    Day 1 note
    Unlock CTA

Home sections
  How it works (3 cards)
  Private by design (#about)
Footer
```

## 3. 组件划分

| 组件 | 文件 | 职责 |
| --- | --- | --- |
| `BrandMark` | `src/components/brand/BrandMark.tsx` | 金色礼物盒品牌图标 |
| `FestiveIcon` | `src/components/advent/FestiveIcon.tsx` | 14 种圣诞图标（树、蝴蝶结、雪花、拐杖糖、礼物、冬青、星星、袜子、雪人、热可可、花环、铃铛、驯鹿、爱心） |
| `AdventCalendar` | `src/components/advent/AdventCalendar.tsx` | 24 格日历组件；支持 `days`、`variant`、`onDaySelect`、`locked` |
| `AdventBoard` | `src/components/advent/AdventBoard.tsx` | 画框、松枝花环、蝴蝶结和日历组合 |
| `PhonePreview` | `src/components/advent/PhonePreview.tsx` | 桌面端移动手机预览 |
| `Decorations` | `src/components/advent/Decorations.tsx` | 松枝、花环、蝴蝶结、爱心线稿、金色闪光 SVG |
| `HeroDecor` | `src/components/home/HeroDecor.tsx` | 礼物、信封、手写便签、Polaroid、丝带等桌面装饰 |
| `QuickCreate` | `src/components/QuickCreate.tsx` | 保留原有“输入名字 → 创建链接”功能，仅更新按钮文案和样式 |
| `SiteHeader` | `src/components/SiteHeader.tsx` | 品牌导航和 CTA |

`AdventCalendar` 是独立可复用组件，后续接真实日历时可直接传入：

```ts
type AdventDayData = {
  day: number;
  icon: FestiveIconName;
  tone: "red" | "green" | "cream" | "gold";
  state?: "default" | "open" | "today";
  locked?: boolean;
};
```

并传入 `onDaySelect` 实现点击、解锁和动画。

## 4. 资源与字体

- 参考图复制到 `public/design/friendvent-design-reference.png`，仅作为设计参考，不用于页面背景。
- 新增本地字体依赖：
  - `@fontsource-variable/playfair-display`（品牌标题/tagline）
  - `@fontsource-variable/dm-sans`（正文/UI）
- 字体由应用自行托管，CSP `font-src 'self'` 无需放宽。
- 所有装饰（松枝、蝴蝶结、礼物、信封、Polaroid、丝带、图标）均为独立 SVG/CSS 元素，没有切割整张参考图。

## 5. 响应式

- `>= 1200px`：左侧文案 + 中央日历板 + 右侧手机预览三列布局。
- `900–1200px`：文案和日历板两列，手机预览换行居中。
- `<= 900px`：单列，手机预览移到日历板下方；礼物/信封/Polaroid 等桌面装饰隐藏。
- `<= 640px`：标题缩小，快速创建输入框和按钮纵向排列，日历保持 4 列并缩小间距。
- 断点实测无横向溢出。

## 6. 验证结果

| 检查 | 结果 |
| --- | --- |
| `tsc --noEmit` | 通过 |
| `vitest run` | 21 tests passed |
| Next.js / OpenNext build | 通过 |
| 生产 Worker | `481d5692-9e91-4dae-8d7d-fd657431504a` |
| 生产首页 `/` | 200 |
| 生产 `/create` | 200 |
| 生产字体 | 计算样式为 `"Playfair Display Variable"` |
| 生产 Site Key | 构建产物包含 `0x4AAAAAAGc2MVJ_e-w1p8ie`，不包含测试 Site Key |
| 320px | `scrollWidth = 320`，无横向溢出 |
| 390px | `scrollWidth = 390`，无横向溢出 |
| 768px | `scrollWidth = 768`，无横向溢出 |
| 1440px | `scrollWidth = 1440`，无横向溢出 |
| 24 格日历 | 桌面和手机均完整显示 4 × 6 |
| 原有的创建/路由逻辑 | 未改动 API、D1 查询、认证、解锁逻辑 |

截图核对：

- 桌面 1440px：三列 hero、24 格日历、手机预览、礼物/信封/Polaroid 装饰。
- 手机 390px：单列布局、4 列日历、完整 CTA、无横向滚动。
- 320px：最小宽度下仍完整显示。

## 7. 已知功能问题（非视觉）

当前生产环境 Turnstile 仍未配置好：

- `TURNSTILE_SECRET_KEY` 未设置。
- Turnstile widget 的 hostname 需要确认包含 `friendvent.tinycompressor.com`。
- 当前网络下 `challenges.cloudflare.com` 可能不可达，页面会显示 human check 无法加载，创建按钮保持禁用。

这属于部署配置/网络问题，不影响视觉实现；配置完成后快速创建流程即可恢复。
