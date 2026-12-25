import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { featuredDeckIds, isKidsDeck, visibleDecks } from '@/decks/audience';
import { DEFAULT_DECK_EMOJI, MIN_PLAYABLE_CARDS, type DeckSummary } from '@/decks/types';
import { friendBoard, topRivalry, type Friend, type Rivalry } from '@/game/friends';
import { playStats, type PlayStats } from '@/game/stats';
import { standings } from '@/game/scoring';
import { isJustPlay, makeJustPlayTeam } from '@/game/teams';
import { nextRoundSeconds, settingsForMode, type Session } from '@/game/types';
import { matchTeams, nextMatch, type Tournament } from '@/game/tournament';
import { CardPreview } from '@/home/CardPreview';
import { DECK_SORTS, orderDecks, playCounts } from '@/home/deckOrder';
import { DecksPage } from '@/home/DecksPage';
import { MePage } from '@/home/MePage';
import { mixLens, PlayPage, type Lens } from '@/home/PlayPage';
import { DailyBanner } from '@/home/DailyBanner';
import { todaysBundledDeck, useStartDaily, useTodaysDaily } from '@/hooks/useDaily';
import { useDatabase } from '@/hooks/useDatabase';
import type { StartRequest } from '@/game/startRequest';
import { useShortcutRequests } from '@/native/shortcuts';
import { useNewGameStore } from '@/hooks/useNewGameStore';
import { useSessionStore } from '@/hooks/useSessionStore';
import { useTournamentStore } from '@/hooks/useTournamentStore';
import { useSettingsStore } from '@/hooks/useSettings';
import { useStartGame } from '@/hooks/useStartGame';
import { getDeck, listDeckSummaries, searchDeckSummaries, setFavorite } from '@/storage/deckRepo';
import { getResumableSession, listSessions } from '@/storage/sessionRepo';
import { t, type MessageKey } from '@/i18n';
import { teamName } from '@/i18n/gameText';
import { BottomBar, useBottomBarHeight, type BottomTab } from '@/ui/BottomBar';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { color, font, radius, space } from '@/ui/tokens';

// Labels are keys, translated on render.
const TABS: readonly (Omit<BottomTab, 'label'> & { labelKey: MessageKey })[] = [
  { key: 'decks', labelKey: 'home.tabs.decks', icon: 'decks' },
  { key: 'play', labelKey: 'home.tabs.play', icon: 'play' },
  { key: 'me', labelKey: 'home.tabs.me', icon: 'user' },
];

const PLAY = 1;

/**
 * Home: three pages side by side — Decks, Play, You — and you swipe between
 * them. It opens on Play, the way a camera app opens on the camera, because
 * the thing almost everyone wants is to start a game.
 */
