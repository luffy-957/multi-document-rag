import { useEffect, useState } from "react"

import ChatHeader from "./components/ChatHeader"
import ChatInput from "./components/ChatInput"
import ChatMessage from "./components/ChatMessage"
import Sidebar from "./components/Sidebar"

import {
  getConversation,
  getConversations,
  sendChatMessage,
  getDocuments,
  uploadDocument,
  deleteDocument,
  renameConversation,
  deleteConversation,
} from "./services/api"


function App() {
  const [messages, setMessages] = useState([])

  const [conversations, setConversations] =
    useState([])

  const [conversationId, setConversationId] =
    useState(null)

  const [isLoading, setIsLoading] =
    useState(false)

  const [isLoadingConversations, setIsLoadingConversations] =
    useState(true)

  const [error, setError] = useState(null)

  const [documents, setDocuments] = useState([])

  const [selectedDocumentIds, setSelectedDocumentIds] =
    useState([])

  const [isUploading, setIsUploading] =
    useState(false)

  const [isLoadingDocuments, setIsLoadingDocuments] =
    useState(true)

  const [isDeletingDocument, setIsDeletingDocument] =
    useState(false)

  const [isManagingConversation, setIsManagingConversation] =
    useState(false)

  // --------------------------------------------------
  // Load conversations and document panel when app starts
  // --------------------------------------------------
  useEffect(() => {
    loadDocuments(true)
  }, [])

  async function loadDocuments(selectAll = false) {
    setIsLoadingDocuments(true)

    try {
      const data = await getDocuments()

      setDocuments(data)

      const processedIds = data
        .filter((document) =>
          document.status === "processed"
        )
        .map((document) => document.id)

      setSelectedDocumentIds((current) =>
        selectAll
          ? processedIds
          : current.filter((id) =>
              processedIds.includes(id)
            )
      )

    } catch (error) {
      setError(error.message)
    } finally {
      setIsLoadingDocuments(false)
    }
  }

  useEffect(() => {
    loadConversations()
  }, [])


  async function loadConversations() {
    try {
      setIsLoadingConversations(true)

      const data =
        await getConversations()

      setConversations(data)
    } catch (error) {
      console.error(error)

      setError(
        error.message ||
          "Failed to load conversations.",
      )
    } finally {
      setIsLoadingConversations(false)
    }
  }
  //conversation rename handler
  async function handleRenameConversation(id, title) {
    if (
      isLoading ||
      isUploading ||
      isDeletingDocument ||
      isManagingConversation
    ) {
      return
    }

    setError(null)
    setIsManagingConversation(true)

    try {
      await renameConversation(id, title)

      await loadConversations()

    } catch (error) {
      setError(error.message)

    } finally {
      setIsManagingConversation(false)
    }
  }

  //delete handler
  async function handleDeleteConversation(id) {
    if (
      isLoading ||
      isUploading ||
      isDeletingDocument ||
      isManagingConversation
    ) {
      return
    }

    setError(null)
    setIsManagingConversation(true)

    try {
      await deleteConversation(id)

      if (conversationId === id) {
        setMessages([])
        setConversationId(null)
      }

      await loadConversations()

    } catch (error) {
      setError(error.message)

    } finally {
      setIsManagingConversation(false)
    }
  }
  //Upload Handler
  async function handleUpload(file) {
    if (isUploading || isLoading || isDeletingDocument) {
      return
    }

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files are allowed.")
      return
    }

    if (file.size > 20 * 1024 * 1024) {
      setError("PDF file must not exceed 20 MB.")
      return
    }

    setError(null)
    setIsUploading(true)

    try {
      const result = await uploadDocument(file)

      await loadDocuments()

      if (result.document.status === "processed") {
        setSelectedDocumentIds((current) => [
          ...new Set([
            ...current,
            result.document.id,
          ]),
        ])
      }

    } catch (error) {
      setError(error.message)

      await loadDocuments()

    } finally {
      setIsUploading(false)
    }
  }

  //delete handler

  async function handleDeleteDocument(documentId) {
    if (isLoading || isUploading || isDeletingDocument) {
      return
    }

    const confirmed = window.confirm(
      "Delete this document and its indexed embeddings?"
    )

    if (!confirmed) {
      return
    }

    setError(null)
    setIsDeletingDocument(true)

    try {
      await deleteDocument(documentId)

      setSelectedDocumentIds((current) =>
        current.filter((id) => id !== documentId)
      )

      await loadDocuments()

    } catch (error) {
      setError(error.message)
      await loadDocuments()

    } finally {
      setIsDeletingDocument(false)
    }
  }
  // Send message

  async function handleSend(question) {
    if (
      isLoading ||
      isUploading ||
      isDeletingDocument ||
      isLoadingDocuments
    ) {
      return
    }

    if (selectedDocumentIds.length === 0) {
      setError("Please select at least one processed document.")
      return
    }

    setError(null)

    const userMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
      sources: [],
    }

    setMessages(
      (currentMessages) => [
        ...currentMessages,
        userMessage,
      ],
    )

    setIsLoading(true)

    try {
      const result =
        await sendChatMessage({
          question,
          conversationId,
          documentIds: selectedDocumentIds,
          k: 4,
        })

      const newConversationId =
        result.conversation_id

      if (!conversationId) {
        setConversationId(
          newConversationId,
        )
      }

      const assistantMessage = {
        id: result.message_id,
        role: "assistant",
        content: result.answer,
        sources:
          result.sources || [],
      }

      setMessages(
        (currentMessages) => [
          ...currentMessages,
          assistantMessage,
        ],
      )

      // Refresh sidebar
      await loadConversations()

    } catch (error) {
      console.error(error)

      setError(
        error.message ||
          "Something went wrong while generating the answer.",
      )
    } finally {
      setIsLoading(false)
    }
  }

