import { FormEvent, useRef, useState } from 'react';
import { FileUp, Mic, Send, Square, Volume2 } from 'lucide-react';
import { Language } from '../types';
import { apiFetch } from '../lib/api';

interface AiSpaceProps {
  lang: Language;
  token: string | null;
}

type Mode = 'assistant' | 'writer' | 'translate' | 'business' | 'document' | 'ideas';

interface MessageEntry {
  role: 'user' | 'model';
  text: string;
}

export function AiSpace({ lang, token }: AiSpaceProps) {
  const [mode, setMode] = useState<Mode>('assistant');
  const [prompt, setPrompt] = useState('');
  const [targetLang, setTargetLang] = useState('English');
  const [documentText, setDocumentText] = useState('');
  const [messages, setMessages] = useState<MessageEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const modes: Array<{ id: Mode; labelFr: string; labelEn: string }> = [
    { id: 'assistant', labelFr: 'Questions & Conseil', labelEn: 'Q&A Assistant' },
    { id: 'writer', labelFr: 'Rédaction', labelEn: 'Copywriting' },
    { id: 'translate', labelFr: 'Traduction', labelEn: 'Translation' },
    { id: 'business', labelFr: 'Aide Entreprise', labelEn: 'Business Strategy' },
    { id: 'document', labelFr: 'Analyse Document', labelEn: 'Document Analysis' },
    { id: 'ideas', labelFr: 'Idées & Innovation', labelEn: 'Idea Generator' },
  ];

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDocumentText(reader.result.slice(0, 20000));
      }
    };
    reader.readAsText(file);
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() && !documentText.trim()) return;

    const userText = prompt.trim() || (lang === 'fr' ? 'Analyser le document joint.' : 'Analyze attached document.');
    const nextHistory = [...messages, { role: 'user' as const, text: userText }];
    setMessages(nextHistory);
    setPrompt('');
    setLoading(true);
    setError(null);

    try {
      const data = await apiFetch<{ answer: string }>(
        '/api/ai/chat',
        {
          method: 'POST',
          body: JSON.stringify({
            mode,
            prompt: userText,
            targetLang,
            documentText: mode === 'document' ? documentText : '',
            history: messages.slice(-6),
            uiLang: lang,
          }),
        },
        token
      );
      setMessages([...nextHistory, { role: 'model', text: data.answer }]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSpeak = async (text: string, idx: number) => {
    setSpeakingIndex(idx);
    setError(null);
    try {
      const res = await apiFetch<{ audioBase64: string; mimeType: string }>(
        '/api/ai/tts',
        {
          method: 'POST',
          body: JSON.stringify({ text }),
        },
        token
      );
      const audio = new Audio(`data:${res.mimeType};base64,${res.audioBase64}`);
      audio.onended = () => setSpeakingIndex(null);
      await audio.play();
    } catch (err: any) {
      setError(err.message);
      setSpeakingIndex(null);
    }
  };

  const toggleVoiceRecording = async () => {
    setError(null);
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.split(',')[1];
          if (!base64) return;
          setLoading(true);
          try {
            const tr = await apiFetch<{ transcript: string }>(
              '/api/ai/transcribe',
              {
                method: 'POST',
                body: JSON.stringify({ base64Audio: base64, mimeType: blob.type || 'audio/webm' }),
              },
              token
            );
            setPrompt((prev) => (prev ? `${prev} ${tr.transcript}` : tr.transcript));
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError(
        lang === 'fr'
          ? 'Accès au microphone refusé ou indisponible.'
          : 'Microphone access denied or unavailable.'
      );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="border-b border-slate-200 dark:border-white/10 pb-5 space-y-1">
        <p className="text-xs font-mono text-[#087BFF]">02. K.BISNES AI</p>
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
          {lang === 'fr' ? 'Assistant Intelligent International' : 'International Intelligent Assistant'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {lang === 'fr'
            ? 'Posez vos questions, rédigez, traduisez, analysez vos documents et échangez par écrit ou par la voix.'
            : 'Ask questions, write copy, translate languages, analyze documents, and interact via text or voice.'}
        </p>
      </div>

      {/* Mode Selector */}
      <div className="flex flex-wrap gap-2">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === m.id
                ? 'bg-[#087BFF] text-white'
                : 'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] text-slate-700 dark:text-slate-200 hover:border-[#087BFF]'
            }`}
          >
            {lang === 'fr' ? m.labelFr : m.labelEn}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-500/10 text-sm text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Options / Document sidebar */}
        {(mode === 'translate' || mode === 'document') && (
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5 space-y-4">
            {mode === 'translate' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {lang === 'fr' ? 'Langue cible' : 'Target language'}
                </label>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
                >
                  <option value="English">English</option>
                  <option value="French">Français</option>
                  <option value="Spanish">Español</option>
                  <option value="Arabic">العربية</option>
                  <option value="German">Deutsch</option>
                  <option value="Portuguese">Português</option>
                  <option value="Chinese">中文</option>
                </select>
              </div>
            )}

            {mode === 'document' && (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {lang === 'fr' ? 'Importer un fichier texte (.txt, .md, .csv)' : 'Upload text file (.txt, .md, .csv)'}
                </label>
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-medium cursor-pointer text-slate-800 dark:text-white">
                  <FileUp size={15} />
                  <span>{lang === 'fr' ? 'Choisir un fichier' : 'Choose file'}</span>
                  <input
                    type="file"
                    accept=".txt,.md,.csv,.json"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  />
                </label>
                <textarea
                  rows={8}
                  value={documentText}
                  onChange={(e) => setDocumentText(e.target.value)}
                  placeholder={lang === 'fr' ? 'Ou collez le contenu du document ici...' : 'Or paste document text here...'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-xs text-slate-900 dark:text-white"
                />
              </div>
            )}
          </div>
        )}

        {/* Chat workspace */}
        <div
          className={`${
            mode === 'translate' || mode === 'document' ? 'lg:col-span-8' : 'lg:col-span-12'
          } rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] flex flex-col min-h-[460px]`}
        >
          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[520px]">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-2">
                <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {lang === 'fr' ? 'Prêt pour vos demandes' : 'Ready for your requests'}
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md">
                  {lang === 'fr'
                    ? 'Toutes les réponses sont générées en direct par notre API Gemini sécurisée côté serveur, avec lecture vocale et dictée.'
                    : 'All responses are generated live via our secure server-side Gemini API, with voice playback and dictation.'}
                </p>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-xl text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#087BFF]/10 border border-[#087BFF]/30 text-slate-900 dark:text-white ml-auto max-w-2xl'
                      : 'bg-slate-100 dark:bg-[#05070D] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 max-w-3xl'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>{m.role === 'user' ? (lang === 'fr' ? 'Vous' : 'You') : 'K.BISNES AI'}</span>
                    {m.role === 'model' && (
                      <button
                        type="button"
                        onClick={() => handleSpeak(m.text, idx)}
                        disabled={speakingIndex === idx}
                        className="inline-flex items-center gap-1 text-[#D4AF37] hover:underline cursor-pointer"
                      >
                        <Volume2 size={14} />
                        <span>{speakingIndex === idx ? '...' : lang === 'fr' ? 'Écouter' : 'Listen'}</span>
                      </button>
                    )}
                  </div>
                  {m.text}
                </div>
              ))
            )}
            {loading && (
              <div className="p-4 rounded-xl bg-slate-100 dark:bg-[#05070D] text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                {lang === 'fr' ? 'Traitement en cours...' : 'Processing request...'}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="p-4 border-t border-slate-200 dark:border-white/10 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleVoiceRecording}
              title={lang === 'fr' ? 'Dictée vocale' : 'Voice input'}
              className={`inline-flex items-center justify-center w-10 h-10 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                recording
                  ? 'border-red-500 bg-red-500/15 text-red-500'
                  : 'border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:border-[#087BFF]'
              }`}
            >
              {recording ? <Square size={16} /> : <Mic size={16} />}
            </button>

            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                lang === 'fr'
                  ? 'Écrivez votre question ou instruction...'
                  : 'Type your question or instruction...'
              }
              className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#087BFF]"
            />

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#087BFF] hover:bg-[#0665d6] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer shrink-0"
            >
              <Send size={14} />
              <span>{lang === 'fr' ? 'Envoyer' : 'Send'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