export default function HomeScreen() {
  const router = useRouter();
  const database = useDatabase();
  const onboarded = useSettingsStore((s) => s.onboarded);
  const quickMode = useSettingsStore((s) => s.quickMode);
  const setSetting = useSettingsStore((s) => s.set);
  const setGameMode = useNewGameStore((s) => s.setGameMode);
  const setDraftSeconds = useNewGameStore((s) => s.setRoundSeconds);
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollView>(null);
  const bar = useBottomBarHeight();

  const resumeSession = useSessionStore((s) => s.resumeSession);
  const tournament = useTournamentStore((s) => s.tournament);
  const resetDraft = useNewGameStore((s) => s.reset);
  const toggleDeck = useNewGameStore((s) => s.toggleDeck);
  const { start, starting } = useStartGame();
  const { start: startDaily } = useStartDaily();
  const playedDailyToday = useTodaysDaily() !== null;
  const { start: startParam } = useLocalSearchParams<{ start?: string }>();

  const [page, setPage] = useState(PLAY);
  const [all, setAll] = useState<DeckSummary[] | null>(null);
  const [found, setFound] = useState<DeckSummary[] | null>(null);
  const [query, setQuery] = useState('');
  const [saved, setSaved] = useState<Session | null>(null);
  const [stats, setStats] = useState<PlayStats | null>(null);
  const [friends, setFriends] = useState<{ board: Friend[]; rivalry: Rivalry | null }>({ board: [], rivalry: null });
  const [lensIndex, setLensIndex] = useState(0);
  const [plays, setPlays] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [peeking, setPeeking] = useState<Lens | null>(null);
  const deckSort = useSettingsStore((s) => s.deckSort);
  const quickSeconds = useSettingsStore((s) => s.quickSeconds);
  const familyMode = useSettingsStore((s) => s.familyMode);

  // Everything is reloaded on focus, so coming back from a game, the editor or
  // an import shows what just changed.
  useFocusEffect(
    useCallback(() => {
      if (database.status !== 'ready') return;

      let cancelled = false;
      const { db } = database;

      void (async () => {
        const [decks, session, history] = await Promise.all([
          listDeckSummaries(db),
          getResumableSession(db),
          listSessions(db),
        ]);
        if (cancelled) return;
        setAll(decks);
        setSaved(session);
        const now = new Date();
        const current = playStats(history, now);
        setStats(current);
        setFriends({ board: friendBoard(history), rivalry: topRivalry(history) });
        setPlays(playCounts(history));
      })();

      return () => {
        cancelled = true;
      };
    }, [database]),
  );

  useFocusEffect(
    useCallback(() => {
      if (database.status !== 'ready' || !query.trim()) {
        setFound(null);
        return;
      }
      let cancelled = false;
      void searchDeckSummaries(database.db, query).then((results) => {
        if (!cancelled) setFound(results);
      });
      return () => {
        cancelled = true;
      };
    }, [database, query]),
  );

  // Seasonal decks are featured by today's date. Worked out once per visit to
  // home, which is often enough for something that changes a few times a year.
  const featured = useMemo(() => (all ? featuredDeckIds(new Date()) : new Set<string>()), [all]);

  // Favourites first, then decks in season (and in family mode, the kids'
  // decks), then the chosen sort, on the carousel and in the grid. Family
  // mode leaves out the teen decks everywhere.
  const boosted = useMemo(() => {
    const ids = new Set(featured);
    if (familyMode) for (const d of all ?? []) if (isKidsDeck(d)) ids.add(d.id);
    return ids;
  }, [featured, familyMode, all]);
  const ordered = useMemo(
    () => (all ? orderDecks(visibleDecks(all, familyMode), deckSort, plays, boosted) : null),
    [all, familyMode, deckSort, plays, boosted],
  );
  const orderedFound = useMemo(
    () => (found ? orderDecks(visibleDecks(found, familyMode), deckSort, plays, boosted) : null),
    [found, familyMode, deckSort, plays, boosted],
  );

  const lenses = useMemo<Lens[]>(() => {
    if (!ordered) return [];
    const decks = ordered.map((d) => ({
      key: d.id,
      name: d.name,
      accent: d.accentColor,
      deckIds: [d.id],
      cardCount: d.cardCount,
      emoji: d.emoji ?? DEFAULT_DECK_EMOJI,
      favorite: d.favorite,
      inSeason: featured.has(d.id),
    }));
    return [mixLens(ordered), ...decks];
  }, [ordered, featured]);

  // Today's deck in the phone's language, for the daily challenge pill.
  const dailyId = todaysBundledDeck(new Date())?.id;
  const dailyDeckName = all?.find((d) => d.id === dailyId)?.name;

  // Opened by Siri or the widget, asking to start something: charades:///?start=play
  // plays today's deck at once; start=daily opens the daily challenge (or
  // today's score, if it has been played). Each request is acted on once.
  // Siri's "Start Charades" arrives the same way, from modules/charades-shortcuts.
  const [shortcutRequest, setShortcutRequest] = useState<StartRequest | null>(null);
  useShortcutRequests(setShortcutRequest);
  const handledStart = useRef<string | null>(null);
  useEffect(() => {
    const request = (typeof startParam === 'string' ? startParam : null) ?? shortcutRequest;
    if (!request) {
      handledStart.current = null;
      return;
    }
    if (!onboarded || database.status !== 'ready' || lenses.length === 0) return;
    if (handledStart.current === request) return;
    handledStart.current = request;
    if (startParam) router.setParams({ start: undefined });
    setShortcutRequest(null);
    if (request === 'daily') {
      if (playedDailyToday) router.push('/daily');
      else void startDaily();
    } else if (request === 'play') {
      const lens = lenses.find((l) => l.key === dailyId) ?? lenses[0]!;
      const settings = { ...settingsForMode(quickMode), roundSeconds: quickSeconds };
      void start({
        deckIds: lens.deckIds,
        teams: [makeJustPlayTeam()],
        settings: quickMode === 'threeRounds' ? settings : { ...settings, winCondition: { kind: 'endless' } },
      });
    }
  }, [startParam, shortcutRequest, onboarded, database.status, lenses, playedDailyToday, dailyId, quickMode, quickSeconds, router, start, startDaily]);

  if (!onboarded) return <Redirect href="/welcome" />;

  const goTo = (index: number) => {
    pager.current?.scrollTo({ x: index * width, animated: true });
    setPage(index);
  };

  // One tap plays an endless game: keep passing the phone round until you
  // stop. Three-round mode still ends when the hat is cleared.
  const quickPlay = (lens: Lens) => {
    const settings = { ...settingsForMode(quickMode), roundSeconds: quickSeconds };
    void start({
      deckIds: lens.deckIds,
      teams: [makeJustPlayTeam()],
      settings: quickMode === 'threeRounds' ? settings : { ...settings, winCondition: { kind: 'endless' } },
    });
  };

  const setup = (lens: Lens) => {
    resetDraft();
    setGameMode(quickMode);
    // Setup starts from the round length already picked on Play.
    setDraftSeconds(quickSeconds);
    for (const id of lens.deckIds) toggleDeck(id);
    router.push(lens.key === 'mix' ? '/new/decks' : '/new/teams');
  };

  const favorite = async (lens: Lens) => {
    const id = lens.deckIds[0];
    if (!id || database.status !== 'ready' || !all) return;
    await setFavorite(database.db, id, !lens.favorite);
    const next = all.map((d) => (d.id === id ? { ...d, favorite: !lens.favorite } : d));
    setAll(next);
    // The deck moves in the order; keep it under the shutter as it does.
    // Mix is lens 0, so a deck's lens is its place in the order plus one.
    setLensIndex(orderDecks(visibleDecks(next, familyMode), deckSort, plays, boosted).findIndex((d) => d.id === id) + 1);
  };

  const chooseSort = () =>
    Alert.alert(
      t('home.sort.title'),
      t('home.sort.message'),
      [
        ...DECK_SORTS.map((option) => ({
          text: option.key === deckSort ? t('home.sort.current', { label: t(option.labelKey) }) : t(option.labelKey),
          onPress: () => setSetting('deckSort', option.key),
        })),
        { text: t('common.cancel'), style: 'cancel' as const },
      ],
    );

  const resume = async () => {
    if (!saved || database.status !== 'ready') return;
    const loaded = await Promise.all(saved.deckIds.map((id) => getDeck(database.db, id)));
    const decks = loaded.flatMap((deck) =>
      deck ? [{ id: deck.id, name: deck.name, accentColor: deck.accentColor, cards: deck.cards }] : [],
    );
    // A deck deleted since the game started would leave nothing to draw.
    if (decks.length === 0) {
      setSaved(null);
      return;
    }
    resumeSession(saved, decks, Date.now() >>> 0);
    router.push('/round/standings');
  };

  const sortOption = DECK_SORTS.find((option) => option.key === deckSort);

  return (
    <View style={styles.screen}>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentOffset={{ x: PLAY * width, y: 0 }}
        onLayout={() => pager.current?.scrollTo({ x: page * width, animated: false })}
        scrollEventThrottle={16}
        onScroll={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / width);
          if (next !== page && next >= 0 && next < TABS.length) setPage(next);
        }}
      >
        <DecksPage
          decks={query.trim() ? orderedFound : ordered}
          error={database.status === 'error' ? database.message : undefined}
          query={query}
          onQuery={setQuery}
          onOpen={(id) => router.push(`/decks/${id}`)}
          onNew={() => router.push('/decks/edit/new')}
          onImport={() => router.push('/decks/import')}
          onGroup={() => router.push('/decks/group')}
          bottomInset={bar}
          featured={featured}
        />
        <PlayPage
          lenses={lenses}
          selected={Math.min(lensIndex, Math.max(0, lenses.length - 1))}
          onSelect={setLensIndex}
          onPlay={quickPlay}
          onSetup={setup}
          onOpenDeck={(lens) => {
            const id = lens.deckIds[0];
            if (id) router.push(`/decks/${id}`);
          }}
          streak={stats?.streak ?? 0}
          playedToday={stats?.playedToday ?? false}
          onMe={() => goTo(2)}
          resume={
            saved ? (
              <ResumeBanner session={saved} onPress={() => void resume()} />
            ) : tournament && !tournament.completedAt ? (
              <TournamentBanner tournament={tournament} onPress={() => router.push('/tournament')} />
            ) : (
              <DailyBanner
                deckName={dailyDeckName}
                onPlay={() => void startDaily()}
                onResult={() => router.push('/daily')}
              />
            )
          }
          starting={starting}
          bottomInset={bar}
          mode={quickMode}
          onMode={(mode) => setSetting('quickMode', mode)}
          onPreview={setPeeking}
          onFavorite={(lens) => void favorite(lens)}
          onEdit={(lens) => {
            const id = lens.deckIds[0];
            if (id) router.push(`/decks/edit/${id}`);
          }}
          sortLabel={sortOption ? t(sortOption.labelKey) : t('home.sort.fallback')}
          onSort={chooseSort}
          roundSeconds={quickSeconds}
          onRoundSeconds={() => setSetting('quickSeconds', nextRoundSeconds(quickSeconds))}
        />
        <MePage
          stats={stats}
          friends={friends.board}
          rivalry={friends.rivalry}
          onWrapped={() => router.push('/wrapped')}
          onSettings={() => router.push('/settings')}
          onRules={() => router.push('/welcome?replay=1')}
          bottomInset={bar}
        />
      </ScrollView>

      <View style={styles.bar}>
        <BottomBar tabs={TABS.map(({ labelKey, ...tab }) => ({ ...tab, label: t(labelKey) }))} active={page} onSelect={goTo} />
      </View>

      <CardPreview
        visible={peeking !== null}
        title={peeking?.name ?? ''}
        deckIds={peeking?.deckIds ?? []}
        shuffle={peeking?.key === 'mix'}
        onClose={() => setPeeking(null)}
        onPlay={
          peeking && peeking.cardCount >= MIN_PLAYABLE_CARDS
            ? () => {
                const lens = peeking;
                setPeeking(null);
                quickPlay(lens);
              }
            : undefined
        }
        onEdit={
          peeking && peeking.key !== 'mix'
            ? () => {
                const id = peeking.deckIds[0];
                setPeeking(null);
                if (id) router.push(`/decks/edit/${id}`);
              }
            : undefined
        }
      />
    </View>
  );
}

