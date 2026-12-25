import type { Messages } from '../en';

/**
 * Color theme and app icon text for every language but English, kept in
 * one file so the feature's strings travel together. Each language file
 * points at its entry.
 */

type LooksMessages = Messages['looks'];

export const looksEs: LooksMessages = {
  colorHeading: "Tema de color",
  iconHeading: "Icono de la app",
  note_one: "{count} de {total} desbloqueado. Juega más para desbloquear el resto.",
  note_other: "{count} de {total} desbloqueados. Juega más para desbloquear el resto.",
  unlock: {
    sunshine: "Tuyo desde el principio.",
    bubblegum: "Juega tu primera partida.",
    electric: "Juega 3 partidas.",
    lagoon: "Adivina 50 cartas.",
    grape: "Consigue 10 cartas en una ronda.",
    gold: "Juega 10 partidas.",
  },
  locked: {
    title: "🔒 {name} está bloqueado",
    progress: "Llevas {done} de {needed}.",
  },
  lockedA11y: "{name}, bloqueado",
  iconA11y: "Icono {name}",
  switch: {
    title: "¿Cambiar a {name}?",
    message: "La app se reinicia un segundo para repintarse. Tu partida, mazos y ajustes se conservan.",
    cancel: "Ahora no",
    confirm: "Cambiar",
  },
  iconFailed: {
    title: "No se pudo cambiar el icono",
    message: "Inténtalo de nuevo en un momento.",
  },
  unlocked: {
    title_one: "¡Nuevo estilo desbloqueado!",
    title_other: "¡Nuevos estilos desbloqueados!",
    message_one: "{names}: un nuevo tema de color e icono. Pruébalo en Ajustes.",
    message_other: "{names}: nuevos temas de color e iconos. Pruébalos en Ajustes.",
    later: "Luego",
    open: "Probar",
  },
  names: {
    sunshine: "Sol",
    bubblegum: "Chicle",
    electric: "Eléctrico",
    lagoon: "Laguna",
    grape: "Uva",
    gold: "Oro",
  },
};

export const looksFr: LooksMessages = {
  colorHeading: "Thème de couleur",
  iconHeading: "Icône de l’app",
  note_one: "{count} sur {total} débloqué. Jouez encore pour débloquer le reste.",
  note_other: "{count} sur {total} débloqués. Jouez encore pour débloquer le reste.",
  unlock: {
    sunshine: "À vous dès le départ.",
    bubblegum: "Jouez votre première partie.",
    electric: "Jouez 3 parties.",
    lagoon: "Faites deviner 50 cartes.",
    grape: "Trouvez 10 cartes en une manche.",
    gold: "Jouez 10 parties.",
  },
  locked: {
    title: "🔒 {name} est verrouillé",
    progress: "Pour l’instant : {done} sur {needed}.",
  },
  lockedA11y: "{name}, verrouillé",
  iconA11y: "Icône {name}",
  switch: {
    title: "Passer à {name} ?",
    message: "L’app redémarre une seconde pour se repeindre. Votre partie, vos paquets et vos réglages sont conservés.",
    cancel: "Pas maintenant",
    confirm: "Changer",
  },
  iconFailed: {
    title: "Impossible de changer l’icône",
    message: "Réessayez dans un instant.",
  },
  unlocked: {
    title_one: "Nouveau style débloqué !",
    title_other: "Nouveaux styles débloqués !",
    message_one: "{names} : un nouveau thème de couleur et une icône. Essayez-le dans Réglages.",
    message_other: "{names} : de nouveaux thèmes de couleur et icônes. Essayez-les dans Réglages.",
    later: "Plus tard",
    open: "Essayer",
  },
  names: {
    sunshine: "Soleil",
    bubblegum: "Chewing-gum",
    electric: "Électrique",
    lagoon: "Lagon",
    grape: "Raisin",
    gold: "Or",
  },
};

export const looksDe: LooksMessages = {
  colorHeading: "Farbthema",
  iconHeading: "App-Symbol",
  note_one: "{count} von {total} freigeschaltet. Spiel weiter, um den Rest freizuschalten.",
  note_other: "{count} von {total} freigeschaltet. Spiel weiter, um den Rest freizuschalten.",
  unlock: {
    sunshine: "Gehört dir von Anfang an.",
    bubblegum: "Spiel dein erstes Spiel.",
    electric: "Spiel 3 Spiele.",
    lagoon: "Errate 50 Karten.",
    grape: "Schaff 10 Karten in einer Runde.",
    gold: "Spiel 10 Spiele.",
  },
  locked: {
    title: "🔒 {name} ist gesperrt",
    progress: "Bisher: {done} von {needed}.",
  },
  lockedA11y: "{name}, gesperrt",
  iconA11y: "App-Symbol {name}",
  switch: {
    title: "Zu {name} wechseln?",
    message: "Die App startet kurz neu, um sich neu zu zeichnen. Dein Spiel, deine Decks und Einstellungen bleiben erhalten.",
    cancel: "Nicht jetzt",
    confirm: "Wechseln",
  },
  iconFailed: {
    title: "Symbol konnte nicht geändert werden",
    message: "Versuch es gleich noch einmal.",
  },
  unlocked: {
    title_one: "Neuer Look freigeschaltet!",
    title_other: "Neue Looks freigeschaltet!",
    message_one: "{names}: ein neues Farbthema und App-Symbol. Probier es in den Einstellungen aus.",
    message_other: "{names}: neue Farbthemen und App-Symbole. Probier sie in den Einstellungen aus.",
    later: "Später",
    open: "Ausprobieren",
  },
  names: {
    sunshine: "Sonne",
    bubblegum: "Kaugummi",
    electric: "Elektrisch",
    lagoon: "Lagune",
    grape: "Traube",
    gold: "Gold",
  },
};

