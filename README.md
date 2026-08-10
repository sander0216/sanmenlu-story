# 三门路物语 · Sanmenlu Story

**🎮 在线试玩：<https://sander0216.github.io/sanmenlu-story/>**（无需安装，打开即玩）
**🏗 系统架构图：<https://sander0216.github.io/sanmenlu-story/architecture.html>**（分层架构 / 数据流 / LLM 策略 / 技术选型 / 演进路线）

一个致敬《星露谷物语》的大厂人生模拟 demo：把鹈鹕镇换成新江湾的大厂园区，
把「背台词的 NPC」换成**本地 agent 大脑驱动的同事**——他们有自己的日程、需求值、
记忆流和八卦网络，会自己决定去卷、去续命、去摸鱼、去抢饭、几点跑路。

纯前端实现，零依赖、无需构建，**全部像素美术由代码程序化生成**。

> 🎤 用于面试讲解？看 [PITCH.md](PITCH.md)：电梯陈述、设计推导、agent 架构、
> 3 分钟演示脚本和追问预案。

## 截图

**10:00 晨会站会**——没有任何剧本：每个 agent 到点自己起身、提前几分钟动身走进会议室；散会后每人带走两条会议记忆，成为下午八卦传播的素材。

![10:00 站会，全员 agent 自主到会](screenshots/standup.png)

<table>
  <tr>
    <td width="50%">
      <img src="screenshots/chat.png" alt="chatbot 自由对话">
      <br><sub><b>💬 Chatbot 式对话</b>：自由打字 + 快捷回复。NPC 回复引用自己的记忆时，会显示「🧠 检索记忆」标签（agent 可解释性）。</sub>
    </td>
    <td width="50%">
      <img src="screenshots/brain.png" alt="NPC 大脑面板">
      <br><sub><b>🧠 大脑面板（Q 键）</b>：李工的当前目标、四项需求值和记忆流——中午吃了什么、站会上听到了什么，全部实时可查。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="screenshots/god.png" alt="全员动向面板">
      <br><sub><b>🛰 全员动向（G 键）</b>：multi-agent 上帝视角——有人在修 Bug、有人摸鱼、有人找人唠嗑，每个 agent 独立决策。</sub>
    </td>
    <td width="50%">
      <img src="screenshots/lunch.png" alt="食堂午高峰">
      <br><sub><b>🍛 午高峰群像</b>：11:30 饥饿值驱动全员涌向食堂，「吃货系数」高的李工永远冲在第一个。</sub>
    </td>
  </tr>
</table>

**夜幕降临**——黄昏渐变到夜色，工位灯光次第亮起；躺平的同事早就跑路了，只剩卷王小陈还在工位上「疯狂输出」。

![夜晚灯光与加班的卷王](screenshots/night.png)

## 怎么玩

直接双击 `index.html` 用浏览器打开（Chrome / Edge / Safari 均可），或：

```bash
python3 -m http.server 8000   # 打开 http://localhost:8000
```

### 操作

| 按键 | 功能 |
|---|---|
| WASD / 方向键 | 移动 |
| E | 互动：和同事聊天 / 咖啡机 / 饮水机 / 食堂 / 坐工位 / 班车 |
| 打字 + 回车 | 聊天窗内自由输入，NPC 会结合人设与记忆回复（本地 mock） |
| 空格（坐工位按住） | 写代码攒绩效 / 推进需求 |
| Q（或点击 NPC） | 大脑面板：当前目标、需求值、记忆流 |
| G | 全员动向面板（multi-agent 上帝视角） |
| F | 时间加速 |
| Esc | 关闭聊天 |

### 新手指引

**跟着左上角的 🎯 目标卡走**，世界里有弹跳箭头标记目标位置，目标远时玩家身边
会出现方向箭头。Day 1 是完整引导链：

打卡 → 找 HR 报到 → 试工位搬砖 → 10:00 站会 → 接第一个需求 → 食堂干饭 →
交付需求 → 自由发挥 → 21:00 班车回家

## Agent 架构（demo 的核心）

每个 NPC = 人设 + `Brain`（`js/brain.js`），Generative Agents 思路的本地简化版：

1. **分层决策**：日程硬约束（站会/下班点）> 生理调度（午饭窗口）> 效用自主行为
   （卷代码/咖啡/摸鱼/唠嗑/接水，按需求值打分 + 人设加权 + 噪声）
2. **记忆流**：所有经历带时间戳和重要度入库；容量淘汰 + 过夜遗忘（重要度≥3 才过夜）
3. **八卦传播**：NPC 相遇唠嗑时交换记忆，传闻在园区社交网络扩散
4. **可解释性**：Q 键看单体大脑、G 键看全员动向、聊天回复引用记忆时显示
   「🧠 检索记忆」标签

对话为 chatbot 形态：自由输入 + 快捷回复，回复由本地意图识别 mock。
**LLM 替换点已收敛到两处**：`Brain.decide()`（建议保留代码）与 `Chat.handle()`
（人设 + 需求值 + 记忆流 + 会话历史即 prompt 上下文），mock 引擎同时是未来的降级层。

## 文件结构

```
index.html        入口 + UI 骨架
architecture.html 系统架构图（单文件 H5：分层/数据流/LLM 策略/选型/路线）
css/style.css
js/core.js        全局状态与工具
js/map.js         程序化园区地图（老板间/会议室/工位/食堂/闸机/班车站）
js/path.js        BFS 寻路
js/sprites.js     ★ 程序化像素画：地板纹理/家具/四向小人/头像（无外部素材）
js/brain.js       ★ agent 大脑：需求值 / 效用决策 / 记忆流 / 八卦交换
js/guide.js       ★ 新手引导链 + 目标指引
js/chat.js        ★ chatbot 对话：意图识别 mock + 记忆引用 + 任务动作
js/npcs.js        五位同事的人设、日程事件、行为状态机
js/quests.js      需求（任务）系统
js/player.js      玩家：移动 / 打卡 / 写代码 / 班车下班
js/ui.js          HUD / 目标卡 / 大脑面板 / 全员动向 / 日结
js/main.js        主循环 / 时间 / 会议调度 / 渲染（灯光/黄昏/粒子/指引标记）
js/shots.js       截图辅助（?shot=场景 快进摆镜头，配合无头 Chrome 出图）
tests/smoke.js    无头冒烟测试
screenshots/      README 截图（无头 Chrome 从真实运行画面截取）
PITCH.md          面试讲解材料
```

## 测试

```bash
node tests/smoke.js
```

桩掉 DOM/Canvas 后验证：所有关键地点寻路可达、引导链逐步推进、chat 意图引擎能
接需求/交付/加好感，并全速跑完三个工作日检查 NPC 作息与记忆/八卦产出。
