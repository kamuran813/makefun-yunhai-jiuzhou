# 云海九州 · Yunhai Jiuzhou — Open World Game

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/kamuran813/makefun-yunhai-jiuzhou/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/kamuran813/makefun-yunhai-jiuzhou/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

一款明亮国风开放世界浏览器游戏：扮演哪吒，探索云海玉宫、红瓦村庄、落英樱花林、
听雨竹海、金穗麦田、莲湖、海边码头与沧海八大区域。接村民任务、斩巡逻妖卫、
开宝箱寻宝、乘船渡海，集齐 12 颗灵珠，击败玉宫守将，登顶云海玉宫。

A bright guofeng open-world browser game. Play as Nezha, explore eight regions —
a cloud palace, a red-roofed village, cherry blossom woods, a bamboo sea, wheat
fields, a lotus lake, a seaside dock and the open sea. Take quests from villagers,
fight patrolling guards, open treasure chests, sail a boat, gather all 12 spirit
orbs, defeat the palace guardian and climb to the Yunhai Palace.

## 玩法 / How to play

- WASD / 方向键移动，Shift 疾跑，鼠标滚轮缩放，触屏摇杆可用
- J 或点击画面：火尖枪攻击（朝鼠标方向）；K：风火轮范围技能；空格：疾风闪避
- E：与村民对话 / 开宝箱 / 上船下船；B：背包；Q：仙桃；R：灵液
- M：音效开关；N：昼夜切换；P：暂停
- 金色虚线是任务路线，小地图标出灵珠、村民与区域名

## 运行 / Run

静态文件，无构建步骤、无网络请求：

```sh
node serve.ts        # 本地服务 game/ 并打开浏览器
# 或任意静态服务器指向 game/，打开 index.html 即可
node game/src/world.test.mjs   # 世界数据逻辑测试
```

## 结构 / Layout

- `game/index.html` — 页面与 HUD
- `game/src/world.js` — 世界数据：区域、地标、村民、灵珠、宝箱、妖卫、任务链
- `game/src/audio.js` — WebAudio 合成音效
- `game/src/main.js` — 游戏引擎：移动、战斗、任务、乘船、昼夜、小地图
- `game/assets/` — 写实国风素材图（地图、人物、道具、建筑）
- `screenshots/` — 游戏真实渲染截图
- `main.ts` / `vendor/makefun-game.ts` — make.fun 提交入口与 kit 库

参赛题目：https://make.fun/bounty/best-open-world-game-20261224-0000
