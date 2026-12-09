import { useRef } from "react"


function DocumentPanel({
  documents = [],
  selectedDocumentIds = [],
  onUpload,
  onDelete,
  onToggleDocument,
  isUploading = false,
  disabled = false,
}) {
  const fileInputRef = useRef(null)

  function handleFileChange(event) {
    const file = event.target.files?.[0]

    if (file) {
      onUpload(file)
    }

    event.target.value = ""
  }

  return (
    <section className="border-t border-zinc-800 p-3">

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
          Documents
        </h2>

        <span className="text-xs text-zinc-500">
          {documents.length}
        </span>
      </div>

      {/* Hidden file input */}

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileChange}
        className="hidden"
        disabled={disabled || isUploading}
      />

      {/* Upload button */}

      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={disabled || isUploading}
        className="
          mb-3 w-full rounded-lg
          border border-dashed border-zinc-700
          px-3 py-3 text-sm text-zinc-300
          transition hover:bg-zinc-800
          disabled:cursor-not-allowed
          disabled:opacity-50
        "
      >
        {isUploading
          ? "Uploading & processing..."
          : "+ Upload PDF"}
      </button>

      {/* Document list */}

      <div className="max-h-60 space-y-2 overflow-y-auto">

        {documents.length === 0 && (
          <p className="py-3 text-center text-xs text-zinc-500">
            No documents uploaded.
          </p>
        )}

        {documents.map((document) => {
          const isProcessed =
            document.status === "processed"

          const isSelected =
            selectedDocumentIds.includes(document.id)

          return (
            <div
              key={document.id}
              className="
                flex items-center gap-2
                rounded-lg border border-zinc-800
                bg-zinc-950 p-2
              "
            >
              <input
                type="checkbox"
                checked={isSelected}
                disabled={!isProcessed || disabled}
                onChange={() =>
                  onToggleDocument(document.id)
                }
                aria-label={`Select ${document.title}`}
                className="accent-zinc-300"
              />

              <div className="min-w-0 flex-1">

                <p
                  title={document.title}
                  className="truncate text-xs text-zinc-200"
                >
                  {document.title}
                </p>

                <p
                  className={`mt-1 text-[10px] ${
                    isProcessed
                      ? "text-emerald-400"
                      : document.status === "failed"
                        ? "text-red-400"
                        : "text-amber-400"
                  }`}
                >
                  {document.status}
                </p>

              </div>

              <button
                onClick={() => onDelete(document.id)}
                disabled={
                  disabled ||
                  document.status === "processing"
                }
                title="Delete document"
                aria-label={`Delete ${document.title}`}
                className="
                  rounded px-2 py-1
                  text-zinc-500
                  hover:bg-red-950
                  hover:text-red-400
                  disabled:opacity-40
                "
              >
                ×
              </button>

            </div>
          )
        })}

      </div>

      <p className="mt-3 text-xs text-zinc-500">
        {selectedDocumentIds.length} document(s) selected
      </p>

    </section>
  )
}

export default DocumentPanel