function handleToggleDocument(documentId) {
  setSelectedDocumentIds((current) =>
    current.includes(documentId)
      ? current.filter((id) => id !== documentId)
      : [...current, documentId]
  )
}
  // Create new chat
  function handleNewChat() {
    setMessages([])
    setConversationId(null)
    setError(null)
  }


  // Load an existing conversation

  async function handleSelectConversation(
    id,
  ) {
    if (isLoading) {
      return
    }

    setError(null)
    setIsLoading(true)

    try {
      const conversation =
        await getConversation(id)

      setConversationId(
        conversation.id,
      )

      setMessages(
        conversation.messages.map(
          (message) => ({
            id: message.id,
            role: message.role,
            content: message.content,
            sources:
              message.sources || [],
          }),
        ),
      )

    } catch (error) {
      console.error(error)

      setError(
        error.message ||
          "Failed to load conversation.",
      )
    } finally {
      setIsLoading(false)
    }
  }


  // --------------------------------------------------
  // Current conversation title
  // --------------------------------------------------

  const activeConversation =
    conversations.find(
      (conversation) =>
        conversation.id ===
        conversationId,
    )

  const conversationTitle =
    activeConversation?.title ||
    "New Conversation"


  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100">

      <Sidebar
        conversations={conversations}
        activeConversationId={conversationId}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        disabled={
          isLoading ||
          isUploading ||
          isDeletingDocument ||
          isLoadingDocuments ||
          isManagingConversation
        }
        documentPanelProps={{
          documents,
          selectedDocumentIds,
          onUpload: handleUpload,
          onDelete: handleDeleteDocument,
          onToggleDocument: handleToggleDocument,
          isUploading,
          disabled:
            isLoading ||
            isDeletingDocument ||
            isLoadingDocuments ||
            isUploading ||
            isManagingConversation,
        }}
      />

      <main className="flex min-w-0 flex-1 flex-col">

        <ChatHeader
          conversationTitle={
            conversationTitle
          }
        />

        {/* Messages */}
        <div className="flex-1 overflow-y-auto">

          <div
            className="
              mx-auto
              flex
              max-w-3xl
              flex-col
              gap-5
              px-6
              py-8
            "
          >

            {messages.length === 0 && (
              <div
                className="
                  flex
                  min-h-[60vh]
                  flex-col
                  items-center
                  justify-center
                  text-center
                "
              >
                <div
                  className="
                    mb-5
                    flex
                    h-14
                    w-14
                    items-center
                    justify-center
                    rounded-2xl
                    bg-zinc-800
                    text-xl
                  "
                >
                  ✦
                </div>

                <h2 className="text-2xl font-semibold">
                  Ask your documents
                </h2>

                <p
                  className="
                    mt-2
                    max-w-md
                    text-sm
                    leading-6
                    text-zinc-500
                  "
                >
                  Upload your documents and ask
                  questions about their contents
                  using retrieval-augmented
                  generation.
                </p>
              </div>
            )}

            {messages.map(
              (message) => (
                <ChatMessage
                  key={message.id}
                  role={message.role}
                  content={message.content}
                  sources={
                    message.sources
                  }
                />
              ),
            )}

            {/* Loading */}
            {isLoading && (
              <div className="flex justify-start">
                <div
                  className="
                    rounded-2xl
                    bg-zinc-900
                    px-4
                    py-3
                    text-sm
                    text-zinc-500
                  "
                >
                  Thinking...
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div
                className="
                  rounded-xl
                  border
                  border-red-900
                  bg-red-950/30
                  px-4
                  py-3
                  text-sm
                  text-red-300
                "
              >
                {error}
              </div>
            )}

          </div>
        </div>

        <ChatInput
          onSend={handleSend}
          isLoading={isLoading}
          disabled={
            isLoadingConversations ||
            isLoadingDocuments ||
            isUploading ||
            isDeletingDocument ||
            isManagingConversation ||
          selectedDocumentIds.length === 0
          }
          placeholder={
            isUploading
              ? "Processing document..."
              : selectedDocumentIds.length === 0
                ? "Upload or select a processed PDF first..."
                : "Ask about your documents..."
          }
        />        

      </main>
    </div>
  )
}

export default App