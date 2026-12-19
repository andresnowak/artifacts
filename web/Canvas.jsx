import React, { useContext, useRef, useState } from 'react'
import { Theme } from './Workspace.jsx'
import { Excalidraw, hashElementsVersion } from '@excalidraw/excalidraw'
import { isDrawingElement } from '../exchange.js'
import '@excalidraw/excalidraw/index.css'

function blockDrop(event) {
  // Dropped files (even PNGs) can import an entire scene, bypassing onPaste.
  event.preventDefault()
  event.stopPropagation()
}

export default function Canvas({ initialValue, onEdit, onSelect }) {
  const theme = useContext(Theme)
  const [initialData] = useState(() => structuredClone({
    elements: initialValue.elements.filter(isDrawingElement),
    files: initialValue.files,
    appState: { viewBackgroundColor: initialValue.appState?.viewBackgroundColor ?? '#ffffff' },
    scrollToContent: true,
  }))
  const previous = useRef(null)
  const selected = useRef('[]')
  const editor = useRef(null)

  function handleLibraryChange(items) {
    // Library imports are separate from paste and scene loading.
    const libraryItems = items.filter(item => item.elements.every(isDrawingElement))
    if (libraryItems.length !== items.length) editor.current.updateLibrary({ libraryItems })
  }

  function handleChange(elements, appState, files) {
    const ids = Object.keys(appState.selectedElementIds)
    const key = JSON.stringify(ids)
    if (key !== selected.current) {
      selected.current = key
      onSelect(ids.length ? { ids } : null)
    }
    // The first event contains the restored scene, including Excalidraw's repairs.
    const version = hashElementsVersion(elements)
    const last = previous.current
    if (last && last.version === version && last.files === files) return
    previous.current = { version, files }
    if (last) {
      onEdit({
        ...initialValue,
        elements: elements.filter(el => !el.isDeleted && isDrawingElement(el)),
        files,
      })
    }
  }

  return (
    <div style={{ height: '100%' }} onDropCapture={blockDrop}>
      <Excalidraw
        initialData={initialData}
        theme={theme}
        excalidrawAPI={api => { editor.current = api }}
        viewModeEnabled={onEdit ? undefined : true}
        onChange={onEdit ? handleChange : undefined}
        onLibraryChange={handleLibraryChange}
        onPaste={({ elements }) => !elements || elements.every(isDrawingElement)}
        validateEmbeddable={false}
        aiEnabled={false}
        UIOptions={{
          canvasActions: {
            loadScene: false,
            saveToActiveFile: false,
            changeViewBackgroundColor: false,
          },
        }}
      />
    </div>
  )
}
