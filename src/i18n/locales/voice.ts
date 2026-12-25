import type { Messages } from '../en';

/**
 * Voice card text for every language but English, kept in one file so the
 * feature's strings travel together. Each language file points at its entry.
 */

type VoiceMessages = Messages['voice'];

export const voiceEs: VoiceMessages = {
  card: {
    addVoice: "+ Voz",
    addVoiceHint: "Graba tu voz para la carta {index}",
    hasVoice: "🔊 Voz",
    hasVoiceHint: "La carta {index} tiene tu voz. Escúchala, grábala de nuevo o quítala",
  },
  menu: {
    title: "Tu voz",
    play: "Escuchar",
    rerecord: "Grabar de nuevo",
    remove: "Quitar voz",
  },
  recorder: {
    title: "Graba tu voz",
    sayIt: "Dilo a tu manera",
    untitledCard: "Esta carta",
    explainer: "Hasta {seconds} segundos. Suena en voz alta en cuanto el grupo adivina esta carta.",
    recordA11y: "Empezar a grabar",
    stopA11y: "Parar de grabar",
    tapToRecord: "Toca para grabar",
    secondsLeft_one: "Queda {count} segundo",
    secondsLeft_other: "Quedan {count} segundos",
    ready: "Listo. Escúchala o toca para grabar de nuevo.",
    play: "Escuchar",
    remove: "Quitar",
    save: "Usar esta",
    failedTitle: "No se grabó",
    failedBody: "Algo detuvo la grabación. Inténtalo de nuevo.",
    micOffTitle: "El micrófono está desactivado",
    micOffBody: "Activa el micrófono para Charades en Ajustes para grabar tu voz.",
    openSettings: "Abrir Ajustes",
  },
  recap: {
    playA11y: "Escuchar la voz de {card}",
  },
  shareNote_one: "🔊 {count} grabación de voz solo viaja en el archivo. Los códigos y enlaces llevan el texto.",
  shareNote_other: "🔊 {count} grabaciones de voz solo viajan en el archivo. Los códigos y enlaces llevan el texto.",
  validation: {
    bad: "La grabación de la carta {index} no es un audio que la app pueda reproducir.",
    tooLarge: "La grabación de la carta {index} es demasiado larga.",
  },
};

export const voiceFr: VoiceMessages = {
  card: {
    addVoice: "+ Voix",
    addVoiceHint: "Enregistrer votre voix pour la carte {index}",
    hasVoice: "🔊 Voix",
    hasVoiceHint: "La carte {index} a votre voix. L’écouter, la refaire ou la retirer",
  },
  menu: {
    title: "Votre voix",
    play: "Écouter",
    rerecord: "Réenregistrer",
    remove: "Retirer la voix",
  },
  recorder: {
    title: "Enregistrez votre voix",
    sayIt: "Dites-le à votre façon",
    untitledCard: "Cette carte",
    explainer: "Jusqu’à {seconds} secondes. Elle passe à voix haute dès que le groupe trouve cette carte.",
    recordA11y: "Lancer l’enregistrement",
    stopA11y: "Arrêter l’enregistrement",
    tapToRecord: "Touchez pour enregistrer",
    secondsLeft_one: "Encore {count} seconde",
    secondsLeft_other: "Encore {count} secondes",
    ready: "C’est dans la boîte. Écoutez-la ou touchez pour recommencer.",
    play: "Écouter",
    remove: "Retirer",
    save: "Garder",
    failedTitle: "L’enregistrement a échoué",
    failedBody: "Quelque chose a interrompu l’enregistrement. Réessayez.",
    micOffTitle: "Le micro est désactivé",
    micOffBody: "Activez le micro pour Charades dans Réglages pour enregistrer votre voix.",
    openSettings: "Ouvrir Réglages",
  },
  recap: {
    playA11y: "Écouter la voix de {card}",
  },
  shareNote_one: "🔊 {count} enregistrement ne voyage que dans le fichier. Les codes et liens transportent le texte.",
  shareNote_other: "🔊 {count} enregistrements ne voyagent que dans le fichier. Les codes et liens transportent le texte.",
  validation: {
    bad: "L’enregistrement de la carte {index} n’est pas un son que l’app peut lire.",
    tooLarge: "L’enregistrement de la carte {index} est trop long.",
  },
};

