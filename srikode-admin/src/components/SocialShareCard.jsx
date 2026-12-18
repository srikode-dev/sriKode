import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Share2, Eye, Loader2, CheckCircle2, XCircle, Clock, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { socialApi, PLATFORM_META } from "../utils/socialApi.js";

/**
 * Editor sidebar card: share-on-go-live switch, optional custom caption, caption previews,
 * and for live posts the share status per platform with a "Share now" button.
 */
export default function SocialShareCard({ blogId, isPublished, blog, socialCaption, setSocialCaption, skipSocial, setSkipSocial }) {
  const [accounts, setAccounts] = useState([]);
  const [shares, setShares] = useState([]);
  const [previews, setPreviews] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let alive = true;
    socialApi.accounts().then((a) => alive && setAccounts(a)).catch(() => {});
    if (blogId) socialApi.posts({ blog: blogId }).then((d) => alive && setShares(d.posts)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [blogId]);

  const enabled = accounts.filter((a) => a.enabled);

  const showPreviews = async () => {
    setPreviewing(true);
    try {
      setPreviews(await socialApi.preview({ ...blog, socialCaption }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPreviewing(false);
    }
  };

  const shareNow = async () => {
    setSharing(true);
    try {
      const res = await socialApi.share(blogId);
      setShares(res.shares);
      const failed = res.shares.filter((s) => s.status === "failed");
      if (failed.length) toast.error(`Failed on ${failed.map((s) => PLATFORM_META[s.platform].label).join(", ")}.`);
      else toast.success(res.skipped.length && !res.shares.some((s) => s.trigger === "manual") ? "Already shared everywhere." : "Shared.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Social sharing</h3>
        <Link to="/social" className="text-[11px] font-bold text-blue-600 hover:underline">
          Settings
        </Link>
      </div>

      {enabled.length === 0 ? (
        <p className="text-[11px] leading-relaxed text-slate-500">
          No platform connected yet. <Link to="/social" className="font-bold text-blue-600 hover:underline">Connect LinkedIn, Facebook, Telegram or Bluesky</Link> to share new posts automatically.
        </p>
      ) : (
        <>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 cursor-pointer select-none">
            <span className="text-xs font-bold text-slate-700">
              {isPublished ? "Shared when it went live" : "Share when it goes live"}
              <span className="mt-0.5 flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-400">
                {enabled.map((a) => (
                  <span key={a.platform} className="inline-flex items-center gap-1">
                    <span className={`h-1.5 w-1.5 rounded-full ${PLATFORM_META[a.platform].color}`} />
                    {PLATFORM_META[a.platform].label}
                  </span>
                ))}
              </span>
            </span>
            <input type="checkbox" className="sr-only peer" checked={!skipSocial} onChange={(e) => setSkipSocial(!e.target.checked)} />
            <span className="relative h-5 w-9 shrink-0 rounded-full bg-slate-200 transition peer-checked:bg-emerald-500 after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4" />
          </label>

          {!skipSocial && (
            <div className="space-y-2">
              <label className="block text-[11px] font-bold text-slate-500">Custom caption (optional)</label>
              <textarea
                value={socialCaption}
                onChange={(e) => setSocialCaption(e.target.value)}
                rows={3}
                maxLength={2500}
                placeholder="Leave empty to use the title and excerpt. Hashtags come from your tags. Write {url} to place the link yourself."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={showPreviews}
                disabled={previewing}
                className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600 hover:underline cursor-pointer disabled:opacity-50"
              >
                {previewing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />}
                {previews ? "Refresh previews" : "Preview captions"}
              </button>
              {previews && (
                <div className="space-y-2">
                  {enabled.map((a) => (
                    <div key={a.platform} className="rounded-xl border border-slate-100 bg-slate-50/60 p-2.5">
                      <p className={`mb-1 text-[10px] font-bold uppercase tracking-wider ${PLATFORM_META[a.platform].text}`}>{PLATFORM_META[a.platform].label}</p>
                      <p className="whitespace-pre-wrap break-words text-[11px] leading-relaxed text-slate-600">
                        {a.platform === "telegram" ? previews.telegram.replace(/<[^>]+>/g, "") : previews[a.platform]}
                      </p>
                    </div>
                  ))}
                  <p className="text-[10px] text-slate-400">Each post also shows a link card with the cover image.</p>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {blogId && shares.length > 0 && (
        <div className="space-y-1.5 border-t border-slate-100 pt-3">
          {shares.map((s) => (
            <div key={s._id} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="flex items-center gap-1.5 font-semibold text-slate-600">
                {s.status === "posted" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                ) : s.status === "failed" ? (
                  <XCircle className="h-3.5 w-3.5 text-rose-500" />
                ) : (
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                )}
                {PLATFORM_META[s.platform].label}
              </span>
              {s.postUrl ? (
                <a href={s.postUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-bold text-blue-600 hover:underline">
                  View <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="truncate text-slate-400" title={s.error}>
                  {s.status === "failed" ? "Failed" : "Waiting"}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {blogId && isPublished && enabled.length > 0 && (
        <button
          type="button"
          onClick={shareNow}
          disabled={sharing}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
        >
          {sharing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />}
          Share now (skips where already posted)
        </button>
      )}
    </div>
  );
}
