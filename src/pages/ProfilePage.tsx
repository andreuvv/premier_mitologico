import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import type { CollectionCard } from '../types/collection';
import CardDetailModal from '../components/CardDetailModal';
import type { CardSort } from '../components/CardGrid';
import { useAuth } from '../hooks/useAuth';
import { useProfileData } from './profile/useProfileData';
import { useProfileCards } from './profile/useProfileCards';
import ProfileDeckItem from './profile/ProfileDeckItem';
import ProfileHeader from './profile/ProfileHeader';
import ProfileCardsSection from './profile/ProfileCardsSection';
import styles from './ProfilePage.module.css';
import deckStyles from './profile/ProfileDecks.module.css';

const ProfilePage = () => {
  const { username: usernameParam } = useParams<{ username?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const {
    profile, setProfile, profileLoading, profileError, decks, premierPlayerName, playerStats, totalCards, isOwner,
  } = useProfileData(usernameParam, user, authLoading);
  const cards = useProfileCards(profile?.id ?? null, searchParams, setSearchParams);
  const [selectedCard, setSelectedCard] = useState<CollectionCard | null>(null);
  const [deckFilter, setDeckFilter] = useState<'all' | 'pb' | 'fx'>('all');

  const handleViewCard = (cardId: number) => {
    const card = cards.findCard(cardId);
    if (card) setSelectedCard(card);
  };

  if (authLoading || profileLoading) {
    return <div className={styles.loading}>Cargando perfil...</div>;
  }

  if (!usernameParam && !user) {
    return (
      <div className={styles.emptyState}>
        <h2>Perfil</h2>
        <p>Inicia sesión para ver y editar tu perfil.</p>
      </div>
    );
  }

  if (profileError || !profile) {
    return <div className={styles.errorState}>{profileError ?? 'Perfil no disponible.'}</div>;
  }

  const emptyDecksText = isOwner ? 'Aún no tienes mazos guardados.' : 'No hay mazos públicos.';
  const sortParam = searchParams.get('sort');
  const sortBy: CardSort = sortParam === 'name' || sortParam === 'cost' ? sortParam : 'collection';
  const changeSort = (value: CardSort) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === 'collection') next.delete('sort'); else next.set('sort', value);
      next.delete('page');
      return next;
    }, { replace: true });
  };
  const pbCount = decks.filter((deck) => deck.format === 'pb').length;
  const fxCount = decks.length - pbCount;
  const shownDecks = deckFilter === 'all' ? decks : decks.filter((deck) => deck.format === deckFilter);
  const deckItems = shownDecks.map((deck) => (
    <ProfileDeckItem key={deck.id} deck={deck} onOpen={() => undefined} />
  ));

  return (
    <div className={styles.container}>
      <aside className={styles.sidebar}>
        <div className={`${styles.sidebarContent} ${deckStyles.panel}`}>
          <div className={deckStyles.head}>
            <h2 className={deckStyles.title}>{isOwner ? 'Mis mazos' : 'Mazos'}</h2>
            <span className={deckStyles.count}>{decks.length}</span>
          </div>
          {isOwner && (
            <Link to="/deck-builder/mis-mazos" className={deckStyles.newButton}>+ Nuevo mazo</Link>
          )}
          {decks.length > 0 && (
            <div role="group" aria-label="Formato de los mazos" className={deckStyles.filter}>
              <button type="button" aria-pressed={deckFilter === 'all'} className={deckFilter === 'all' ? `${deckStyles.filterOption} ${deckStyles.filterOn}` : deckStyles.filterOption} onClick={() => setDeckFilter('all')}>Todos</button>
              <button type="button" aria-pressed={deckFilter === 'pb'} className={`${deckStyles.filterOption} ${deckStyles.filterPb} ${deckFilter === 'pb' ? deckStyles.filterOn : ''}`} onClick={() => setDeckFilter('pb')}>PB · {pbCount}</button>
              <button type="button" aria-pressed={deckFilter === 'fx'} className={`${deckStyles.filterOption} ${deckStyles.filterFx} ${deckFilter === 'fx' ? deckStyles.filterOn : ''}`} onClick={() => setDeckFilter('fx')}>FX · {fxCount}</button>
            </div>
          )}
          {decks.length === 0 ? (
            <p className={deckStyles.empty}>{emptyDecksText}</p>
          ) : (
            <ul className={deckStyles.list}>
              {deckItems}
            </ul>
          )}
        </div>
      </aside>

      <main className={styles.main}>
        <ProfileHeader
          profile={profile}
          setProfile={setProfile}
          isOwner={isOwner}
          premierPlayerName={premierPlayerName}
          deckCount={decks.length}
          cardCount={totalCards}
          playerStats={playerStats}
        />

        <ProfileCardsSection
          cards={cards}
          searchParams={searchParams}
          isOwner={isOwner}
          onViewCard={handleViewCard}
          deckCount={decks.length}
          decksPanel={
            <div className={deckStyles.panel}>
              {isOwner && (
                <Link to="/deck-builder/mis-mazos" className={deckStyles.newButton}>+ Nuevo mazo</Link>
              )}
              {decks.length === 0 ? (
                <p className={deckStyles.empty}>{emptyDecksText}</p>
              ) : (
                <ul className={deckStyles.list}>{deckItems}</ul>
              )}
            </div>
          }
          sortBy={sortBy}
          onSortChange={changeSort}
        />
      </main>

      <CardDetailModal card={selectedCard} onClose={() => setSelectedCard(null)} />
    </div>
  );
};

export default ProfilePage;