export const looksPtBR: LooksMessages = {
  colorHeading: "Tema de cor",
  iconHeading: "Ícone do app",
  note_one: "{count} de {total} desbloqueado. Jogue mais para desbloquear o resto.",
  note_other: "{count} de {total} desbloqueados. Jogue mais para desbloquear o resto.",
  unlock: {
    sunshine: "Seu desde o começo.",
    bubblegum: "Jogue sua primeira partida.",
    electric: "Jogue 3 partidas.",
    lagoon: "Acerte 50 cartas.",
    grape: "Acerte 10 cartas numa rodada.",
    gold: "Jogue 10 partidas.",
  },
  locked: {
    title: "🔒 {name} está bloqueado",
    progress: "Até agora: {done} de {needed}.",
  },
  lockedA11y: "{name}, bloqueado",
  iconA11y: "Ícone {name}",
  switch: {
    title: "Mudar para {name}?",
    message: "O app reinicia por um segundo para se repintar. Sua partida, baralhos e ajustes ficam salvos.",
    cancel: "Agora não",
    confirm: "Mudar",
  },
  iconFailed: {
    title: "Não deu para mudar o ícone",
    message: "Tente de novo daqui a pouco.",
  },
  unlocked: {
    title_one: "Novo visual desbloqueado!",
    title_other: "Novos visuais desbloqueados!",
    message_one: "{names}: um novo tema de cor e ícone. Experimente em Ajustes.",
    message_other: "{names}: novos temas de cor e ícones. Experimente em Ajustes.",
    later: "Depois",
    open: "Experimentar",
  },
  names: {
    sunshine: "Sol",
    bubblegum: "Chiclete",
    electric: "Elétrico",
    lagoon: "Lagoa",
    grape: "Uva",
    gold: "Ouro",
  },
};

export const looksIt: LooksMessages = {
  colorHeading: "Tema colore",
  iconHeading: "Icona dell’app",
  note_one: "{count} su {total} sbloccato. Gioca ancora per sbloccare il resto.",
  note_other: "{count} su {total} sbloccati. Gioca ancora per sbloccare il resto.",
  unlock: {
    sunshine: "Tuo fin dall’inizio.",
    bubblegum: "Gioca la tua prima partita.",
    electric: "Gioca 3 partite.",
    lagoon: "Indovina 50 carte.",
    grape: "Fai 10 carte in un round.",
    gold: "Gioca 10 partite.",
  },
  locked: {
    title: "🔒 {name} è bloccato",
    progress: "Finora: {done} su {needed}.",
  },
  lockedA11y: "{name}, bloccato",
  iconA11y: "Icona {name}",
  switch: {
    title: "Passare a {name}?",
    message: "L’app si riavvia per un secondo per ridipingersi. Partita, mazzi e impostazioni restano.",
    cancel: "Non ora",
    confirm: "Cambia",
  },
  iconFailed: {
    title: "Impossibile cambiare l’icona",
    message: "Riprova tra un attimo.",
  },
  unlocked: {
    title_one: "Nuovo look sbloccato!",
    title_other: "Nuovi look sbloccati!",
    message_one: "{names}: un nuovo tema colore e un’icona. Provalo in Impostazioni.",
    message_other: "{names}: nuovi temi colore e icone. Provali in Impostazioni.",
    later: "Dopo",
    open: "Prova",
  },
  names: {
    sunshine: "Sole",
    bubblegum: "Gomma",
    electric: "Elettrico",
    lagoon: "Laguna",
    grape: "Uva",
    gold: "Oro",
  },
};

