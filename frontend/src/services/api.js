const API_BASE_URL = "/api"


export async function sendChatMessage({
  question,
  conversationId = null,
  documentIds = [],
  k = 4,
}) {
  const response = await fetch(
    `${API_BASE_URL}/chat/`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        question,
        conversation_id: conversationId,
        document_ids: documentIds,
        k,
      }),
    },
  )

  const data = await response.json()

  if (!response.ok) {
    throw new Error(
      data.detail ||
        data.error ||
        "Failed to send message.",
    )
  }

  return data
}


export async function getConversations() {
  const response = await fetch(
    `${API_BASE_URL}/chat/conversations/`,
  )

  const data = await response.json()

  if (!response.ok) {
    throw new Error(
      data.detail ||
        data.error ||
        "Failed to load conversations.",
    )
  }

  return data
}


export async function getConversation(
  conversationId,
) {
  const response = await fetch(
    `${API_BASE_URL}/chat/${conversationId}/`,
  )

  const data = await response.json()

  if (!response.ok) {
    throw new Error(
      data.detail ||
        data.error ||
        "Failed to load conversation.",
    )
  }

  return data
}

export async function getDocuments() {
  const response = await fetch(
    `${API_BASE_URL}/documents/`,
  )

  const data = await response.json()

  if (!response.ok) {
    throw new Error(
      data.error || "Failed to load documents.",
    )
  }

  return data
}


export async function uploadDocument(file) {
  const formData = new FormData()

  formData.append("file", file)

  formData.append(
    "title",
    file.name.replace(/\.pdf$/i, "").slice(0, 255),
  )

  const response = await fetch(
    `${API_BASE_URL}/documents/upload/`,
    {
      method: "POST",
      body: formData,
    },
  )

  const data = await response.json()

  if (!response.ok) {
    throw new Error(
      data.detail ||
      data.error ||
      JSON.stringify(data) ||
      "Failed to upload document.",
    )
  }

  return data
}


export async function deleteDocument(documentId) {
  const response = await fetch(
    `${API_BASE_URL}/documents/${documentId}/`,
    {
      method: "DELETE",
    },
  )

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))

    throw new Error(
      data.detail ||
      data.error ||
      "Failed to delete document.",
    )
  }

  return true
}