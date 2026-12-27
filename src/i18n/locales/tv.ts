import type { Messages } from '../en';

/**
 * TV scoreboard text for every language but English, kept in one file so the
 * feature's strings travel together. Each language file points at its entry
 * here.
 */

type TvMessages = Messages['tv'];

export const tvEs: TvMessages = {
  playing: 'Juegan {team}',
  holding: '{name} tiene el móvil',
  got: '{count} acertadas',
  upNext: 'Siguiente: {team}',
  finalScores: 'Resultado final',
  winner: '¡Ganan {team}!',
  tie: '¡Empate!',
};

export const tvFr: TvMessages = {
  playing: 'Au tour des {team}',
  holding: '{name} tient le téléphone',
  got: '{count} trouvées',
  upNext: 'Ensuite : {team}',
  finalScores: 'Scores finaux',
  winner: '{team} gagnent !',
  tie: 'Égalité !',
};

export const tvDe: TvMessages = {
  playing: '{team} sind dran',
  holding: '{name} hat das Handy',
  got: '{count} erraten',
  upNext: 'Als Nächstes: {team}',
  finalScores: 'Endstand',
  winner: '{team} gewinnen!',
  tie: 'Unentschieden!',
};

export const tvPtBR: TvMessages = {
  playing: 'Vez dos {team}',
  holding: '{name} está com o celular',
  got: '{count} acertos',
  upNext: 'Próximos: {team}',
  finalScores: 'Placar final',
  winner: '{team} venceram!',
  tie: 'Empate!',
};

export const tvIt: TvMessages = {
  playing: 'Tocca ai {team}',
  holding: '{name} ha il telefono',
  got: '{count} indovinate',
  upNext: 'Prossimi: {team}',
  finalScores: 'Punteggi finali',
  winner: 'Vincono i {team}!',
  tie: 'Pareggio!',
};

export const tvJa: TvMessages = {
  playing: '{team}の番',
  holding: '{name}がスマホを持っています',
  got: '{count}問正解',
  upNext: '次：{team}',
  finalScores: '最終スコア',
  winner: '{team}の勝ち！',
  tie: '引き分け！',
};

export const tvKo: TvMessages = {
  playing: '{team} 차례',
  holding: '{name} 님이 폰을 들고 있어요',
  got: '{count}개 맞힘',
  upNext: '다음: {team}',
  finalScores: '최종 점수',
  winner: '{team} 승리!',
  tie: '무승부!',
};

export const tvZhHans: TvMessages = {
  playing: '轮到{team}',
  holding: '{name}拿着手机',
  got: '猜中 {count} 个',
  upNext: '下一个：{team}',
  finalScores: '最终比分',
  winner: '{team}获胜！',
  tie: '平局！',
};
