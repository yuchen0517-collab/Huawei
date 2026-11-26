/**
 * 卡面文案（正文 desc / 效果 effect）
 * ============================================================
 * card_registry.json 目前只有规则字段（family / quote_board / cooldown / uses_per_game），
 * 没有给人看的正文和效果。这里放一份占位文案，id 与注册表一一对应；
 * 将来引擎补了 desc / effect 字段，把 cardRegistry.js 里的来源改成 registry 即可，UI 不用动。
 */
export const CARD_COPY = {
  anchor_offer: {
    desc: '先开一个偏高的价，把整场谈判拉到这个价位附近。下一回合不能用。',
    effect: '对方下一轮的还价被拉到这个价位附近'
  },
  conditional_concession: {
    desc: '我方让一步，但必须换来对方的一个明确承诺。',
    effect: '让步进新版本，同时挂上对方的一条承诺'
  },
  issue_bundle: {
    desc: '两件事绑在一起谈：我方在这件上让，换对方在那件上给准数。',
    effect: '两处条款同时进同一版本，不能分开接受'
  },
  issue_split: {
    desc: '把一件事拆成两半，先谈容易谈成的那一半。每局只能用一次。',
    effect: '只动半个议题，另一半维持原状'
  },
  effective_condition: {
    desc: '给谈好的条款加个前提：对方先做到某件事，这条款才算数。',
    effect: '对方做到前提，条款才开始生效'
  },
  performance_node: {
    desc: '把一次性交付拆成三步，每步都查一次。对方中途反悔，我方可以停。',
    effect: '交付分三段，可逐段核查和暂停'
  },
  exit_clause: {
    desc: '在协议里写清楚：出现某种情况时，我方可以合法退出，不算违约。',
    effect: '触发条件成立时可合法退出，不算违约'
  },
  final_offer: {
    desc: '摊牌价。说了就不能再改，对方只能接受或散场。每局只能用一次。',
    effect: '对方只能接受或结束，之后不得再改'
  },
  probe_priority: {
    desc: '不给条件，只问对方最在意哪一条，看它真正的排序。',
    effect: '拿到对方真实的议题排序'
  },
  demand_basis: {
    desc: '让对方拿出证据。拿不出来，它那条主张就站不住。',
    effect: '拿到对方主张的来源，或它的沉默'
  },
  verify_capacity: {
    desc: '让对方证明自己做得到。做不到的那一段会当场露出来。',
    effect: '拿到对方产能的可信度评估'
  },
  adjourn: {
    desc: '暂停这一轮，把谈判挪到场下先谈，躲开正在变差的局面。',
    effect: '本轮计时暂停，谈判转入场下'
  },
  mediation: {
    desc: '请第三方进来评理，把两方僵住的事变成多方商量。',
    effect: '第三方进入程序，双边变多方'
  },
  public_commitment: {
    desc: '公开表个态，记一笔形象分。但以后反悔，信任分要掉。',
    effect: '立场写入承诺账本，反悔扣信任'
  }
};
