import { useEffect, useRef, useState } from "react";
import { Mail, Trash2, Eye, EyeOff, Inbox, MousePointerClick } from "lucide-react";
import { toast } from "sonner";
import useContactStore from "../store/contactStore.js";
import PageHeader from "../components/ui/PageHeader.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import { SkeletonRows } from "../components/ui/Skeleton.jsx";
import { confirmAction } from "../utils/confirm.js";

export default function Contacts() {
  const { contacts, loading, error, fetchContacts, toggleRead, deleteContact } = useContactStore();
  const [selectedMessage, setSelectedMessage] = useState(null);
  const detailRef = useRef(null);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const handleToggleRead = async (id, currentReadState) => {
    const res = await toggleRead(id, !currentReadState);
    if (!res.success) toast.error(res.message);
  };

  const handleDelete = async (id) => {
    if (await confirmAction({ title: "Delete this message?", message: "It's removed for good and can't be brought back.", confirmLabel: "Delete", danger: true })) {
      const res = await deleteContact(id);
      if (res.success) {
        if (selectedMessage?._id === id) {
          setSelectedMessage(null);
        }
        toast.success("Message deleted");
      } else {
        toast.error(res.message);
      }
    }
  };

  const handleSelectMessage = (contact) => {
    setSelectedMessage(contact);
    // On phones the message opens below the list, so bring it into view
    if (window.innerWidth < 768) setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    if (!contact.isRead) {
      handleToggleRead(contact._id, false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header banner */}
      <PageHeader icon={Mail} title="Messages" desc="What visitors send through the contact form on your site." />

      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      {loading && contacts.length === 0 ? (
        <SkeletonRows rows={4} />
      ) : contacts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white">
          <EmptyState tone="green" icon={Inbox} title="No messages yet" text="When someone writes to you from the contact page, it shows up here." />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-5 lg:gap-5">
          {/* Left: Message list */}
          <div className="md:col-span-2 space-y-3 overflow-y-auto max-h-[420px] md:max-h-[600px] pr-1">
            {contacts.map((contact) => (
              <div
                key={contact._id}
                onClick={() => handleSelectMessage(contact)}
                className={`rounded-xl border p-4 cursor-pointer text-left transition duration-200 ${
                  selectedMessage?._id === contact._id
                    ? "border-blue-500 bg-blue-50/20 shadow-sm"
                    : contact.isRead
                      ? "border-slate-200 bg-white hover:bg-slate-50"
                      : "border-blue-100 bg-blue-500/2 hover:bg-blue-500/4"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm truncate ${contact.isRead ? "font-semibold text-slate-700" : "font-extrabold text-slate-900"}`}>
                    {contact.name}
                  </span>
                  <span className="text-[10px] font-medium text-slate-400 shrink-0">
                    {new Date(contact.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className={`text-xs mt-1 truncate ${contact.isRead ? "text-slate-500" : "font-bold text-slate-700"}`}>
                  {contact.subject}
                </p>
                <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                  {contact.message}
                </p>
                
                {/* Visual marker for unread */}
                {!contact.isRead && (
                  <span className="mt-2.5 inline-block h-2 w-2 rounded-full bg-blue-600"></span>
                )}
              </div>
            ))}
          </div>

          {/* Right: Message Detail Viewer */}
          <div ref={detailRef} className="md:col-span-3 scroll-mt-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm min-h-[300px] md:min-h-[400px] flex flex-col">
            {selectedMessage ? (
              <div className="flex-1 flex flex-col justify-between space-y-6">
                <div className="space-y-6">
                  {/* Sender Header details */}
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between border-b border-slate-100 pb-4 gap-4">
                    <div>
                      <h3 className="font-black text-slate-800 text-base leading-tight">
                        {selectedMessage.subject}
                      </h3>
                      <p className="text-sm font-semibold text-slate-600 mt-1">
                        From: {selectedMessage.name} &bull; <a href={`mailto:${selectedMessage.email}`} className="text-blue-600 hover:underline">{selectedMessage.email}</a>
                      </p>
                    </div>
                    <span className="text-xs text-slate-400 font-semibold shrink-0">
                      Received: {new Date(selectedMessage.createdAt).toLocaleString()}
                    </span>
                  </div>

                  {/* Message Body */}
                  <div className="rounded-xl bg-slate-50 p-5 border border-slate-100 min-h-[150px]">
                    <p className="text-sm leading-relaxed text-slate-750 font-medium whitespace-pre-wrap">
                      {selectedMessage.message}
                    </p>
                  </div>
                </div>

                {/* Bottom Message Actions */}
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-4 shrink-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleToggleRead(selectedMessage._id, selectedMessage.isRead)}
                      className={`flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition duration-200 ${
                        selectedMessage.isRead
                          ? "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                          : "bg-blue-50 border-blue-100 text-blue-600 hover:bg-blue-100"
                      }`}
                    >
                      {selectedMessage.isRead ? (
                        <>
                          <EyeOff className="h-4 w-4" />
                          Mark as Unread
                        </>
                      ) : (
                        <>
                          <Eye className="h-4 w-4" />
                          Mark as Read
                        </>
                      )}
                    </button>
                    <a
                      href={`mailto:${selectedMessage.email}?subject=Re: ${selectedMessage.subject}`}
                      className="rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-4 py-2.5 transition"
                    >
                      Reply by Email
                    </a>
                  </div>
                  <button
                    onClick={() => handleDelete(selectedMessage._id)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 border border-red-100 text-red-600 hover:bg-red-600 hover:text-white transition duration-200"
                    title="Delete Message"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 items-center justify-center">
                <EmptyState compact icon={MousePointerClick} title="Pick a message" text="Choose one from the list to read it here." />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