/** Between tournament matches there is no game to resume, but there is a bracket. */
function TournamentBanner({ tournament, onPress }: { tournament: Tournament; onPress: () => void }) {
  const match = nextMatch(tournament);
  const pair = match ? matchTeams(tournament, match) : null;
  const summary = pair ? t('tournament.home.summary', { a: pair[0].name, b: pair[1].name }) : t('tournament.bracket.title');

  return (
    <Tap onPress={onPress} squish={0.97} accessibilityLabel={t('tournament.home.a11y', { summary })} contentStyle={styles.banner}>
      <View style={styles.bannerDot} />
      <View style={styles.bannerCopy}>
        <Text style={styles.bannerTitle}>{t('tournament.home.title')}</Text>
        <Text variant="caption" style={styles.bannerSub} numberOfLines={1}>
          {summary}
        </Text>
      </View>
      <View style={styles.bannerButton}>
        <Text style={styles.bannerButtonText}>{t('tournament.home.button')}</Text>
      </View>
    </Tap>
  );
}

function ResumeBanner({ session, onPress }: { session: Session; onPress: () => void }) {
  const played = session.rounds.filter((r) => r.endedAt !== null).length;
  const table = standings(session);
  const summary =
    played === 0
      ? t('home.resume.notStarted')
      : isJustPlay(session.teams)
        ? t('home.resume.soloSummary', { count: played, score: table[0]?.score ?? 0 })
        : table
            .slice(0, 2)
            .map((s) => t('home.resume.teamScore', { team: teamName({ name: s.teamName }, session.teams), score: s.score }))
            .join(' · ');

  return (
    <Tap onPress={onPress} squish={0.97} accessibilityLabel={t('home.resume.accessibilityLabel', { summary })} contentStyle={styles.banner}>
      <View style={styles.bannerDot} />
      <View style={styles.bannerCopy}>
        <Text style={styles.bannerTitle}>{t('home.resume.title')}</Text>
        <Text variant="caption" style={styles.bannerSub} numberOfLines={1}>
          {summary}
        </Text>
      </View>
      <View style={styles.bannerButton}>
        <Text style={styles.bannerButtonText}>{t('home.resume.button')}</Text>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.chrome },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
    backgroundColor: color.scrim,
    borderRadius: radius.pill,
    paddingLeft: space.md,
    paddingRight: 6,
    paddingVertical: 6,
  },
  bannerDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: color.correct },
  bannerCopy: { flex: 1 },
  bannerTitle: { fontFamily: font.heavy, fontSize: 14, lineHeight: 18, color: color.bone },
  bannerSub: { color: 'rgba(255,255,255,0.8)' },
  bannerButton: { backgroundColor: color.bone, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 9 },
  bannerButtonText: { fontFamily: font.heavy, fontSize: 14, lineHeight: 18, color: color.ink },
});
