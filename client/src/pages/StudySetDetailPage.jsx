import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { StudySetSkeleton } from '../components/ui/LoadingStates';

export default function StudySetDetailPage() {
  const { id } = useParams();
  const [studySet, setStudySet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizResult, setQuizResult] = useState(null);
  const [quizExplanation, setQuizExplanation] = useState('');
  const [loadingExplanation, setLoadingExplanation] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadStudySet() {
      try {
        const data = await apiRequest(`/study-sets/${id}`);
        if (active) setStudySet(data.studySet);
      } catch (err) {
        if (active) setErrorMsg(err.message || 'Could not load study set.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadStudySet();
    return () => {
      active = false;
    };
  }, [id]);

  async function reviewCard(mastery) {
    const card = studySet.flashcards[cardIndex];
    if (!card) return;
    setErrorMsg('');
    try {
      const data = await apiRequest(`/flashcards/${card.id}/review`, { method: 'PATCH', body: { mastery } });
      setStudySet((current) => ({
        ...current,
        flashcards: current.flashcards.map((item) => item.id === card.id ? data.flashcard : item),
      }));
      setCardFlipped(false);
      setCardIndex((current) => (current + 1) % studySet.flashcards.length);
    } catch (err) {
      setErrorMsg(err.message || 'Could not update flashcard.');
    }
  }

  async function answerQuiz(answer) {
    const question = studySet.quizQuestions[quizIndex];
    if (!question || quizResult) return;
    setErrorMsg('');
    try {
      const data = await apiRequest(`/quizzes/${question.id}/answer`, { method: 'POST', body: { answer } });
      setQuizResult(data);
      setStudySet((current) => ({
        ...current,
        quizQuestions: current.quizQuestions.map((item) => item.id === question.id ? data.question : item),
      }));
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit answer.');
    }
  }

  async function explainQuizAnswer() {
    const question = studySet.quizQuestions[quizIndex];
    if (!question || loadingExplanation) return;
    setLoadingExplanation(true);
    setErrorMsg('');
    try {
      const data = await apiRequest(`/quizzes/${question.id}/explanation`, {
        method: 'POST',
        body: { answer: quizResult?.question?.userAnswer || '' },
      });
      setQuizExplanation(data.explanation);
    } catch (err) {
      setErrorMsg(err.message || 'Could not generate an explanation.');
    } finally {
      setLoadingExplanation(false);
    }
  }

  if (loading) return <StudySetSkeleton />;
  if (!studySet) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-rose-700">{errorMsg || 'Study set not found.'}</p>
        <Link to="/" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Back to Dashboard</Link>
      </div>
    );
  }

  const card = studySet.flashcards[cardIndex];
  const question = studySet.quizQuestions[quizIndex];

  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="text-sm font-medium text-indigo-700">← Back to Dashboard</Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">{studySet.title}</h1>
        {studySet.courseCode && <p className="mt-1 text-sm text-slate-600">{studySet.courseCode}</p>}
      </div>

      {errorMsg && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{errorMsg}</div>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-slate-900">Summary</h2>
        <p className="mt-2 text-sm leading-6 text-slate-700">{studySet.summary}</p>
        {studySet.keyConcepts?.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {studySet.keyConcepts.map((concept) => <li key={concept}>{concept}</li>)}
          </ul>
        )}
      </section>

      {card && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Flashcards</h2>
            <span className="text-xs text-slate-500">{cardIndex + 1}/{studySet.flashcards.length}</span>
          </div>
          <button type="button" onClick={() => setCardFlipped((value) => !value)} className="mt-4 min-h-40 w-full rounded-xl border border-indigo-200 bg-indigo-50 p-6 text-center text-base font-medium text-slate-900">
            {cardFlipped ? card.back : card.front}
          </button>
          {cardFlipped && (
            <div className="mt-3 flex flex-wrap gap-2">
              {['NEW', 'LEARNING', 'MASTERED'].map((mastery) => (
                <button key={mastery} type="button" onClick={() => reviewCard(mastery)} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">{mastery}</button>
              ))}
            </div>
          )}
        </section>
      )}

      {question && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Active Recall Quiz</h2>
            <span className="text-xs text-slate-500">{quizIndex + 1}/{studySet.quizQuestions.length}</span>
          </div>
          <p className="mt-3 font-medium text-slate-900">{question.question}</p>
          <div className="mt-3 grid gap-2">
            {question.options.map((option) => (
              <button key={option} type="button" disabled={Boolean(quizResult)} onClick={() => answerQuiz(option)} className="min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed">
                {option}
              </button>
            ))}
          </div>
          {quizResult && (
            <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm">
              <p className={quizResult.isCorrect ? 'font-semibold text-teal-700' : 'font-semibold text-rose-700'}>{quizResult.isCorrect ? 'Correct' : `Correct answer: ${quizResult.correctAnswer}`}</p>
              {quizResult.explanation && <p className="mt-1 text-slate-600">{quizResult.explanation}</p>}
              {!quizResult.isCorrect && (
                <button
                  type="button"
                  onClick={explainQuizAnswer}
                  disabled={loadingExplanation}
                  className="mt-3 min-h-11 rounded-lg border border-indigo-300 px-4 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                >
                  {loadingExplanation ? 'Generating explanation...' : 'Explain why'}
                </button>
              )}
              {quizExplanation && (
                <p className="mt-3 whitespace-pre-wrap rounded-lg border border-indigo-100 bg-white p-3 text-slate-700">
                  {quizExplanation}
                </p>
              )}
              <button type="button" onClick={() => { setQuizResult(null); setQuizExplanation(''); setQuizIndex((current) => (current + 1) % studySet.quizQuestions.length); }} className="mt-3 min-h-11 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white">
                Next Question
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}