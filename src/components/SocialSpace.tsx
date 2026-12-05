import { FormEvent, useEffect, useState } from 'react';
import { Flag, Heart, MessageCircle, Send, UserPlus } from 'lucide-react';
import { AppView, Language, SocialPost, UserProfile } from '../types';
import { apiFetch } from '../lib/api';

interface SocialSpaceProps {
  lang: Language;
  token: string | null;
  user: UserProfile | null;
  onNavigate: (view: AppView) => void;
}

export function SocialSpace({ lang, token, user, onNavigate }: SocialSpaceProps) {
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [content, setContent] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [commentInputs, setCommentInputs] = useState<Record<number, string>>({});
  const [reportingPostId, setReportingPostId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadPosts = async () => {
    try {
      const data = await apiFetch<{ posts: SocialPost[] }>('/api/social/posts', {}, token);
      setPosts(data.posts);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadPosts();
  }, [token]);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) {
      onNavigate('auth');
      return;
    }
    setError(null);
    try {
      await apiFetch(
        '/api/social/posts',
        {
          method: 'POST',
          body: JSON.stringify({ content, mediaUrl, mediaType }),
        },
        token
      );
      setContent('');
      setMediaUrl('');
      await loadPosts();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleLike = async (postId: number) => {
    if (!token) {
      onNavigate('auth');
      return;
    }
    try {
      await apiFetch(`/api/social/posts/${postId}/like`, { method: 'POST' }, token);
      await loadPosts();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleFollow = async (authorId: number) => {
    if (!token) {
      onNavigate('auth');
      return;
    }
    try {
      await apiFetch(`/api/social/follow/${authorId}`, { method: 'POST' }, token);
      await loadPosts();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleComment = async (postId: number) => {
    if (!token) {
      onNavigate('auth');
      return;
    }
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    try {
      await apiFetch(
        `/api/social/posts/${postId}/comment`,
        {
          method: 'POST',
          body: JSON.stringify({ content: text }),
        },
        token
      );
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
      await loadPosts();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !reportingPostId) return;
    try {
      await apiFetch(
        '/api/social/report',
        {
          method: 'POST',
          body: JSON.stringify({
            targetType: 'post',
            targetId: reportingPostId,
            reason: reportReason,
          }),
        },
        token
      );
      setReportingPostId(null);
      setReportReason('');
      setNotice(
        lang === 'fr'
          ? 'Signalement transmis à l’équipe de modération.'
          : 'Report submitted to the moderation team.'
      );
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-slate-200 dark:border-white/10 pb-6 space-y-1">
        <p className="text-xs font-mono text-[#087BFF]">06. K.BISNES SOCIAL</p>
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
          {lang === 'fr' ? 'Réseau Social International' : 'International Social Network'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {lang === 'fr'
            ? 'Publiez photos et vidéos, échangez par commentaires, suivez des comptes et signalez les abus.'
            : 'Share photos and videos, comment, follow creators, and report inappropriate content.'}
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-500/10 text-sm text-red-600 dark:text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-sm text-slate-900 dark:text-white">
          {notice}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handlePublish}
        className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5 space-y-4"
      >
        <textarea
          required
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={
            user
              ? lang === 'fr'
                ? 'Partagez une actualité, un lancement produit ou une réflexion...'
                : 'Share an update, product launch, or insight...'
              : lang === 'fr'
              ? 'Connectez-vous pour publier sur K.BISNES SOCIAL...'
              : 'Sign in to publish on K.BISNES SOCIAL...'
          }
          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
        />
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="url"
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            placeholder={lang === 'fr' ? 'URL photo ou vidéo HTTPS (optionnel)' : 'HTTPS photo or video URL (optional)'}
            className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
          />
          <select
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value as 'image' | 'video')}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
          >
            <option value="image">Photo</option>
            <option value="video">Vidéo</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send size={14} />
            <span>{lang === 'fr' ? 'Publier' : 'Post'}</span>
          </button>
        </div>
      </form>

      {/* Feed */}
      {posts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] overflow-hidden">
          <img
            src="/src/assets/images/social_summit_event_1796510928689.jpg"
            alt="K.BISNES SOCIAL Community"
            referrerPolicy="no-referrer"
            className="w-full h-52 object-cover"
          />
          <div className="p-8 text-center space-y-2">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {lang === 'fr' ? 'Le fil communautaire attend la première publication' : 'The community feed is ready for its first post'}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {lang === 'fr'
                ? 'Créez un compte et publiez du contenu réel visible par la communauté internationale.'
                : 'Create an account and publish real updates visible across the international community.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {posts.map((post) => (
            <article
              key={post.id}
              className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-display font-semibold text-slate-900 dark:text-white">
                    {post.author_name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {post.author_role} · {post.author_country}
                    {post.author_verified === 'verified' ? ' · Pro vérifié' : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {user && user.id !== post.author_id && (
                    <button
                      type="button"
                      onClick={() => handleFollow(post.author_id)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer ${
                        post.following_author
                          ? 'border-[#D4AF37] text-[#D4AF37]'
                          : 'border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <UserPlus size={13} />
                      <span>
                        {post.following_author
                          ? lang === 'fr'
                            ? 'Abonné'
                            : 'Following'
                          : lang === 'fr'
                          ? 'Suivre'
                          : 'Follow'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        onNavigate('auth');
                        return;
                      }
                      setReportingPostId(post.id);
                    }}
                    title={lang === 'fr' ? 'Signaler' : 'Report'}
                    className="p-1.5 text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Flag size={14} />
                  </button>
                </div>
              </div>

              <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                {post.content}
              </p>

              {post.media_url && post.media_type === 'image' && (
                <img
                  src={post.media_url}
                  alt="Post media"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-96 object-cover rounded-lg border border-slate-200 dark:border-white/10"
                />
              )}
              {post.media_url && post.media_type === 'video' && (
                <video
                  src={post.media_url}
                  controls
                  className="w-full max-h-96 rounded-lg border border-slate-200 dark:border-white/10 bg-black"
                />
              )}

              <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex items-center gap-6 text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => handleLike(post.id)}
                  className={`inline-flex items-center gap-1.5 cursor-pointer tabular-nums ${
                    post.liked_by_me ? 'text-[#087BFF] font-semibold' : 'hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Heart size={15} />
                  <span>{post.likes_count}</span>
                </button>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <MessageCircle size={15} />
                  <span>{post.comments_count}</span>
                </span>
              </div>

              {/* Comments */}
              <div className="space-y-2 pt-2">
                {post.comments.map((c) => (
                  <div
                    key={c.id}
                    className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#05070D] text-xs text-slate-700 dark:text-slate-200"
                  >
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {c.author_name}:{' '}
                    </span>
                    {c.content}
                  </div>
                ))}

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={commentInputs[post.id] || ''}
                    onChange={(e) =>
                      setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                    }
                    placeholder={lang === 'fr' ? 'Ajouter un commentaire...' : 'Write a comment...'}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#05070D] text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleComment(post.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {reportingPostId && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleReport}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F1A] p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'fr' ? 'Signaler un contenu inapproprié' : 'Report inappropriate content'}
            </h3>
            <textarea
              required
              rows={3}
              minLength={4}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={lang === 'fr' ? 'Précisez le motif...' : 'Describe the reason...'}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportingPostId(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {lang === 'fr' ? 'Annuler' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                {lang === 'fr' ? 'Envoyer le signalement' : 'Submit report'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