export const looksJa: LooksMessages = {
  colorHeading: "カラーテーマ",
  iconHeading: "アプリアイコン",
  note_one: "{total}個中{count}個解放済み。遊ぶほど解放されます。",
  note_other: "{total}個中{count}個解放済み。遊ぶほど解放されます。",
  unlock: {
    sunshine: "最初から使えます。",
    bubblegum: "初めてのゲームを遊ぶ。",
    electric: "ゲームを3回遊ぶ。",
    lagoon: "カードを50枚当てる。",
    grape: "1ラウンドで10枚当てる。",
    gold: "ゲームを10回遊ぶ。",
  },
  locked: {
    title: "🔒 {name}はまだロック中",
    progress: "現在：{needed}中{done}。",
  },
  lockedA11y: "{name}、ロック中",
  iconA11y: "{name}のアプリアイコン",
  switch: {
    title: "{name}に切り替えますか？",
    message: "描き直すためにアプリが一瞬再起動します。ゲーム、デッキ、設定はそのまま残ります。",
    cancel: "今はしない",
    confirm: "切り替える",
  },
  iconFailed: {
    title: "アイコンを変更できませんでした",
    message: "少し待ってからもう一度お試しください。",
  },
  unlocked: {
    title_one: "新しいルックを解放！",
    title_other: "新しいルックを解放！",
    message_one: "{names}：新しいカラーテーマとアプリアイコン。設定で試してみよう。",
    message_other: "{names}：新しいカラーテーマとアプリアイコン。設定で試してみよう。",
    later: "あとで",
    open: "試す",
  },
  names: {
    sunshine: "サンシャイン",
    bubblegum: "バブルガム",
    electric: "エレクトリック",
    lagoon: "ラグーン",
    grape: "グレープ",
    gold: "ゴールド",
  },
};

export const looksKo: LooksMessages = {
  colorHeading: "색상 테마",
  iconHeading: "앱 아이콘",
  note_one: "{total}개 중 {count}개 잠금 해제. 더 플레이하면 나머지도 열려요.",
  note_other: "{total}개 중 {count}개 잠금 해제. 더 플레이하면 나머지도 열려요.",
  unlock: {
    sunshine: "처음부터 쓸 수 있어요.",
    bubblegum: "첫 게임을 플레이하세요.",
    electric: "게임 3판을 플레이하세요.",
    lagoon: "카드 50장을 맞히세요.",
    grape: "한 라운드에 10장을 맞히세요.",
    gold: "게임 10판을 플레이하세요.",
  },
  locked: {
    title: "🔒 {name} 잠김",
    progress: "지금까지: {needed}개 중 {done}개.",
  },
  lockedA11y: "{name}, 잠김",
  iconA11y: "{name} 앱 아이콘",
  switch: {
    title: "{name}(으)로 바꿀까요?",
    message: "화면을 새로 그리려고 앱이 잠깐 다시 시작돼요. 게임, 덱, 설정은 모두 그대로예요.",
    cancel: "나중에",
    confirm: "바꾸기",
  },
  iconFailed: {
    title: "아이콘을 바꾸지 못했어요",
    message: "잠시 후 다시 시도해 주세요.",
  },
  unlocked: {
    title_one: "새 룩 잠금 해제!",
    title_other: "새 룩 잠금 해제!",
    message_one: "{names}: 새 색상 테마와 앱 아이콘이에요. 설정에서 써 보세요.",
    message_other: "{names}: 새 색상 테마와 앱 아이콘이에요. 설정에서 써 보세요.",
    later: "나중에",
    open: "써 보기",
  },
  names: {
    sunshine: "햇살",
    bubblegum: "버블껌",
    electric: "일렉트릭",
    lagoon: "라군",
    grape: "포도",
    gold: "골드",
  },
};

export const looksZhHans: LooksMessages = {
  colorHeading: "颜色主题",
  iconHeading: "应用图标",
  note_one: "已解锁 {count}/{total}。多玩几局就能解锁其余的。",
  note_other: "已解锁 {count}/{total}。多玩几局就能解锁其余的。",
  unlock: {
    sunshine: "一开始就有。",
    bubblegum: "玩第一局游戏。",
    electric: "玩 3 局游戏。",
    lagoon: "猜中 50 张卡。",
    grape: "一轮猜中 10 张卡。",
    gold: "玩 10 局游戏。",
  },
  locked: {
    title: "🔒 {name}尚未解锁",
    progress: "目前进度：{done}/{needed}。",
  },
  lockedA11y: "{name}，未解锁",
  iconA11y: "{name}应用图标",
  switch: {
    title: "切换到{name}？",
    message: "应用会重启一秒钟来重新绘制。你的游戏、卡组和设置都会保留。",
    cancel: "以后再说",
    confirm: "切换",
  },
  iconFailed: {
    title: "无法更换图标",
    message: "请稍后再试。",
  },
  unlocked: {
    title_one: "解锁新外观！",
    title_other: "解锁新外观！",
    message_one: "{names}：新的颜色主题和应用图标。去设置里试试吧。",
    message_other: "{names}：新的颜色主题和应用图标。去设置里试试吧。",
    later: "以后",
    open: "去试试",
  },
  names: {
    sunshine: "阳光",
    bubblegum: "泡泡糖",
    electric: "电光",
    lagoon: "泻湖",
    grape: "葡萄",
    gold: "金色",
  },
};
