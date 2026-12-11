// client/src/pages/CreateStudySetPage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { LoadingSpinner } from '../components/ui/LoadingStates';

export default function CreateStudySetPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [sourceType, setSourceType] = useState('PASTED_NOTES');
  const [sourceText, setSourceText] = useState('');
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      const data = await apiRequest('/study-sets', {
        method: 'POST',
        body: file
          ? (() => {
              const form = new FormData();
              form.append('title', title);
              if (courseCode) form.append('courseCode', courseCode);
              form.append('sourceType', 'DOCUMENT_TEXT');
              form.append('file', file);
              return form;
            })()
          : { title, courseCode: courseCode || undefined, sourceType, sourceText },
      });
      navigate(`/study-sets/${data.studySet.id}`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to generate study set.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Generate a Study Pack</h1>
        <p className="mt-1 text-sm text-slate-600">
          Paste lecture notes or enter a topic to generate a structured summary, flashcards, and quiz questions.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
      >
        <div>
          <label htmlFor="study-file" className="block text-sm font-medium text-slate-700">
            Upload Study Material
          </label>
          <input
            id="study-file"
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv,text/plain,application/pdf"
            onChange={(event) => {
              setFile(event.target.files?.[0] || null);
              if (event.target.files?.[0]) setSourceText('');
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-indigo-700"
          />
          <p className="mt-1 text-xs text-slate-500">PDF, DOCX, TXT, MD, or CSV up to 10 MB</p>
        </div>

        <div>
          <label htmlFor="title" className="block text-sm font-medium text-slate-700">
            Study Set Title *
          </label>
          <input
            id="title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Database Normalization & 3NF"
            className="mt-1 w-full min-h-11 rounded-lg border border-slate-300 px-3.5 py-2 text-base text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="courseCode" className="block text-sm font-medium text-slate-700">
              Course Code (Optional)
            </label>
            <input
              id="courseCode"
              type="text"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="CS-304"
              className="mt-1 w-full min-h-11 rounded-lg border border-slate-300 px-3.5 py-2 text-base text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="sourceType" className="block text-sm font-medium text-slate-700">
              Input Mode
            </label>
            <select
              id="sourceType"
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
              className="mt-1 w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="PASTED_NOTES">Pasted Lecture Notes</option>
              <option value="TOPIC_PROMPT">Topic Prompt</option>
              <option value="DOCUMENT_TEXT">Extracted Reading Text</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="sourceText" className="block text-sm font-medium text-slate-700">
            Class Notes or Topic Details *
          </label>
          <textarea
            id="sourceText"
            rows={8}
            required={!file}
            minLength={10}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Paste your lecture notes, bullet points, or topic details here..."
            className="mt-1 w-full rounded-lg border border-slate-300 p-3.5 text-base text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto min-h-11 rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 flex items-center justify-center"
        >
          {submitting ? <LoadingSpinner label="Generating study pack..." /> : 'Generate Study Pack'}
        </button>
      </form>
    </div>
  );
}