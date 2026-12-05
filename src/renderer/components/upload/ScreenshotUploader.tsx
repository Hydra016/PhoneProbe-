import { useState, useRef, useCallback } from 'react'
import { Upload, X, Image as ImageIcon, CheckCircle2 } from 'lucide-react'
import { Button } from '../ui/button'
import { cn } from '../../lib/utils'

interface ScreenshotUploaderProps {
  /** Label for the upload area */
  label: string
  /** Description text under the label */
  description: string
  /** Called when an image is uploaded with base64 data */
  onUpload: (imageBase64: string) => void
  /** Whether an upload is in progress */
  isUploading?: boolean
  /** Whether the upload was successful */
  uploadSuccess?: boolean
  /** Error message to display */
  error?: string | null
  /** Accepted file types */
  accept?: string
}

export function ScreenshotUploader({
  label,
  description,
  onUpload,
  isUploading = false,
  uploadSuccess = false,
  error = null,
  accept = 'image/png,image/jpeg,image/jpg'
}: ScreenshotUploaderProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const processFile = useCallback((file: File) => {
    // Validate file type
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg']
    if (!validTypes.includes(file.type)) {
      return
    }

    // Read file as base64
    const reader = new FileReader()
    reader.onload = (e) => {
      const base64 = e.target?.result as string
      setPreview(base64)
      onUpload(base64)
    }
    reader.readAsDataURL(file)
  }, [onUpload])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const files = e.dataTransfer.files
    if (files.length > 0) {
      processFile(files[0])
    }
  }, [processFile])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      processFile(files[0])
    }
  }, [processFile])

  const handleClick = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const clearPreview = useCallback(() => {
    setPreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [])

  return (
    <div className="space-y-3">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileSelect}
        className="hidden"
        aria-label={label}
      />

      {/* Drop zone / Preview area */}
      {preview ? (
        <div className="relative rounded-lg border border-border overflow-hidden">
          <img
            src={preview}
            alt="Screenshot preview"
            className="w-full h-auto max-h-64 object-contain bg-muted"
          />
          <div className="absolute top-2 right-2 flex gap-2">
            {uploadSuccess && (
              <div className="bg-green-500 text-white p-1.5 rounded-full">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            )}
            <Button
              variant="secondary"
              size="icon"
              className="h-8 w-8"
              onClick={clearPreview}
              aria-label="Remove image"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          {isUploading && (
            <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
              <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          )}
        </div>
      ) : (
        <div
          onClick={handleClick}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
            isDragging
              ? 'border-primary bg-primary/5'
              : 'border-muted-foreground/25 hover:border-muted-foreground/50 hover:bg-muted/50'
          )}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              handleClick()
            }
          }}
          aria-label={`${label}. Click or drag and drop to upload.`}
        >
          <div className="flex flex-col items-center gap-3">
            {isDragging ? (
              <ImageIcon className="h-10 w-10 text-primary" />
            ) : (
              <Upload className="h-10 w-10 text-muted-foreground" />
            )}
            <div>
              <p className="text-sm font-medium">{label}</p>
              <p className="text-xs text-muted-foreground mt-1">{description}</p>
            </div>
            <p className="text-xs text-muted-foreground">
              PNG, JPG up to 10MB
            </p>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}
    </div>
  )
}
