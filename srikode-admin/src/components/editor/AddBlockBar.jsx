import { AlignLeft, Heading, Code, Table as TableIcon, AlertCircle, List, Image as ImageIcon, Quote, Minus } from "lucide-react";

// Buttons that add a new content block to the end of the post
export default function AddBlockBar({ addBlock }) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Add Content Block
        </span>
        <span className="text-[11px] text-slate-400">
          Click to insert into article
        </span>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2">
        <button
          type="button"
          onClick={() => addBlock("paragraph")}
          className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-violet-50 hover:border-violet-200 text-slate-700 hover:text-violet-700 transition cursor-pointer group shadow-2xs"
          title="Add Body Paragraph"
        >
          <AlignLeft className="h-4 w-4 text-violet-500 group-hover:scale-110 transition-transform" />
          <span className="text-[11px] font-bold">Text</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock("heading")}
          className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-blue-50 hover:border-blue-200 text-slate-700 hover:text-blue-700 transition cursor-pointer group shadow-2xs"
          title="Add Section Heading"
        >
          <Heading className="h-4 w-4 text-blue-500 group-hover:scale-110 transition-transform" />
          <span className="text-[11px] font-bold">Heading</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock("code")}
          className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-amber-50 hover:border-amber-200 text-slate-700 hover:text-amber-700 transition cursor-pointer group shadow-2xs"
          title="Add Code Snippet"
        >
          <Code className="h-4 w-4 text-amber-500 group-hover:scale-110 transition-transform" />
          <span className="text-[11px] font-bold">Code</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock("table")}
          className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-teal-50 hover:border-teal-200 text-slate-700 hover:text-teal-700 transition cursor-pointer group shadow-2xs"
          title="Add Comparison / Data Table"
        >
          <TableIcon className="h-4 w-4 text-teal-600 group-hover:scale-110 transition-transform" />
          <span className="text-[11px] font-bold">Table</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock("callout")}
          className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-rose-50 hover:border-rose-200 text-slate-700 hover:text-rose-700 transition cursor-pointer group shadow-2xs"
          title="Add Callout or Warning"
        >
          <AlertCircle className="h-4 w-4 text-rose-500 group-hover:scale-110 transition-transform" />
          <span className="text-[11px] font-bold">Callout</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock("list")}
          className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-pink-50 hover:border-pink-200 text-slate-700 hover:text-pink-700 transition cursor-pointer group shadow-2xs"
          title="Add Bulleted or Numbered List"
        >
          <List className="h-4 w-4 text-pink-500 group-hover:scale-110 transition-transform" />
          <span className="text-[11px] font-bold">List</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock("image")}
          className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-emerald-50 hover:border-emerald-200 text-slate-700 hover:text-emerald-700 transition cursor-pointer group shadow-2xs"
          title="Add Image or Diagram"
        >
          <ImageIcon className="h-4 w-4 text-emerald-500 group-hover:scale-110 transition-transform" />
          <span className="text-[11px] font-bold">Image</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock("quote")}
          className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-purple-50 hover:border-purple-200 text-slate-700 hover:text-purple-700 transition cursor-pointer group shadow-2xs"
          title="Add Quote"
        >
          <Quote className="h-4 w-4 text-purple-500 group-hover:scale-110 transition-transform" />
          <span className="text-[11px] font-bold">Quote</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock("divider")}
          className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition cursor-pointer group shadow-2xs"
          title="Add Divider Line"
        >
          <Minus className="h-4 w-4 text-slate-500 group-hover:scale-110 transition-transform" />
          <span className="text-[11px] font-bold">Divider</span>
        </button>
      </div>
    </div>
  );
}
