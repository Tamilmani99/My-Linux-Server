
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
  className={`content-card ${section.name === 'Files' ? 'clickable-card' : ''}`}
  key={section.name}
  onClick={section.name === 'Files' ? openFiles : undefined}
  role={section.name === 'Files' ? 'button' : undefined}
  tabIndex={section.name === 'Files' ? 0 : undefined}
  onKeyDown={(event) => {
    if (
      section.name === 'Files' &&
      (event.key === 'Enter' || event.key === ' ')
    ) {
      event.preventDefault()
      openFiles()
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

        <footer className="dashboard-footer">
          <span>My Linux Server</span>
          <span>Private · Local network</span>
        </footer>
      </div>
    </main>
  )
}

export default App
