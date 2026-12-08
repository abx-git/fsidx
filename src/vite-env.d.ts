/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

type FileSystemPermissionMode = 'read' | 'readwrite'

interface FileSystemHandle {
  queryPermission(descriptor?: { mode?: FileSystemPermissionMode }): Promise<PermissionState>
  requestPermission(descriptor?: {
    mode?: FileSystemPermissionMode
  }): Promise<PermissionState>
}

interface OpenFilePickerAcceptType {
  description?: string
  accept: Record<string, string[]>
}

interface Window {
  showDirectoryPicker: (options?: {
    mode?: FileSystemPermissionMode
    id?: string
  }) => Promise<FileSystemDirectoryHandle>
  showOpenFilePicker?: (options?: {
    multiple?: boolean
    startIn?: FileSystemHandle
    types?: OpenFilePickerAcceptType[]
  }) => Promise<FileSystemFileHandle[]>
}