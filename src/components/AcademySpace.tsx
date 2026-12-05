import { FormEvent, useEffect, useState } from 'react';
import { Award, BookOpen, CheckCircle2, Plus } from 'lucide-react';
import { AppView, Course, Language, UserProfile } from '../types';
import { apiFetch } from '../lib/api';

interface AcademySpaceProps {
  lang: Language;
  token: string | null;
  user: UserProfile | null;
  onNavigate: (view: AppView) => void;
}

export function AcademySpace({ lang, token, user, onNavigate }: AcademySpaceProps) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<number>(0);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [titleFr, setTitleFr] = useState('');
  const [category, setCategory] = useState('Business');
  const [level, setLevel] = useState('Intermédiaire');
  const [durationHours, setDurationHours] = useState('4');
  const [descriptionFr, setDescriptionFr] = useState('');
  const [lessonFr, setLessonFr] = useState('');
  const [quizQuestionFr, setQuizQuestionFr] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [correctIdx, setCorrectIdx] = useState('0');

  const canCreateCourse = Boolean(user && ['admin', 'entreprise', 'prestataire'].includes(user.role));

  const loadCourses = async () => {
    try {
      const data = await apiFetch<{ courses: Course[] }>('/api/academy/courses', {}, token);
      setCourses(data.courses);
      if (selectedCourse) {
        const refreshed = data.courses.find((c) => c.id === selectedCourse.id) || null;
        setSelectedCourse(refreshed);
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadCourses();
  }, [token]);

  const handleSubmitQuiz = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    if (!token) {
      onNavigate('auth');
      return;
    }
    setError(null);
    setResultMsg(null);
    try {
      const res = await apiFetch<{
        passed: boolean;
        score: number;
        enrollment: { certificate_code: string };
      }>(
        `/api/academy/courses/${selectedCourse.id}/submit-quiz`,
        {
          method: 'POST',
          body: JSON.stringify({ selectedIndex: selectedAnswer }),
        },
        token
      );
      if (res.passed) {
        setResultMsg(
          lang === 'fr'
            ? `Formation validée (100%). Certificat officiel délivré : ${res.enrollment.certificate_code}`
            : `Course passed (100%). Official certificate issued: ${res.enrollment.certificate_code}`
        );
      } else {
        setResultMsg(
          lang === 'fr'
            ? 'Réponse incorrecte. Relisez la leçon et réessayez.'
            : 'Incorrect answer. Review the lesson and try again.'
        );
      }
      await loadCourses();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    try {
      await apiFetch(
        '/api/academy/courses',
        {
          method: 'POST',
          body: JSON.stringify({
            title_fr: titleFr,
            title_en: titleFr,
            category,
            level,
            duration_hours: Number(durationHours),
            description_fr: descriptionFr,
            description_en: descriptionFr,
            lesson_content_fr: lessonFr,
            lesson_content_en: lessonFr,
            quiz_question_fr: quizQuestionFr,
            quiz_question_en: quizQuestionFr,
            quiz_options: [opt1, opt2, opt3].filter(Boolean),
            quiz_correct_index: Number(correctIdx),
          }),
        },
        token
      );
      setShowCreate(false);
      setTitleFr('');
      setDescriptionFr('');
      setLessonFr('');
      setQuizQuestionFr('');
      setOpt1('');
      setOpt2('');
      setOpt3('');
      await loadCourses();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-[#087BFF]">04. K.BISNES ACADEMY</p>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {lang === 'fr' ? 'Formations & Certifications' : 'Academy & Certifications'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {lang === 'fr'
              ? 'Cours en ligne, modules professionnels, exercices d’évaluation et certificats vérifiables.'
              : 'Online courses, professional training modules, interactive assessments, and verifiable certificates.'}
          </p>
        </div>

        {canCreateCourse && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus size={15} />
            <span>{lang === 'fr' ? 'Créer une formation' : 'Create course'}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-500/10 text-sm text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      {showCreate && canCreateCourse && (
        <form
          onSubmit={handleCreateCourse}
          className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {lang === 'fr' ? 'Nouveau module de formation' : 'New training module'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder="Titre du cours"
              value={titleFr}
              onChange={(e) => setTitleFr(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              required
              placeholder="Catégorie"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
            <input
              type="number"
              required
              min="1"
              placeholder="Durée (heures)"
              value={durationHours}
              onChange={(e) => setDurationHours(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
          </div>
          <textarea
            required
            rows={2}
            placeholder="Résumé pédagogique"
            value={descriptionFr}
            onChange={(e) => setDescriptionFr(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
          />
          <textarea
            required
            rows={4}
            placeholder="Contenu complet de la leçon"
            value={lessonFr}
            onChange={(e) => setLessonFr(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
          />
          <input
            type="text"
            required
            placeholder="Question de validation (exercice)"
            value={quizQuestionFr}
            onChange={(e) => setQuizQuestionFr(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Option 1"
              value={opt1}
              onChange={(e) => setOpt1(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              required
              placeholder="Option 2"
              value={opt2}
              onChange={(e) => setOpt2(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              placeholder="Option 3"
              value={opt3}
              onChange={(e) => setOpt3(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-4">
            <label className="text-xs text-slate-500 dark:text-slate-400">Bonne réponse :</label>
            <select
              value={correctIdx}
              onChange={(e) => setCorrectIdx(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            >
              <option value="0">Option 1</option>
              <option value="1">Option 2</option>
              <option value="2">Option 3</option>
            </select>
            <button
              type="submit"
              className="ml-auto px-5 py-2 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
            >
              Publier le cours
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Course catalog */}
        <div className="lg:col-span-5 space-y-4">
          {courses.map((c) => {
            const passed = c.enrollment?.passed === 1;
            const active = selectedCourse?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCourse(c);
                  setSelectedAnswer(0);
                  setResultMsg(null);
                }}
                className={`w-full text-left rounded-xl border p-5 transition-colors cursor-pointer space-y-2 ${
                  active
                    ? 'border-[#087BFF] bg-[#087BFF]/5'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] hover:border-[#087BFF]/50'
                }`}
              >
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <span>{c.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{c.level}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{c.duration_hours}h</span>
                  {passed && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#D4AF37] font-semibold">
                        {lang === 'fr' ? 'Certifié' : 'Certified'}
                      </span>
                    </>
                  )}
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {lang === 'fr' ? c.title_fr : c.title_en}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {lang === 'fr' ? c.description_fr : c.description_en}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Course Viewer & Exercise */}
        <div className="lg:col-span-7">
          {selectedCourse ? (
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] overflow-hidden">
              {selectedCourse.image_url && (
                <div className="h-52 w-full bg-slate-900 overflow-hidden">
                  <img
                    src={selectedCourse.image_url}
                    alt={selectedCourse.title_fr}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-6 space-y-6">
                <div className="space-y-2">
                  <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    {lang === 'fr' ? selectedCourse.title_fr : selectedCourse.title_en}
                  </h2>
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {lang === 'fr' ? selectedCourse.lesson_content_fr : selectedCourse.lesson_content_en}
                  </p>
                </div>

                {selectedCourse.enrollment?.passed === 1 && (
                  <div className="p-4 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/10 flex items-center gap-3">
                    <Award className="text-[#D4AF37] shrink-0" size={24} />
                    <div className="text-sm">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {lang === 'fr' ? 'Certificat officiel obtenu' : 'Official certificate earned'}
                      </p>
                      <p className="font-mono text-xs text-[#D4AF37]">
                        {selectedCourse.enrollment.certificate_code}
                      </p>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleSubmitQuiz}
                  className="pt-5 border-t border-slate-200 dark:border-white/10 space-y-4"
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {lang === 'fr' ? 'Exercice de validation :' : 'Validation exercise:'}{' '}
                    {lang === 'fr' ? selectedCourse.quiz_question_fr : selectedCourse.quiz_question_en}
                  </p>
                  <div className="space-y-2">
                    {selectedCourse.quiz_options.map((opt, idx) => (
                      <label
                        key={idx}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer text-sm ${
                          selectedAnswer === idx
                            ? 'border-[#087BFF] bg-[#087BFF]/10 text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="quizOpt"
                          checked={selectedAnswer === idx}
                          onChange={() => setSelectedAnswer(idx)}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>

                  {resultMsg && (
                    <div className="p-3 rounded-lg border border-[#087BFF]/40 bg-[#087BFF]/10 text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <CheckCircle2 size={16} className="text-[#087BFF] shrink-0" />
                      <span>{resultMsg}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
                  >
                    {user
                      ? lang === 'fr'
                        ? 'Valider l’exercice et obtenir le certificat'
                        : 'Submit answer & earn certificate'
                      : lang === 'fr'
                      ? 'Se connecter pour valider'
                      : 'Sign in to validate'}
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-12 text-center space-y-2">
              <BookOpen className="mx-auto text-slate-400" size={28} />
              <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Sélectionnez une formation à gauche' : 'Select a course on the left'}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'fr'
                  ? 'Consultez la leçon complète et validez l’exercice final pour recevoir votre certificat.'
                  : 'Read the full lesson and complete the final exercise to earn your certificate.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
