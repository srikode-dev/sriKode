import { useEffect, useState } from "react";
import { MessageSquare, Check, Trash2, CheckCircle2, Search } from "lucide-react";
import { toast } from "sonner";
import useCommentStore from "../store/commentStore.js";
import PageHeader from "../components/ui/PageHeader.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import { SkeletonRows } from "../components/ui/Skeleton.jsx";
import { confirmAction } from "../utils/confirm.js";

export default function Comments() {
  const { comments, loading, error, fetchComments, toggleApproval, deleteComment } = useCommentStore();
  const [filter, setFilter] = useState("pending"); // "pending", "approved", "all"

  useEffect(() => {
    const approvedFilter = filter === "all" ? undefined : filter === "approved";
    fetchComments(approvedFilter);
  }, [fetchComments, filter]);

  const handleApprove = async (id) => {
    const res = await toggleApproval(id, true);
    if (!res.success) toast.error(res.message);
    else toast.success("Comment approved and now live");
  };

  const handleUnapprove = async (id) => {
    const res = await toggleApproval(id, false);
    if (!res.success) toast.error(res.message);
    else toast.success("Comment hidden from the site");
  };

  const handleDelete = async (id) => {
    if (await confirmAction({ title: "Delete this comment?", message: "It's removed for good and can't be brought back.", confirmLabel: "Delete", danger: true })) {
      const res = await deleteComment(id);
      if (!res.success) toast.error(res.message);
      else toast.success("Comment deleted");
    }
  };

  return (
    <div className="space-y-5">
      {/* Header and filters */}
      <PageHeader icon={MessageSquare} title="Comments" desc="New comments wait here until you approve them.">

        {/* Tab filters */}
        <div className="inline-flex w-full rounded-xl bg-slate-100 p-1 border border-slate-200 sm:w-auto">
          {[
            { id: "pending", name: "Waiting" },
            { id: "approved", name: "Approved" },
            { id: "all", name: "All" }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`flex-1 rounded-lg px-4 py-2 text-xs font-bold transition duration-200 cursor-pointer sm:flex-none ${
                filter === tab.id
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab.name}
            </button>
          ))}
        </div>
      </PageHeader>

      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Table list */}
      {loading && comments.length === 0 ? (
        <SkeletonRows rows={4} />
      ) : comments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white">
          {filter === "pending" ? (
            <EmptyState tone="green" icon={CheckCircle2} title="All caught up" text="No comments are waiting for you. New ones will show up here." />
          ) : (
            <EmptyState icon={Search} title="No comments here yet" text="Approved comments from readers will be listed here." />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {comments.map((comment) => (
            <div 
              key={comment._id} 
              className={`sk-up rounded-2xl border bg-white p-4 shadow-sm transition duration-300 sm:p-6 ${
                comment.isApproved ? "border-slate-200" : "border-amber-200 bg-amber-50/5"
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-3">
                  {/* Metadata */}
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-bold text-slate-800">{comment.name}</span>
                    <span className="break-all text-xs font-medium text-slate-400">({comment.email})</span>
                    <span className="text-slate-300 hidden sm:inline">|</span>
                    <span className="text-xs font-semibold text-slate-500">
                      Posted: {new Date(comment.createdAt).toLocaleDateString()}
                    </span>
                    <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      comment.isApproved 
                        ? "bg-emerald-50 text-emerald-600 border border-emerald-100" 
                        : "bg-amber-50 text-amber-600 border border-amber-100 animate-pulse"
                    }`}>
                      {comment.isApproved ? "Live" : "Waiting"}
                    </span>
                  </div>
                  
                  {/* Comment Text */}
                  <p className="text-sm leading-relaxed text-slate-600 font-medium">
                    "{comment.text}"
                  </p>

                  {/* Associated Post */}
                  <p className="text-xs font-medium text-slate-400">
                    Article: <span className="text-slate-600 font-semibold">{comment.blogId?.title || "Deleted Post"}</span>
                  </p>
                </div>

                {/* Moderate Action Buttons */}
                <div className="flex items-center gap-2 self-end md:self-start">
                  {!comment.isApproved ? (
                    <button
                      onClick={() => handleApprove(comment._id)}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-100 px-4 text-sm font-bold text-emerald-700 hover:bg-emerald-600 hover:text-white transition duration-200 cursor-pointer"
                      title="Approve comment"
                    >
                      <Check className="h-4 w-4" /> Approve
                    </button>
                  ) : (
                    <button
                      onClick={() => handleUnapprove(comment._id)}
                      className="rounded-xl border border-slate-200 hover:border-amber-200 hover:bg-amber-50 hover:text-amber-600 px-3 py-2 text-xs font-bold text-slate-600 transition"
                      title="Hide/Reject Comment"
                    >
                      Unapprove
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(comment._id)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 border border-red-100 text-red-600 hover:bg-red-600 hover:text-white transition duration-200"
                    title="Delete Comment"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