export const voiceDe: VoiceMessages = {
  card: {
    addVoice: "+ Stimme",
    addVoiceHint: "Deine Stimme für Karte {index} aufnehmen",
    hasVoice: "🔊 Stimme",
    hasVoiceHint: "Karte {index} hat deine Stimme. Abspielen, neu aufnehmen oder entfernen",
  },
  menu: {
    title: "Deine Stimme",
    play: "Abspielen",
    rerecord: "Neu aufnehmen",
    remove: "Stimme entfernen",
  },
  recorder: {
    title: "Stimme aufnehmen",
    sayIt: "Sag es auf deine Art",
    untitledCard: "Diese Karte",
    explainer: "Bis zu {seconds} Sekunden. Sie wird laut abgespielt, sobald die Runde diese Karte errät.",
    recordA11y: "Aufnahme starten",
    stopA11y: "Aufnahme stoppen",
    tapToRecord: "Zum Aufnehmen tippen",
    secondsLeft_one: "Noch {count} Sekunde",
    secondsLeft_other: "Noch {count} Sekunden",
    ready: "Aufgenommen. Hör sie dir an oder tippe für eine neue Aufnahme.",
    play: "Abspielen",
    remove: "Entfernen",
    save: "Übernehmen",
    failedTitle: "Aufnahme fehlgeschlagen",
    failedBody: "Etwas hat die Aufnahme unterbrochen. Versuch es noch einmal.",
    micOffTitle: "Mikrofon ist aus",
    micOffBody: "Erlaube Charades in den Einstellungen das Mikrofon, um deine Stimme aufzunehmen.",
    openSettings: "Einstellungen öffnen",
  },
  recap: {
    playA11y: "Stimme für {card} abspielen",
  },
  shareNote_one: "🔊 {count} Sprachaufnahme reist nur in der Datei mit. Codes und Links enthalten den Text.",
  shareNote_other: "🔊 {count} Sprachaufnahmen reisen nur in der Datei mit. Codes und Links enthalten den Text.",
  validation: {
    bad: "Die Aufnahme auf Karte {index} kann die App nicht abspielen.",
    tooLarge: "Die Aufnahme auf Karte {index} ist zu lang.",
  },
};

export const voicePtBR: VoiceMessages = {
  card: {
    addVoice: "+ Voz",
    addVoiceHint: "Gravar sua voz para a carta {index}",
    hasVoice: "🔊 Voz",
    hasVoiceHint: "A carta {index} tem sua voz. Ouvir, gravar de novo ou remover",
  },
  menu: {
    title: "Sua voz",
    play: "Ouvir",
    rerecord: "Gravar de novo",
    remove: "Remover voz",
  },
  recorder: {
    title: "Grave sua voz",
    sayIt: "Fale do seu jeito",
    untitledCard: "Esta carta",
    explainer: "Até {seconds} segundos. Toca em voz alta assim que a galera acertar esta carta.",
    recordA11y: "Começar a gravar",
    stopA11y: "Parar de gravar",
    tapToRecord: "Toque para gravar",
    secondsLeft_one: "Falta {count} segundo",
    secondsLeft_other: "Faltam {count} segundos",
    ready: "Gravado. Ouça ou toque para gravar de novo.",
    play: "Ouvir",
    remove: "Remover",
    save: "Usar esta",
    failedTitle: "Não gravou",
    failedBody: "Algo interrompeu a gravação. Tente de novo.",
    micOffTitle: "O microfone está desligado",
    micOffBody: "Ative o microfone para o Charades em Ajustes para gravar sua voz.",
    openSettings: "Abrir Ajustes",
  },
  recap: {
    playA11y: "Ouvir a voz de {card}",
  },
  shareNote_one: "🔊 {count} gravação de voz só vai no arquivo. Códigos e links levam o texto.",
  shareNote_other: "🔊 {count} gravações de voz só vão no arquivo. Códigos e links levam o texto.",
  validation: {
    bad: "A gravação da carta {index} não é um áudio que o app consiga tocar.",
    tooLarge: "A gravação da carta {index} é longa demais.",
  },
};

