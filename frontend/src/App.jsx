
import { useEffect, useRef, useState } from 'react'
import {
  Server,
  Folder,
  Image,
  Video,
  NotebookPen,
  LogOut,
  HardDrive,
  ShieldCheck,
  ArrowUpRight,
  Download,
  Trash2,
  Upload,
  RefreshCw,
} from 'lucide-react'
import './App.css'

function App() {
  const [authenticated, setAuthenticated] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [server, setServer] = useState(null)
  const [files, setFiles] = useState([])
  const [storage, setStorage] = useState(null)
  const [filesOpen, setFilesOpen] = useState(false)
  const [filesLoading, setFilesLoading] = useState(false)
  const [fileError, setFileError] = useState('')
  const [fileSuccess, setFileSuccess] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const fileInputRef = useRef(null)

  const [activeSection, setActiveSection] = useState('files')

const [photos, setPhotos] = useState([])
const [videos, setVideos] = useState([])

const [mediaLoading, setMediaLoading] = useState(false)
const [mediaError, setMediaError] = useState('')
const [mediaSuccess, setMediaSuccess] = useState('')
const [mediaUploading, setMediaUploading] = useState(false)

const photoInputRef = useRef(null)
const videoInputRef = useRef(null)
const [notes, setNotes] = useState([])
const [notesLoading, setNotesLoading] = useState(false)
const [notesSaving, setNotesSaving] = useState(false)
const [notesError, setNotesError] = useState('')
const [notesSuccess, setNotesSuccess] = useState('')
const [editingNoteId, setEditingNoteId] = useState(null)
const [noteTitle, setNoteTitle] = useState('')
const [noteContent, setNoteContent] = useState('')
const [noteEditorOpen, setNoteEditorOpen] = useState(false)

  async function loadServer() {
    const response = await fetch('/api/server', {
      credentials: 'include',
    })

    if (!response.ok) {
      throw new Error('Unable to load server information.')
    }

    const data = await response.json()
    setServer(data)
  }
    async function loadFiles() {
    setFilesLoading(true)
    setFileError('')

    try {
      const [filesResponse, storageResponse] = await Promise.all([
        fetch('/api/files', { credentials: 'include' }),
        fetch('/api/storage', { credentials: 'include' }),
      ])

      if (!filesResponse.ok || !storageResponse.ok) {
        throw new Error('Unable to load your files.')
      }

      const filesData = await filesResponse.json()
      const storageData = await storageResponse.json()

      setFiles(filesData.files)
      setStorage(storageData)
    } catch (err) {
      setFileError(err.message || 'Unable to load files.')
    } finally {
      setFilesLoading(false)
    }
  }

  async function openFiles() {
    setFilesOpen(true)
    await loadFiles()
  }

  async function loadPhotos() {
  setMediaLoading(true)
  setMediaError('')

  try {
    const response = await fetch('/api/photos', {
      credentials: 'include',
    })

    if (!response.ok) {
      throw new Error('Unable to load your photos.')
    }

    const data = await response.json()
    setPhotos(data.photos)
  } catch (err) {
    setMediaError(err.message || 'Unable to load photos.')
  } finally {
    setMediaLoading(false)
  }
}

async function loadVideos() {
  setMediaLoading(true)
  setMediaError('')

  try {
    const response = await fetch('/api/videos', {
      credentials: 'include',
    })

    if (!response.ok) {
      throw new Error('Unable to load your videos.')
    }

    const data = await response.json()
    setVideos(data.videos)
  } catch (err) {
    setMediaError(err.message || 'Unable to load videos.')
  } finally {
    setMediaLoading(false)
  }
}

async function openMedia(section) {
  setActiveSection(section)
  setFilesOpen(false)
  setMediaError('')
  setMediaSuccess('')

  if (section === 'photos') {
    await loadPhotos()
  }

  if (section === 'videos') {
    await loadVideos()
  }
}

async function loadNotes() {
  setNotesLoading(true)
  setNotesError('')

  try {
    const response = await fetch('/api/notes', {
      credentials: 'include',
    })

    if (!response.ok) {
      throw new Error('Unable to load your notes.')
    }

    const data = await response.json()
    setNotes(data.notes)
  } catch (err) {
    setNotesError(err.message || 'Unable to load notes.')
  } finally {
    setNotesLoading(false)
  }
}

async function openNotes() {
  setActiveSection('notes')
  setFilesOpen(false)
  setNotesError('')
  setNotesSuccess('')
  setNoteEditorOpen(false)
  setEditingNoteId(null)

  await loadNotes()
}

function openNewNote() {
  setEditingNoteId(null)
  setNoteTitle('')
  setNoteContent('')
  setNotesError('')
  setNotesSuccess('')
  setNoteEditorOpen(true)
}

async function openExistingNote(noteId) {
  setNotesError('')
  setNotesSuccess('')

  try {
    const response = await fetch(`/api/notes/${noteId}`, {
      credentials: 'include',
    })

    if (!response.ok) {
      throw new Error('Unable to open this note.')
    }

    const note = await response.json()

    setEditingNoteId(note.id)
    setNoteTitle(note.title)
    setNoteContent(note.content)
    setNoteEditorOpen(true)
  } catch (err) {
    setNotesError(err.message || 'Unable to open note.')
  }
}

async function handleSaveNote() {
  const title = noteTitle.trim()

  if (!title) {
    setNotesError('Please enter a note title.')
    return
  }

  setNotesSaving(true)
  setNotesError('')
  setNotesSuccess('')

  try {
    const isEditing = Boolean(editingNoteId)

    const response = await fetch(
      isEditing ? `/api/notes/${editingNoteId}` : '/api/notes',
      {
        method: isEditing ? 'PUT' : 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title,
          content: noteContent,
        }),
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.detail || 'Unable to save your note.')
    }

    setNotesSuccess(isEditing ? 'Note updated successfully.' : 'Note created successfully.')
    setNoteEditorOpen(false)
    setEditingNoteId(null)
    setNoteTitle('')
    setNoteContent('')

    await loadNotes()
  } catch (err) {
    setNotesError(err.message || 'Unable to save note.')
  } finally {
    setNotesSaving(false)
  }
}

