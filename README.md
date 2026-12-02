# 鸡兔塞笼 · 源码

可玩页面：<https://sule99999.github.io/floor17-playtest/games/cage-stuff/cage-stuff.html>

打包后的网页（`cage-stuff.html` + `game.js`）在
[floor17-playtest/games/cage-stuff](https://github.com/sule99999/floor17-playtest/tree/main/games/cage-stuff)。
那边是给 GitHub Pages 用的成品，不是这份 TypeScript。

| 文件 | 内容 |
|---|---|
| `src/game/logic.ts` | 规则、拖拽、拧、按笼盖、镜头 |
| `src/game/draw.ts` | 画面 |
| `src/game/types.ts` | 类型 |
| `src/game/sprites.ts` | 鸡兔图 |
| `src/game/audio.ts` | 音效 |
| `src/game/math.ts` | 弹簧和碰撞 |
| `src/routes/index.tsx` | 页面入口 |
| `src/styles.css` | 页面样式 |
| `public/sprites/` | 鸡、兔子的图 |
| `public/stall-bg.jpg` | 摊位背景 |

这是游戏本体，不是能单独 `npm start` 的完整工程。它原来挂在一个网页壳的首页上，入口是 `src/routes/index.tsx`。
