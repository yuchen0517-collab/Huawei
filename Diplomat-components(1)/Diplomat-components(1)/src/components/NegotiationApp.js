import { IconSprite } from './IconSprite.js';
import { Topbar } from './Topbar.js';
import { StrategyPanel } from './StrategyPanel.js';
import { DialogueStage, ReportFab } from './DialogueStage.js';
import { SituationPanel } from './SituationPanel.js';
import { Modal } from './Modal.js';
import { TreeDrawer } from './Drawer.js';
import { Toast } from './Toast.js';
import { strategyCatalog, topic, initialSpeeches } from '../domain/negotiation.js';

/**
 * 教练建议栏已并入右侧态势栏，作为手风琴的第一格（见 SituationPanel 里的 CoachSlot）。
 * 它不再是页面底部居中的悬浮条；内容由 main.js 的 renderCoach() 填充。
 */
export function NegotiationApp({ state, usedActionPoints, canEndTurn, baseActions = [], ttsPrefs = {}, ttsMode = 'system', speechSize = 'normal', ttsSupported = true, ttsVoices = [], ttsVoiceInfo = {}, ttsVoicePack = false }) {
  // 徽标读真实未读数（事件清单会一直变长，不能再拿 0/1 表示）。
  const unreadEvents = Math.max(
    0,
    (state.events || []).length - (Number(state.eventReadCount) || 0)
  );
  return `${IconSprite()}<div class="stage-bg" aria-hidden="true"><div class="gradient-waves-container" id="stageWaves"></div></div><div class="grain" aria-hidden="true"></div><div class="app-shell">
    ${Topbar({ topic, round: state.round, maxRounds: state.maxRounds, unreadEvents })}
    <main class="workspace" id="workspace">
      ${StrategyPanel({ strategies: strategyCatalog, selectedIds: state.selectedIds, used: usedActionPoints, total: state.actionPoints, canEndTurn, version: state.version, phase: state.phase, baseActions })}
      ${DialogueStage({ speeches: initialSpeeches, ttsPrefs, ttsMode, speechSize, ttsSupported, ttsVoices, ttsVoiceInfo, ttsVoicePack })}
      ${SituationPanel({ metrics: state.metrics, deltas: state.metricDeltas, opponentDeltas: state.opponentDeltas })}
    </main>
  </div>${TreeDrawer({ topic, round: state.round, nodeCount: (state.log || []).length + 1 })}${ReportFab()}${Modal()}${Toast()}`;
}