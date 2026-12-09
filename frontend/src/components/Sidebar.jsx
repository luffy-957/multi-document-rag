import { useState } from "react"

import {
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  MessageSquare,
} from "lucide-react"

import DocumentPanel from "./DocumentPanel"


function Sidebar({
  conversations = [],
  activeConversationId,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  documentPanelProps,
  disabled = false,
}) {
  const [openMenuId, setOpenMenuId] = useState(null)

  function handleRename(conversation) {
    setOpenMenuId(null)

    const title = window.prompt(
      "Rename conversation",
      conversation.title,
    )

    if (title === null || !title.trim()) {
      return
    }

    onRenameConversation(
      conversation.id,
      title.trim(),
    )
  }

  function handleDelete(conversation) {
    setOpenMenuId(null)

    const confirmed = window.confirm(
      `Delete "${conversation.title}" permanently?`
    )

    if (confirmed) {
      onDeleteConversation(conversation.id)
    }
  }

  return (
    <aside className="w-72 shrink-0 border-r border-zinc-800 bg-zinc-900">

      <div className="flex h-full flex-col">

        {/* Header */}
        <div className="border-b border-zinc-800 p-4">
          <h1 className="text-lg font-semibold">
            MultiDoc RAG
          </h1>

          <p className="mt-1 text-xs text-zinc-500">
            Document Intelligence
          </p>
        </div>

        {/* New Chat */}
        <div className="p-3">
          <button
            disabled={disabled}
            onClick={() => {
              setOpenMenuId(null)
              onNewChat()
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-medium hover:bg-zinc-700 disabled:opacity-50"
          >
            <Plus size={16} />
            New Chat
          </button>
        </div>

        {/* Conversations */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3">

          <p className="px-2 py-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
            Conversations
          </p>

          {conversations.length === 0 && (
            <p className="px-2 py-3 text-xs text-zinc-600">
              No conversations yet.
            </p>
          )}

          <div className="space-y-1">

            {conversations.map((conversation) => {
              const isActive =
                conversation.id === activeConversationId

              return (
                <div key={conversation.id}>

                  <div
                    className={`group flex items-center rounded-lg ${
                      isActive
                        ? "bg-zinc-800"
                        : "hover:bg-zinc-800/60"
                    }`}
                  >

                    <button
                      disabled={disabled}
                      onClick={() => {
                        setOpenMenuId(null)
                        onSelectConversation(conversation.id)
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left text-sm disabled:opacity-50"
                    >
                      <MessageSquare
                        size={14}
                        className="shrink-0 text-zinc-500"
                      />

                      <span className="truncate">
                        {conversation.title}
                      </span>
                    </button>

                    <button
                      disabled={disabled}
                      aria-label="Conversation options"
                      aria-expanded={
                        openMenuId === conversation.id
                      }
                      onClick={() =>
                        setOpenMenuId(
                          openMenuId === conversation.id
                            ? null
                            : conversation.id
                        )
                      }
                      className="mr-1 rounded p-2 text-zinc-400 hover:bg-zinc-700 hover:text-white disabled:opacity-40"
                    >
                      <MoreHorizontal size={16} />
                    </button>

                  </div>

                  {/* Conversation menu */}
                  {openMenuId === conversation.id && (
                    <div className="my-1 ml-5 rounded-lg border border-zinc-700 bg-zinc-800 p-1">

                      <button
                        disabled={disabled}
                        onClick={() =>
                          handleRename(conversation)
                        }
                        className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs hover:bg-zinc-700"
                      >
                        <Pencil size={14} />
                        Rename
                      </button>

                      <button
                        disabled={disabled}
                        onClick={() =>
                          handleDelete(conversation)
                        }
                        className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs text-red-400 hover:bg-red-950"
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>

                    </div>
                  )}

                </div>
              )
            })}

          </div>
        </div>

        {/* Document Management */}
        <DocumentPanel {...documentPanelProps} />

        {/* Footer */}
        <div className="border-t border-zinc-800 p-3">
          <p className="text-xs text-zinc-600">
            Multi-Document RAG
          </p>
        </div>

      </div>
    </aside>
  )
}

export default Sidebar