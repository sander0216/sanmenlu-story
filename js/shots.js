'use strict';
/*
 * 截图辅助（开发工具）：URL 带 ?shot=<场景> 时自动跳过开场、
 * 同步快进模拟到指定时刻并摆好镜头，供无头浏览器批量截图。
 * 正常游玩无 shot 参数时此文件不做任何事。
 *
 * 场景：morning / standup / lunch / chat / brain / god / night
 */
(function () {
  let shot = null;
  try { shot = new URLSearchParams(location.search).get('shot'); } catch (e) { return; }
  if (!shot) return;

  document.getElementById('overlay').classList.add('hidden');
  G.paused = false;

  const sim = target => { let guard = 0; while (G.min < target && guard++ < 300000) update(1 / 30); };
  const tp = (x, y, dir) => {
    G.player.px = (x + 0.5) * G.TILE;
    G.player.py = (y + 0.5) * G.TILE;
    if (dir) G.player.dir = dir;
  };
  const npcById = id => G.npcs.find(n => n.p.id === id);
  /* 预置引导进度：打卡/报到/试工位已完成，避免截图里引导卡停在第一步 */
  const skipIntroGuide = () => {
    G.player.clockedIn = true;
    Guide.flags.metHr = true;
    Guide.flags.workedSec = 5;
  };
  /* 让 pm1 需求进入进行中（引导链后半段的前提） */
  const acceptPm1 = () => {
    sim(9 * 60 + 41);
    Quests.state.pm1.status = 'active';
  };

  switch (shot) {
    case 'morning': {          // 早晨通勤：NPC 各自走向工位，引导箭头可见
      sim(9 * 60 + 4);
      tp(24, 16, 'up');
      break;
    }
    case 'standup': {          // 10:00 站会：全员坐进会议室
      skipIntroGuide();
      sim(10 * 60 + 11);
      G.attendedStandup = true;
      tp(19, 5, 'up');
      break;
    }
    case 'lunch': {            // 午高峰：食堂干饭群像
      skipIntroGuide();
      acceptPm1();
      G.attendedStandup = true;
      sim(12 * 60 + 15);
      G.player.hasLunch = true;
      tp(8, 21, 'left');
      break;
    }
    case 'chat': {             // chatbot 聊天窗（含记忆引用标签）
      skipIntroGuide();
      sim(9 * 60 + 55);
      const wm = npcById('wangmeng');
      tp(wm.gx + 1, wm.gy, 'left');
      wm.state = 'talking';
      wm.dir = 'right';
      G.dialogueOpen = true;
      Chat.npc = wm;
      document.getElementById('chat').classList.remove('hidden');
      document.getElementById('chat-name').textContent = wm.p.name + ' · ' + wm.p.title;
      drawAvatar(document.getElementById('chat-avatar'), wm.p.look);
      Chat.updateStatus();
      Chat.histories.wangmeng = [
        { who: 'npc', text: '诶新同学！来得正好~ 正好有个事想找你——点下面「接需求」看看？' },
        { who: 'me', text: '今天有什么瓜吗？' },
        {
          who: 'npc', text: '跟你说个事，别外传——站会上 Peter 说 Q3 要「拥抱变化」，OKR 又加码了。',
          mem: { day: 1, min: 615, text: '站会上 Peter 说 Q3 要「拥抱变化」，OKR 又加码了' },
        },
        { who: 'me', text: '这个需求我接了！' },
        { who: 'npc', text: '太好了！去你的工位写代码吧（坐下后按住空格），写完回来找我~' },
      ];
      Quests.state.pm1.status = 'active';
      Chat.renderLog();
      Chat.renderChips();
      break;
    }
    case 'brain': {            // 大脑面板：需求值 + 记忆流
      skipIntroGuide();
      acceptPm1();
      G.attendedStandup = true;
      G.player.hasLunch = true;
      sim(14 * 60 + 40);
      const lg = npcById('ligong');
      G.brainTarget = lg;
      tp(Math.max(1, lg.gx - 1), lg.gy + 1, 'right');
      break;
    }
    case 'god': {              // 全员动向（multi-agent 上帝视角）
      skipIntroGuide();
      acceptPm1();
      G.attendedStandup = true;
      G.player.hasLunch = true;
      sim(15 * 60 + 10);
      G.godOpen = true;
      tp(20, 12, 'down');
      break;
    }
    case 'night': {            // 夜晚灯光：卷王加班与班车指引
      skipIntroGuide();
      acceptPm1();
      G.attendedStandup = true;
      G.player.hasLunch = true;
      Quests.state.pm1.progress = 100;
      Quests.state.pm1.status = 'done';
      sim(21 * 60 + 6);
      tp(26, 18, 'right');
      break;
    }
  }

  /* 冻结世界，刷新一次 UI，等待截图 */
  G.paused = true;
  hudUpdate(); objectiveUpdate(); brainPanelUpdate(); godPanelUpdate();
  if (G.dialogueOpen) Chat.updateStatus();
})();
