import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { Plus, Search, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { getWordProfile } from '../api/profile.ts';
import { saveWord } from '../api/words.ts';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import { posVi } from '../lib/pos.ts';
import { speak } from '../lib/speak.ts';

const profilePath = (word: string) => `/profile/${encodeURIComponent(word)}`;
const chip = 'rounded-full bg-surface-2 px-3 py-1 text-sm font-bold hover:bg-surface-3';

export default function WordProfile() {
  const { term = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['words', 'profile', term], queryFn: () => getWordProfile(term), retry: false });
  const save = useMutation({
    mutationFn: (word: string) => saveWord({ word, source: 'manual' }),
    onSuccess: (_data, word) => {
      toast.success(`Đã thêm “${word}” vào sổ từ.`);
      void queryClient.invalidateQueries({ queryKey: ['words'] });
    },
    onError: (error) => toast.error(error.message),
  });
  const profile = query.data?.profile;

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get('term')).trim().toLowerCase();
    if (value) navigate(profilePath(value));
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <form className="flex gap-2" onSubmit={search}>
        <label className="sr-only" htmlFor="profile-term">Tra hồ sơ từ</label>
        <input key={term} id="profile-term" name="term" className="input" defaultValue={term} placeholder="Nhập một từ tiếng Anh…" />
        <button type="submit" className="btn-primary" aria-label="Tra từ"><Search size={18} /></button>
      </form>

      {query.isLoading && <Spinner />}
      {query.error && <ErrorBox error={query.error} />}

      {profile && (
        <>
          <section className="card space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="wrap-anywhere text-3xl font-black">{profile.term}</h1>
              {profile.notebook?.ipa && <span className="muted font-ipa">{profile.notebook.ipa}</span>}
              <button type="button" className="btn-ghost !px-3" aria-label="Nghe phát âm"
                onClick={() => speak(profile.term, profile.notebook?.audio)}>
                <Volume2 size={18} />
              </button>
              {profile.notebook ? (
                <span className="muted ml-auto text-sm font-bold">Đã có trong sổ</span>
              ) : (
                <button type="button" className="btn-primary ml-auto" disabled={save.isPending} onClick={() => save.mutate(profile.term)}>
                  <Plus size={18} /> Thêm vào sổ
                </button>
              )}
            </div>
            {profile.notebook?.meaningVi && <p className="font-bold">{profile.notebook.meaningVi}</p>}
            <p className="muted text-sm">
              {profile.band} · mức {profile.cefr}
              {profile.lemma !== profile.term && <> · dạng gốc <Link className="font-bold text-brand-600" to={profilePath(profile.lemma)}>{profile.lemma}</Link></>}
            </p>
          </section>

          {profile.senses.length > 0 && (
            <section className="card space-y-2">
              <h2 className="font-extrabold">Nghĩa (WordNet)</h2>
              <ol className="space-y-3 text-sm">
                {profile.senses.map((sense, index) => (
                  <li key={index}>
                    <span className="muted font-bold">{posVi(sense.pos)}</span> · {sense.gloss}
                    {sense.examples[0] && <p className="muted italic">“{sense.examples[0]}”</p>}
                    {sense.synonyms.length > 0 && <p>Đồng nghĩa: {sense.synonyms.join(', ')}</p>}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {profile.family.length > 1 && (
            <section className="card space-y-2">
              <h2 className="font-extrabold">Họ từ</h2>
              <div className="flex flex-wrap gap-2">
                {profile.family.map((member) => (
                  <Link key={`${member.word}-${member.pos}`} to={profilePath(member.word)} className={chip}>
                    {member.word} <span className="muted text-xs">{posVi(member.pos)}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {profile.collocations.length > 0 && (
            <section className="card space-y-2">
              <h2 className="font-extrabold">Collocation</h2>
              <ul className="space-y-2 text-sm">
                {profile.collocations.map((item) => (
                  <li key={item.phrase}>
                    <b>{item.phrase}</b> — {item.vi}
                    <p className="muted italic">{item.example}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(profile.upgrades.length > 0 || profile.replaces.length > 0) && (
            <section className="card space-y-2">
              <h2 className="font-extrabold">Nâng band</h2>
              {profile.upgrades.map((item) => (
                <p key={item.word} className="text-sm">
                  <Link className="font-bold text-brand-600" to={profilePath(item.word)}>{item.word}</Link> ({item.vi}): {item.note}
                </p>
              ))}
              {profile.replaces.length > 0 && <p className="text-sm">Có thể dùng thay cho: {profile.replaces.join(', ')}.</p>}
              <Link to="/practice/upgrades" className="btn-ghost text-sm">Xem tất cả từ nâng band</Link>
            </section>
          )}

          {profile.occurrences.length > 0 && (
            <section className="card space-y-2">
              <h2 className="font-extrabold">Gặp trong video bạn đã xem</h2>
              <ul className="space-y-2 text-sm">
                {profile.occurrences.map((item) => (
                  <li key={`${item.videoId}-${item.time}`}>
                    <Link to={`/watch/${item.videoId}?t=${Math.floor(item.time)}`} className="block rounded-xl bg-surface-2 p-3 hover:bg-surface-3">
                      <span className="italic">“{item.text}”</span>
                      <span className="muted block text-xs">{item.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