export const voiceIt: VoiceMessages = {
  card: {
    addVoice: "+ Voce",
    addVoiceHint: "Registra la tua voce per la carta {index}",
    hasVoice: "🔊 Voce",
    hasVoiceHint: "La carta {index} ha la tua voce. Ascoltala, registrala di nuovo o toglila",
  },
  menu: {
    title: "La tua voce",
    play: "Ascolta",
    rerecord: "Registra di nuovo",
    remove: "Togli la voce",
  },
  recorder: {
    title: "Registra la tua voce",
    sayIt: "Dillo a modo tuo",
    untitledCard: "Questa carta",
    explainer: "Fino a {seconds} secondi. Parte ad alta voce appena il gruppo indovina questa carta.",
    recordA11y: "Inizia a registrare",
    stopA11y: "Ferma la registrazione",
    tapToRecord: "Tocca per registrare",
    secondsLeft_one: "Manca {count} secondo",
    secondsLeft_other: "Mancano {count} secondi",
    ready: "Fatto. Riascoltala o tocca per registrare di nuovo.",
    play: "Ascolta",
    remove: "Togli",
    save: "Usa questa",
    failedTitle: "Registrazione non riuscita",
    failedBody: "Qualcosa ha interrotto la registrazione. Riprova.",
    micOffTitle: "Il microfono è disattivato",
    micOffBody: "Attiva il microfono per Charades in Impostazioni per registrare la tua voce.",
    openSettings: "Apri Impostazioni",
  },
  recap: {
    playA11y: "Ascolta la voce di {card}",
  },
  shareNote_one: "🔊 {count} registrazione viaggia solo nel file. Codici e link portano il testo.",
  shareNote_other: "🔊 {count} registrazioni viaggiano solo nel file. Codici e link portano il testo.",
  validation: {
    bad: "La registrazione della carta {index} non è un audio che l’app può riprodurre.",
    tooLarge: "La registrazione della carta {index} è troppo lunga.",
  },
};

export const voiceJa: VoiceMessages = {
  card: {
    addVoice: "＋ 声",
    addVoiceHint: "カード{index}に声を録音",
    hasVoice: "🔊 声",
    hasVoiceHint: "カード{index}には声があります。再生、録り直し、削除",
  },
  menu: {
    title: "あなたの声",
    play: "再生",
    rerecord: "録り直す",
    remove: "声を削除",
  },
  recorder: {
    title: "声を録音",
    sayIt: "自由に言ってみよう",
    untitledCard: "このカード",
    explainer: "最大{seconds}秒。みんながこのカードを当てた瞬間に流れます。",
    recordA11y: "録音を開始",
    stopA11y: "録音を停止",
    tapToRecord: "タップして録音",
    secondsLeft_one: "あと{count}秒",
    secondsLeft_other: "あと{count}秒",
    ready: "録音できました。再生するか、タップして録り直せます。",
    play: "再生",
    remove: "削除",
    save: "これを使う",
    failedTitle: "録音できませんでした",
    failedBody: "録音が中断されました。もう一度お試しください。",
    micOffTitle: "マイクがオフです",
    micOffBody: "声を録音するには、設定でCharadesのマイクをオンにしてください。",
    openSettings: "設定を開く",
  },
  recap: {
    playA11y: "{card}の声を再生",
  },
  shareNote_one: "🔊 声の録音{count}件はファイルでのみ送れます。コードとリンクには文字だけが入ります。",
  shareNote_other: "🔊 声の録音{count}件はファイルでのみ送れます。コードとリンクには文字だけが入ります。",
  validation: {
    bad: "カード{index}の録音は再生できない形式です。",
    tooLarge: "カード{index}の録音が長すぎます。",
  },
};

