// client/src/pages/ProgressPage.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { StudySetSkeleton } from '../components/ui/LoadingStates';

export default function ProgressPage() {
  const [studySets, setStudySets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    async function loadProgress() {
      setLoading(true);
      try {
        const data = await apiRequest('/study-sets');
        if (active) setStudySets(data.studySets || []);
      } catch (err) {
        if (active) setErrorMsg(err.message || 'Could not load study progress.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProgress();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Study Progress</h1>
        <p className="text-sm text-slate-600">
          Track flashcard mastery and quiz performance across all of your study sets.
        </p>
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
      ) : (
        <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Study Set</th>
                <th className="px-4 py-3 whitespace-nowrap">Course</th>
                <th className="px-4 py-3 whitespace-nowrap">Flashcard Mastery</th>
                <th className="px-4 py-3 whitespace-nowrap">Quiz Accuracy</th>
                <th className="px-4 py-3 whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {studySets.map((set) => {
                const totalCards = set.stats?.flashcardCount || 0;
                const mastered = set.stats?.masteredCount || 0;
                const totalQ = set.stats?.quizQuestionCount || 0;
                const correctQ = set.stats?.correctCount || 0;
                const quizPct = totalQ > 0 ? Math.round((correctQ / totalQ) * 100) : 0;

                return (
                  <tr key={set.id}>
                    <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                      {set.title}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {set.courseCode || 'General'}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {mastered} / {totalCards} mastered
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {correctQ}/{totalQ} ({quizPct}%)
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <Link
                        to={`/study-sets/${set.id}`}
                        className="inline-flex min-h-11 items-center rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        Review
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}