async function handleDeleteNote(noteId) {
  if (!window.confirm('Are you sure you want to delete this note?')) {
    return
  }

  setNotesError('')
  setNotesSuccess('')

  try {
    const response = await fetch(`/api/notes/${noteId}`, {
      method: 'DELETE',
      credentials: 'include',
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.detail || 'Unable to delete note.')
    }

    if (editingNoteId === noteId) {
      setNoteEditorOpen(false)
      setEditingNoteId(null)
    }

    setNotesSuccess('Note deleted successfully.')
    await loadNotes()
  } catch (err) {
    setNotesError(err.message || 'Unable to delete note.')
  }
}

  function handleUpload(event) {
    const selectedFile = event.target.files?.[0]

    if (!selectedFile) return

    setFileError('')
    setFileSuccess('')

    if (selectedFile.size > 1024 * 1024 * 1024) {
      setFileError('This file exceeds the 1 GB individual upload limit.')
      event.target.value = ''
      return
    }

    const formData = new FormData()
    formData.append('file', selectedFile)

    const xhr = new XMLHttpRequest()

    setUploading(true)
    setUploadProgress(0)

    xhr.open('POST', '/api/files/upload')
    xhr.withCredentials = true

    xhr.upload.onprogress = (progressEvent) => {
      if (progressEvent.lengthComputable) {
        const percentage = Math.round(
          (progressEvent.loaded / progressEvent.total) * 100
        )
        setUploadProgress(percentage)
      }
    }

    xhr.onload = async () => {
      let responseData = {}

      try {
        responseData = JSON.parse(xhr.responseText)
      } catch {
        responseData = {}
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        setFileSuccess(`${responseData.filename} uploaded successfully.`)
        await loadFiles()
      } else {
        setFileError(responseData.detail || 'Upload failed.')
      }

      setUploading(false)
      setUploadProgress(0)
      event.target.value = ''
    }

    xhr.onerror = () => {
      setFileError('Upload failed. Check your connection and try again.')
      setUploading(false)
      setUploadProgress(0)
      event.target.value = ''
    }

    xhr.send(formData)
  }

  async function handleDelete(filename) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${filename}"?`
    )

    if (!confirmed) return

    setFileError('')
    setFileSuccess('')

    try {
      const response = await fetch(
        `/api/files/${encodeURIComponent(filename)}`,
        {
          method: 'DELETE',
          credentials: 'include',
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to delete this file.')
      }

      setFileSuccess(`${filename} deleted successfully.`)
      await loadFiles()
    } catch (err) {
      setFileError(err.message || 'Unable to delete this file.')
    }
  }


  function handleMediaUpload(event, section) {
    const selectedFile = event.target.files?.[0]

    if (!selectedFile) return

    setMediaError('')
    setMediaSuccess('')

    if (selectedFile.size > 1024 * 1024 * 1024) {
      setMediaError('This file exceeds the 1 GB individual upload limit.')
      event.target.value = ''
      return
    }

    const formData = new FormData()
    formData.append('file', selectedFile)

    const xhr = new XMLHttpRequest()

    setMediaUploading(true)

    xhr.open('POST', `/api/${section}/upload`)
    xhr.withCredentials = true

    xhr.onload = async () => {
      let responseData = {}

      try {
        responseData = JSON.parse(xhr.responseText)
      } catch {
        responseData = {}
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        setMediaSuccess(`${responseData.filename} uploaded successfully.`)

        if (section === 'photos') {
          await loadPhotos()
        } else {
          await loadVideos()
        }
      } else {
        setMediaError(responseData.detail || 'Upload failed.')
      }

      setMediaUploading(false)
      event.target.value = ''
    }

    xhr.onerror = () => {
      setMediaError('Upload failed. Check your connection and try again.')
      setMediaUploading(false)
      event.target.value = ''
    }

    xhr.send(formData)
  }


  async function handleMediaDelete(filename, section) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${filename}"?`
    )

    if (!confirmed) return

    setMediaError('')
    setMediaSuccess('')

    try {
      const response = await fetch(
        `/api/${section}/${encodeURIComponent(filename)}`,
        {
          method: 'DELETE',
          credentials: 'include',
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || `Unable to delete this ${section.slice(0, -1)}.`)
      }

      setMediaSuccess(`${filename} deleted successfully.`)

      if (section === 'photos') {
        await loadPhotos()
      } else {
        await loadVideos()
      }
    } catch (err) {
      setMediaError(err.message || 'Unable to delete this media file.')
    }
  }

  useEffect(() => {
    async function checkSession() {
      try {
        const response = await fetch('/api/auth/status', {
          credentials: 'include',
        })

        const data = await response.json()

        if (data.authenticated) {
          setAuthenticated(true)
          setUsername(data.username)
          await loadServer()
        }
      } catch {
        setError('Unable to connect to the server.')
      } finally {
        setLoading(false)
      }
    }

    checkSession()
  }, [])

  async function handleLogin(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Login failed.')
      }

      setAuthenticated(true)
      setUsername(data.username)
      setPassword('')
      await loadServer()
    } catch (err) {
      setAuthenticated(false)
      setError(err.message || 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleLogout() {
    try {
      await fetch('/api/logout', {
        method: 'POST',
        credentials: 'include',
      })
    } finally {
      setAuthenticated(false)
      setUsername('')
      setPassword('')
      setServer(null)
      setError('')
    }
  }

  if (loading) {
    return (
      <main className="loading-screen">
        <div className="loading-mark">
          <Server size={23} />
        </div>
        <p>Connecting to your server...</p>
      </main>
    )
  }

  if (!authenticated) {
    return (
      <main className="login-page">
        <section className="login-panel">
          <div className="brand-mark">
            <img
              src="/server-logo.svg"
              alt="My Linux Server logo"
              className="brand-logo"
            />
          </div>

          <p className="eyebrow">PERSONAL SERVER</p>
          <h1>My Linux Server</h1>
          <p className="login-description">
            Your personal space, securely connected.
          </p>

          <form onSubmit={handleLogin}>
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              placeholder="Enter your username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />

            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            {error && <p className="error-message">{error}</p>}

            <button className="login-button" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign in'}
              <ArrowUpRight size={17} />
            </button>
          </form>

          <div className="login-footer">
            <ShieldCheck size={15} />
            <span>Private access · Authorized users only</span>
          </div>
        </section>
      </main>
    )
  }

  const sections = [
    {
      name: 'Files',
      description: 'Manage your personal files',
      icon: Folder,
      color: 'blue',
    },
    {
      name: 'Photos',
      description: 'Browse your photo collection',
      icon: Image,
      color: 'orange',
    },
    {
      name: 'Videos',
      description: 'Access your saved videos',
      icon: Video,
      color: 'purple',
    },
    {
      name: 'Notes',
      description: 'Keep your personal notes',
      icon: NotebookPen,
      color: 'green',
    },
  ]

  return (
    <main className="dashboard-page">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <img
              src="/server-logo.svg"
              alt="My Linux Server logo"
              className="brand-logo"
            />
          </div>
          <span>My Linux Server</span>
        </div>

        <button className="logout-button" onClick={handleLogout}>
          <LogOut size={16} />
          Sign out
        </button>
      </header>

      <div className="dashboard-content">
        <section className="welcome-section">
          <div>
            <p className="eyebrow">PERSONAL WORKSPACE</p>
            <h1>Welcome back, {username}.</h1>
            <p className="welcome-description">
              Your personal server is ready when you are.
            </p>
          </div>

          <div className="server-status">
            <span className="status-dot" />
            {server?.status || 'Online'}
          </div>
        </section>

        <section className="overview-card">
          <div className="overview-icon">
            <HardDrive size={23} />
          </div>
          <div>
            <p className="overview-label">YOUR SERVER</p>
            <h2>{server?.name || 'My Linux Server'}</h2>
            <p className="overview-description">
              Your private files and media workspace.
            </p>
          </div>
        </section>

        <section className="storage-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">YOUR CONTENT</p>
              <h2>Personal storage</h2>
            </div>
          </div>

          <div className="content-grid">
            {sections.map((section) => {
              const Icon = section.icon

              return (
<article
  className={`content-card ${
  ['Files', 'Photos', 'Videos', 'Notes'].includes(section.name)
    ? 'clickable-card'
    : ''
}`}
  key={section.name}
  onClick={() => {
  if (section.name === 'Files') openFiles()
  if (section.name === 'Photos') openMedia('photos')
  if (section.name === 'Videos') openMedia('videos')
  if (section.name === 'Notes') openNotes()
}}
  role={['Files', 'Photos', 'Videos', 'Notes'].includes(section.name) ? 'button' : undefined}
  tabIndex={['Files', 'Photos', 'Videos', 'Notes'].includes(section.name) ? 0 : undefined}
  onKeyDown={(event) => {
    if (
      ['Files', 'Photos', 'Videos', 'Notes'].includes(section.name) &&
      (event.key === 'Enter' || event.key === ' ')
    ) {
      event.preventDefault()
      if (section.name === 'Files') openFiles()
      if (section.name === 'Photos') openMedia('photos')
      if (section.name === 'Videos') openMedia('videos')
    }
  }}
>
  <div className={`content-icon ${section.color}`}>
    <Icon size={22} />
  </div>
  <div className="content-card-text">
    <h3>{section.name}</h3>
    <p>{section.description}</p>
  </div>
  <ArrowUpRight className="card-arrow" size={18} />
</article>
              )
            })}
          </div>
        </section>

                {filesOpen && (
          <section className="files-panel" id="files-panel">
            <div className="files-panel-heading">
              <div>
                <p className="eyebrow">YOUR STORAGE</p>
                <h2>Files</h2>
                <p className="files-description">
                  Upload and manage files on your private server.
                </p>
              </div>

              <button
                className="refresh-files-button"
                onClick={loadFiles}
                disabled={filesLoading || uploading}
                aria-label="Refresh files"
              >
                <RefreshCw size={17} />
              </button>
            </div>

            <div className="files-storage-card">
              <div className="files-storage-top">
                <div>
                  <span className="files-storage-label">Storage used</span>
                  <strong>
                    {storage
                      ? `${(storage.used_bytes / (1024 ** 3)).toFixed(2)} GB`
                      : 'Loading...'}
                  </strong>
                </div>
                <span className="files-storage-total">of 10 GB</span>
              </div>

              <div
                className="files-storage-track"
                role="progressbar"
                aria-label="Storage used"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={storage?.usage_percent || 0}
              >
                <div
                  className="files-storage-fill"
                  style={{
                    width: `${Math.min(storage?.usage_percent || 0, 100)}%`,
                  }}
                />
              </div>

              <div className="files-storage-bottom">
                <span>
                  {storage
                    ? `${(storage.available_bytes / (1024 ** 3)).toFixed(2)} GB available`
                    : 'Checking available storage'}
                </span>
                <span>Maximum file size: 1 GB</span>
              </div>
            </div>

            <div className="files-toolbar">
              <div>
                <h3>Your files</h3>
                <p>
                  {files.length} {files.length === 1 ? 'file' : 'files'} stored
                </p>
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="file-input-hidden"
                  onChange={handleUpload}
                  disabled={uploading}
                />

                <button
                  className="upload-file-button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  <Upload size={17} />
                  {uploading ? 'Uploading...' : 'Upload file'}
                </button>
              </div>
            </div>

            {uploading && (
              <div className="upload-progress-card">
                <div className="upload-progress-heading">
                  <span>Uploading your file</span>
                  <strong>{uploadProgress}%</strong>
                </div>
                <div className="upload-progress-track">
                  <div
                    className="upload-progress-fill"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <p>Keep this page open until the upload finishes.</p>
              </div>
            )}

            {fileError && (
              <p className="files-message files-error" role="alert">
                {fileError}
              </p>
            )}

            {fileSuccess && (
              <p className="files-message files-success" role="status">
                {fileSuccess}
              </p>
            )}

            {filesLoading ? (
              <p className="files-empty-message">Loading your files...</p>
            ) : files.length === 0 ? (
              <div className="files-empty-state">
                <Folder size={27} />
                <h3>No files yet</h3>
                <p>Upload your first file to your personal server.</p>
              </div>
            ) : (
              <div className="files-list">
                {files.map((file) => (
                  <div className="file-row" key={file.filename}>
                    <div className="file-row-icon">
                      <Folder size={19} />
                    </div>

                    <div className="file-row-details">
                      <strong title={file.filename}>{file.filename}</strong>
                      <span>
                        {(file.size_bytes / (1024 * 1024)).toFixed(2)} MB
                      </span>
                    </div>

                    <a
                      className="file-action-button"
                      href={`/api/files/${encodeURIComponent(file.filename)}`}
                      aria-label={`Download ${file.filename}`}
                      title="Download"
                    >
                      <Download size={17} />
                    </a>

                    <button
                      className="file-action-button delete-file-button"
                      onClick={() => handleDelete(file.filename)}
                      disabled={uploading}
                      aria-label={`Delete ${file.filename}`}
                      title="Delete"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
                {activeSection === 'photos' && (
          <section className="files-panel media-panel" id="photos-panel">
            <div className="files-panel-heading">
              <div>
                <p className="eyebrow">YOUR COLLECTION</p>
                <h2>Photos</h2>
                <p className="files-description">
                  Browse and manage your saved photos.
                </p>
              </div>

              <button
                className="refresh-files-button"
                onClick={loadPhotos}
                disabled={mediaLoading || mediaUploading}
                aria-label="Refresh photos"
              >
                <RefreshCw size={17} />
              </button>
            </div>

            <div className="files-toolbar">
              <div>
                <h3>Your photos</h3>
                <p>
                  {photos.length} {photos.length === 1 ? 'photo' : 'photos'} stored
                </p>
              </div>

              <div>
                <input
                  ref={photoInputRef}
                  type="file"
                  className="file-input-hidden"
                  accept=".jpg,.jpeg,.png,.gif,.webp"
                  onChange={(event) => handleMediaUpload(event, 'photos')}
                  disabled={mediaUploading}
                />

                <button
                  className="upload-file-button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={mediaUploading}
                >
                  <Upload size={17} />
                  {mediaUploading ? 'Uploading...' : 'Upload photo'}
                </button>
              </div>
            </div>

            {mediaError && (
              <p className="files-message files-error" role="alert">
                {mediaError}
              </p>
            )}

            {mediaSuccess && (
              <p className="files-message files-success" role="status">
                {mediaSuccess}
              </p>
            )}

            {mediaLoading ? (
              <p className="files-empty-message">Loading your photos...</p>
            ) : photos.length === 0 ? (
              <div className="files-empty-state">
                <Image size={27} />
                <h3>No photos yet</h3>
                <p>Upload your first photo to your personal server.</p>
              </div>
            ) : (
              <div className="media-grid">
                {photos.map((photo) => (
                  <div className="media-card" key={photo.filename}>
                    <a
                      className="media-preview"
                      href={`/api/photos/${encodeURIComponent(photo.filename)}`}
                      target="_blank"
                      rel="noreferrer"
                      title={`View ${photo.filename}`}
                    >
                      <img
                        src={`/api/photos/${encodeURIComponent(photo.filename)}`}
                        alt={photo.filename}
                        loading="lazy"
                      />
                    </a>

                    <div className="media-card-details">
                      <div className="file-row-details">
                        <strong title={photo.filename}>
                          {photo.filename}
                        </strong>
                        <span>
                          {(photo.size_bytes / (1024 * 1024)).toFixed(2)} MB
                        </span>
                      </div>

                      <button
                        className="file-action-button delete-file-button"
                        onClick={() =>
                          handleMediaDelete(photo.filename, 'photos')
                        }
                        disabled={mediaUploading}
                        aria-label={`Delete ${photo.filename}`}
                        title="Delete"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}


        {activeSection === 'videos' && (
          <section className="files-panel media-panel" id="videos-panel">
            <div className="files-panel-heading">
              <div>
                <p className="eyebrow">YOUR COLLECTION</p>
                <h2>Videos</h2>
                <p className="files-description">
                  Browse and play your saved videos.
                </p>
              </div>

              <button
                className="refresh-files-button"
                onClick={loadVideos}
                disabled={mediaLoading || mediaUploading}
                aria-label="Refresh videos"
              >
                <RefreshCw size={17} />
              </button>
            </div>

            <div className="files-toolbar">
              <div>
                <h3>Your videos</h3>
                <p>
                  {videos.length} {videos.length === 1 ? 'video' : 'videos'} stored
                </p>
              </div>

              <div>
                <input
                  ref={videoInputRef}
                  type="file"
                  className="file-input-hidden"
                  accept=".mp4,.webm"
                  onChange={(event) => handleMediaUpload(event, 'videos')}
                  disabled={mediaUploading}
                />

                <button
                  className="upload-file-button"
                  onClick={() => videoInputRef.current?.click()}
                  disabled={mediaUploading}
                >
                  <Upload size={17} />
                  {mediaUploading ? 'Uploading...' : 'Upload video'}
                </button>
              </div>
            </div>

            {mediaError && (
              <p className="files-message files-error" role="alert">
                {mediaError}
              </p>
            )}

            {mediaSuccess && (
              <p className="files-message files-success" role="status">
                {mediaSuccess}
              </p>
            )}

            {mediaLoading ? (
              <p className="files-empty-message">Loading your videos...</p>
            ) : videos.length === 0 ? (
              <div className="files-empty-state">
                <Video size={27} />
                <h3>No videos yet</h3>
                <p>Upload your first video to your personal server.</p>
              </div>
            ) : (
              <div className="media-grid">
                {videos.map((video) => (
                  <div className="media-card" key={video.filename}>
                    <div className="media-preview video-preview">
                      <video
                        controls
                        preload="metadata"
                        src={`/api/videos/${encodeURIComponent(video.filename)}`}
                      >
                        Your browser does not support video playback.
                      </video>
                    </div>

                    <div className="media-card-details">
                      <div className="file-row-details">
                        <strong title={video.filename}>
                          {video.filename}
                        </strong>
                        <span>
                          {(video.size_bytes / (1024 * 1024)).toFixed(2)} MB
                        </span>
                      </div>

                      <button
                        className="file-action-button delete-file-button"
                        onClick={() =>
                          handleMediaDelete(video.filename, 'videos')
                        }
                        disabled={mediaUploading}
                        aria-label={`Delete ${video.filename}`}
                        title="Delete"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}


      {activeSection === 'notes' && (
        <section className="files-panel notes-panel" id="notes-panel">
          <div className="files-panel-heading">
            <div>
              <p className="eyebrow">YOUR COLLECTION</p>
              <h2>Notes</h2>
              <p className="files-description">
                Create and manage your personal notes.
              </p>
            </div>

            <button
              className="refresh-files-button"
              onClick={loadNotes}
              disabled={notesLoading || notesSaving}
              aria-label="Refresh notes"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          <div className="files-toolbar">
            <div>
              <h3>Your notes</h3>
              <p>
                {notes.length} {notes.length === 1 ? 'note' : 'notes'} stored
              </p>
            </div>

            <button
              className="upload-file-button"
              onClick={openNewNote}
              disabled={notesSaving}
            >
              <NotebookPen size={17} />
              New note
            </button>
          </div>

          {notesError && (
            <p className="files-message files-error" role="alert">
              {notesError}
            </p>
          )}

          {notesSuccess && (
            <p className="files-message files-success" role="status">
              {notesSuccess}
            </p>
          )}

          {noteEditorOpen && (
            <div className="note-editor">
              <h3>{editingNoteId ? 'Edit note' : 'Create a note'}</h3>

              <label htmlFor="note-title">Title</label>
              <input
                id="note-title"
                type="text"
                maxLength={120}
                placeholder="Enter note title"
                value={noteTitle}
                onChange={(event) => setNoteTitle(event.target.value)}
                disabled={notesSaving}
              />

              <label htmlFor="note-content">Content</label>
              <textarea
                id="note-content"
                placeholder="Write your note here..."
                value={noteContent}
                onChange={(event) => setNoteContent(event.target.value)}
                rows={8}
                disabled={notesSaving}
              />

              <div className="note-editor-actions">
                <button
                  className="upload-file-button"
                  onClick={handleSaveNote}
                  disabled={notesSaving}
                >
                  {notesSaving ? 'Saving...' : 'Save note'}
                </button>

                <button
                  className="refresh-files-button"
                  onClick={() => {
                    setNoteEditorOpen(false)
                    setEditingNoteId(null)
                    setNoteTitle('')
                    setNoteContent('')
                    setNotesError('')
                  }}
                  disabled={notesSaving}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {notesLoading ? (
            <p className="files-empty-message">Loading your notes...</p>
          ) : notes.length === 0 ? (
            <div className="files-empty-state">
              <NotebookPen size={27} />
              <h3>No notes yet</h3>
              <p>Create your first personal note.</p>
            </div>
          ) : (
            <div className="notes-list">
              {notes.map((note) => (
                <article className="note-card" key={note.id}>
                  <div className="note-card-content">
                    <h3>{note.title}</h3>
                    <p>
                      Last updated:{' '}
                      {note.updated
                        ? new Date(note.updated).toLocaleString()
                        : 'Unknown'}
                    </p>
                  </div>

                  <div className="note-card-actions">
                    <button
                      className="file-action-button"
                      onClick={() => openExistingNote(note.id)}
                      aria-label={`Edit ${note.title}`}
                      title="Open and edit"
                    >
                      <NotebookPen size={17} />
                    </button>

                    <button
                      className="file-action-button delete-file-button"
                      onClick={() => handleDeleteNote(note.id)}
                      aria-label={`Delete ${note.title}`}
                      title="Delete"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}


        <footer className="dashboard-footer">
          <span>My Linux Server</span>
          <span>Private · Local network</span>
        </footer>
      </div>
    </main>
  )
}

export default App
