// client/src/pages/DashboardPage.jsx
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { LoadingSpinner, StudySetSkeleton } from '../components/ui/LoadingStates';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [studySets, setStudySets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadStudySets() {
      try {
        const data = await apiRequest('/study-sets');
        if (active) setStudySets(data.studySets || []);
      } catch (err) {
        if (active) setErrorMsg(err.message || 'Could not load study sets.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadStudySets();
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete(id) {
    setDeletingId(id);
    setErrorMsg('');
    try {
      await apiRequest(`/study-sets/${id}`, { method: 'DELETE' });
      setStudySets((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setErrorMsg(err.message || 'Could not delete study set.');
    } finally {
      setDeletingId(null);
    }
  }

  const totalCards = studySets.reduce((acc, s) => acc + (s.stats?.flashcardCount || 0), 0);
  const masteredCards = studySets.reduce((acc, s) => acc + (s.stats?.masteredCount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Your Study Sets</h1>
          <p className="text-sm text-slate-600">
            Review summaries, flip flashcards, and test active recall before exams.
          </p>
        </div>
        <Link
          to="/create"
          className="min-h-11 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + Generate Study Set
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase text-slate-500">Study Sets</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{studySets.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase text-slate-500">Total Flashcards</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{totalCards}</p>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase text-slate-500">Mastered Cards</p>
          <p className="mt-1 text-2xl font-bold text-teal-600">{masteredCards}</p>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <StudySetSkeleton />
      ) : studySets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">No study sets yet</h2>
          <p className="mt-1 text-sm text-slate-600">
            Paste lecture notes or enter a course topic to create your first study pack.
          </p>
          <Link
            to="/create"
            className="mt-4 min-h-11 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Create Your First Study Set
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {studySets.map((set) => (
            <article
              key={set.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {set.courseCode || 'GENERAL'}
                  </span>
                  <span className="text-xs text-slate-500">
                    {set.stats?.masteredCount || 0}/{set.stats?.flashcardCount || 0} mastered
                  </span>
                </div>
                <h2 className="mt-2.5 text-lg font-semibold text-slate-900 wrap-break-word">
                  {set.title}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 line-clamp-3">{set.summary}</p>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/study-sets/${set.id}`)}
                  className="min-h-11 flex-1 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Open Study Pack
                </button>
                <button
                  type="button"
                  disabled={deletingId === set.id}
                  onClick={() => handleDelete(set.id)}
                  className="min-h-11 min-w-11 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {deletingId === set.id ? <LoadingSpinner label="..." /> : 'Delete'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}