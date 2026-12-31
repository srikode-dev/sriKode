import { toast } from "sonner";
import { Sparkles, Loader, Crop, Trash2 } from "lucide-react";

// The fields for one content block in the post editor (heading, paragraph, code, image, callout, quote, list, table, divider)
export default function BlockFields({ block, index, updateBlock, isUploadingThisBlock, handleSelectBlockFile }) {
  return (
    <div className="space-y-4">
      {/* 1. Heading block */}
      {block.type === "heading" && (
        <div className="flex gap-4">
          <select
            value={block.level || 2}
            onChange={(e) => updateBlock(index, { level: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-650"
          >
            <option value={2}>H2</option>
            <option value={3}>H3</option>
            <option value={4}>H4</option>
          </select>
          <input
            type="text"
            value={block.text || ""}
            onChange={(e) => updateBlock(index, { text: e.target.value })}
            placeholder="Heading text..."
            className="flex-1 rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-800 font-semibold outline-none focus:border-blue-500"
          />
        </div>
      )}

      {/* 2. Paragraph block */}
      {block.type === "paragraph" && (
        <textarea
          value={block.text || ""}
          onChange={(e) => updateBlock(index, { text: e.target.value })}
          rows={3}
          placeholder="Body text... (Supports standard HTML tags like <b> <i> <a href='...'>)"
          className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-700 outline-none focus:border-blue-500"
        />
      )}

      {/* 3. Code block */}
      {block.type === "code" && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={block.filename || ""}
              onChange={(e) => updateBlock(index, { filename: e.target.value })}
              placeholder="filename (e.g. Card.jsx)"
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs outline-none focus:border-blue-500"
            />
            <select
              value={block.language || "javascript"}
              onChange={(e) => updateBlock(index, { language: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-600"
            >
              <option value="html">HTML</option>
              <option value="css">CSS</option>
              <option value="javascript">JavaScript</option>
              <option value="jsx">JSX</option>
              <option value="bash">Bash</option>
              <option value="json">JSON</option>
              <option value="python">Python</option>
              <option value="typescript">TypeScript</option>
            </select>
          </div>
          <textarea
            value={block.code || ""}
            onChange={(e) => updateBlock(index, { code: e.target.value })}
            rows={6}
            placeholder="Paste code snippet..."
            className="w-full rounded-xl border border-slate-250 bg-slate-900 px-4 py-3 text-xs text-slate-200 font-mono outline-none"
          />
        </div>
      )}

      {/* 4. Image Block */}
      {block.type === "image" && (
        <div className="space-y-3">
          {/* Size Indicator Badge */}
          <div className="flex items-center justify-between bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
              📐 Recommended Size: <strong className="font-mono text-blue-700">1080 × 1080 px (1:1)</strong> or <strong className="font-mono text-blue-700">1200 × 800 px</strong>
            </span>
          </div>

          {/* AI Generated Diagram / Art Direction Prompt */}
          {block.imagePrompt && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-indigo-900 flex items-center gap-1.5 text-[11px]">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                  Image Prompt
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(block.imagePrompt);
                      toast.success("Diagram prompt copied to clipboard!");
                    }}
                    className="px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-[10px] font-bold text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
                  >
                    Copy Prompt
                  </button>
                </div>
              </div>
              <p className="text-slate-650 font-mono text-[11px] leading-relaxed break-words bg-white/80 p-2 rounded-lg border border-indigo-100/80 select-all">
                {block.imagePrompt}
              </p>
            </div>
          )}

          <div className="flex items-center gap-3">
            <input
              type="text"
              value={block.src || ""}
              onChange={(e) => updateBlock(index, { src: e.target.value })}
              placeholder="Image URL (from CDN) or click Upload & Crop..."
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2 text-xs outline-none focus:border-blue-500"
            />
            <label className="flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-bold text-blue-700 px-4 py-2 cursor-pointer transition shrink-0 shadow-xs">
              {isUploadingThisBlock ? (
                <Loader className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Crop className="h-3.5 w-3.5" />
              )}
              Upload & Crop
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleSelectBlockFile(e, index)}
                className="hidden"
                disabled={isUploadingThisBlock}
              />
            </label>
          </div>

          {/* Thumbnail preview if an image URL exists */}
          {block.src && (
            <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 max-h-48 flex items-center justify-center group p-2">
              <img
                src={block.src}
                alt={block.alt || "Block preview"}
                className="max-h-44 w-auto object-contain rounded-lg shadow-xs"
              />
            </div>
          )}

          <input
            type="text"
            value={block.alt || ""}
            onChange={(e) => updateBlock(index, { alt: e.target.value })}
            placeholder="Alt description (for accessibility)..."
            className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs outline-none"
          />
          <input
            type="text"
            value={block.caption || ""}
            onChange={(e) => updateBlock(index, { caption: e.target.value })}
            placeholder="Caption shown below the image..."
            className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs outline-none"
          />
        </div>
      )}

      {/* 5. Callout Block */}
      {block.type === "callout" && (
        <div className="space-y-3">
          <div className="flex gap-4">
            <select
              value={block.variant || "info"}
              onChange={(e) => updateBlock(index, { variant: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-650"
            >
              <option value="info">Info (Blue)</option>
              <option value="success">Success (Green)</option>
              <option value="warning">Warning (Yellow)</option>
              <option value="danger">Danger (Red)</option>
            </select>
            <input
              type="text"
              value={block.title || ""}
              onChange={(e) => updateBlock(index, { title: e.target.value })}
              placeholder="Callout title (e.g. Pro Tip)..."
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2 text-xs outline-none"
            />
          </div>
          <textarea
            value={block.text || ""}
            onChange={(e) => updateBlock(index, { text: e.target.value })}
            rows={2}
            placeholder="Callout description text..."
            className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs outline-none"
          />
        </div>
      )}

      {/* 6. Quote Block */}
      {block.type === "quote" && (
        <div className="space-y-3">
          <textarea
            value={block.text || ""}
            onChange={(e) => updateBlock(index, { text: e.target.value })}
            rows={2}
            placeholder="Quote content..."
            className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs italic outline-none"
          />
          <input
            type="text"
            value={block.author || ""}
            onChange={(e) => updateBlock(index, { author: e.target.value })}
            placeholder="Quote author (e.g. Cory House)..."
            className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs outline-none"
          />
        </div>
      )}

      {/* 7. List Block */}
      {block.type === "list" && (
        <div className="space-y-3">
          <select
            value={block.style || "unordered"}
            onChange={(e) => updateBlock(index, { style: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-650"
          >
            <option value="unordered">Unordered (Bullets)</option>
            <option value="ordered">Ordered (Numbers)</option>
          </select>
          <div className="space-y-2">
            {(block.items || [""]).map((item, itemIdx) => (
              <div key={itemIdx} className="flex gap-2">
                <input
                  type="text"
                  value={item}
                  onChange={(e) => {
                    const newItems = [...(block.items || [])];
                    newItems[itemIdx] = e.target.value;
                    updateBlock(index, { items: newItems });
                  }}
                  placeholder="List item..."
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-2 text-xs outline-none focus:border-blue-500"
                />
                <button
                  onClick={() => {
                    const newItems = [...(block.items || [])];
                    newItems.splice(itemIdx, 1);
                    updateBlock(index, { items: newItems.length ? newItems : [""] });
                  }}
                  className="px-2 text-red-500 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <button
            onClick={() => {
              const newItems = [...(block.items || []), ""];
              updateBlock(index, { items: newItems });
            }}
            className="text-xs text-blue-600 font-bold hover:text-blue-500 cursor-pointer"
          >
            + Add Item
          </button>
        </div>
      )}

      {/* 8. Table Block */}
      {block.type === "table" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">
              Table Grid ({(block.headers || []).length} cols × {(block.rows || []).length} rows)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const newHeaders = [...(block.headers || []), `Col ${(block.headers || []).length + 1}`];
                  const newRows = (block.rows || []).map((row) => [...row, ""]);
                  updateBlock(index, { headers: newHeaders, rows: newRows });
                }}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 px-2 py-1 rounded bg-blue-50 cursor-pointer"
              >
                + Add Column
              </button>
              <button
                type="button"
                onClick={() => {
                  const newRow = new Array((block.headers || []).length).fill("");
                  updateBlock(index, { rows: [...(block.rows || []), newRow] });
                }}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 px-2 py-1 rounded bg-emerald-50 cursor-pointer"
              >
                + Add Row
              </button>
            </div>
          </div>

          {/* Interactive Table Grid */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50/40 p-3">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  {(block.headers || []).map((h, colIdx) => (
                    <th key={colIdx} className="p-1 pb-2 font-bold text-slate-700 text-left">
                      <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1.5 shadow-2xs">
                        <input
                          type="text"
                          value={h}
                          onChange={(e) => {
                            const newH = [...(block.headers || [])];
                            newH[colIdx] = e.target.value;
                            updateBlock(index, { headers: newH });
                          }}
                          placeholder={`Header ${colIdx + 1}`}
                          className="w-full bg-transparent font-bold text-slate-800 outline-none"
                        />
                        {(block.headers || []).length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const newH = (block.headers || []).filter((_, c) => c !== colIdx);
                              const newR = (block.rows || []).map((r) => r.filter((_, c) => c !== colIdx));
                              updateBlock(index, { headers: newH, rows: newR });
                            }}
                            className="text-slate-350 hover:text-red-500 cursor-pointer text-xs"
                            title="Delete Column"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                  <th className="w-8 p-1"></th>
                </tr>
              </thead>
              <tbody className="space-y-1">
                {(block.rows || []).map((row, rowIdx) => (
                  <tr key={rowIdx}>
                    {(row || []).map((cell, colIdx) => (
                      <td key={colIdx} className="p-1">
                        <input
                          type="text"
                          value={cell}
                          onChange={(e) => {
                            const newRows = (block.rows || []).map((r, rIdx) => {
                              if (rIdx !== rowIdx) return r;
                              const updated = [...r];
                              updated[colIdx] = e.target.value;
                              return updated;
                            });
                            updateBlock(index, { rows: newRows });
                          }}
                          placeholder="Cell value..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500 shadow-2xs"
                        />
                      </td>
                    ))}
                    <td className="p-1 text-center">
                      {(block.rows || []).length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const newRows = (block.rows || []).filter((_, r) => r !== rowIdx);
                            updateBlock(index, { rows: newRows });
                          }}
                          className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                          title="Delete Row"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 9. Divider Block */}
      {block.type === "divider" && (
        <div className="py-3 px-4 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-center">
          <hr className="w-full border-t border-slate-300" />
          <span className="absolute px-3 bg-slate-50 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
            Horizontal Divider
          </span>
        </div>
      )}
    </div>
  );
}