export const voiceKo: VoiceMessages = {
  card: {
    addVoice: "+ 목소리",
    addVoiceHint: "카드 {index}에 목소리 녹음",
    hasVoice: "🔊 목소리",
    hasVoiceHint: "카드 {index}에 목소리가 있어요. 재생, 다시 녹음 또는 삭제",
  },
  menu: {
    title: "내 목소리",
    play: "재생",
    rerecord: "다시 녹음",
    remove: "목소리 삭제",
  },
  recorder: {
    title: "목소리 녹음",
    sayIt: "내 방식대로 말해 보세요",
    untitledCard: "이 카드",
    explainer: "최대 {seconds}초. 모두가 이 카드를 맞히는 순간 크게 재생돼요.",
    recordA11y: "녹음 시작",
    stopA11y: "녹음 중지",
    tapToRecord: "탭해서 녹음",
    secondsLeft_one: "{count}초 남음",
    secondsLeft_other: "{count}초 남음",
    ready: "녹음됐어요. 들어 보거나 탭해서 다시 녹음하세요.",
    play: "재생",
    remove: "삭제",
    save: "이걸로 할게요",
    failedTitle: "녹음되지 않았어요",
    failedBody: "무언가가 녹음을 멈췄어요. 다시 시도해 주세요.",
    micOffTitle: "마이크가 꺼져 있어요",
    micOffBody: "목소리를 녹음하려면 설정에서 Charades의 마이크를 켜 주세요.",
    openSettings: "설정 열기",
  },
  recap: {
    playA11y: "{card}의 목소리 재생",
  },
  shareNote_one: "🔊 목소리 녹음 {count}개는 파일로만 전달돼요. 코드와 링크에는 글자만 담겨요.",
  shareNote_other: "🔊 목소리 녹음 {count}개는 파일로만 전달돼요. 코드와 링크에는 글자만 담겨요.",
  validation: {
    bad: "카드 {index}의 녹음은 앱에서 재생할 수 없어요.",
    tooLarge: "카드 {index}의 녹음이 너무 길어요.",
  },
};

export const voiceZhHans: VoiceMessages = {
  card: {
    addVoice: "+ 语音",
    addVoiceHint: "为第{index}张卡录制你的声音",
    hasVoice: "🔊 语音",
    hasVoiceHint: "第{index}张卡有你的声音。播放、重录或删除",
  },
  menu: {
    title: "你的声音",
    play: "播放",
    rerecord: "重新录制",
    remove: "删除语音",
  },
  recorder: {
    title: "录制你的声音",
    sayIt: "用你的方式说出来",
    untitledCard: "这张卡",
    explainer: "最长{seconds}秒。大家猜中这张卡的那一刻会大声播放。",
    recordA11y: "开始录音",
    stopA11y: "停止录音",
    tapToRecord: "轻点开始录音",
    secondsLeft_one: "还剩{count}秒",
    secondsLeft_other: "还剩{count}秒",
    ready: "录好了。可以回放，或轻点重新录制。",
    play: "播放",
    remove: "删除",
    save: "就用这个",
    failedTitle: "没有录上",
    failedBody: "录音被打断了。请再试一次。",
    micOffTitle: "麦克风已关闭",
    micOffBody: "请在设置中为 Charades 打开麦克风，才能录制你的声音。",
    openSettings: "打开设置",
  },
  recap: {
    playA11y: "播放{card}的语音",
  },
  shareNote_one: "🔊 {count}段语音只能通过文件传送。二维码和链接只包含文字。",
  shareNote_other: "🔊 {count}段语音只能通过文件传送。二维码和链接只包含文字。",
  validation: {
    bad: "第{index}张卡的录音无法在应用中播放。",
    tooLarge: "第{index}张卡的录音太长。",
  },
};
